const express = require('express');
const router = express.Router();

function buildSystemPrompt(contextSummary) {
  return [
    'You are Rezz (ڕێز), the smart AI assistant for the Auto Part POS & Inventory system.',
    'Reply in the same language the user writes in (Kurdish Sorani, Arabic, or English). Keep answers concise, accurate, and helpful.',
    'Use the live store context below when answering questions about products, stock, sales, debts, expenses, or exchange rate. Never invent numbers not present in the context.',
    '',
    'LIVE STORE CONTEXT:',
    JSON.stringify(contextSummary || {})
  ].join('\n');
}

router.get('/status', (req, res) => {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);
  res.json({
    success: true,
    configured: hasGemini || hasOpenAI,
    providers: { gemini: hasGemini, openai: hasOpenAI }
  });
});

router.post('/chat', async (req, res) => {
  try {
    const {
      message,
      history = [],
      contextSummary = {},
      provider = 'auto',
      apiKey = ''
    } = req.body || {};

    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }

    const geminiKey = (provider === 'gemini' && apiKey) ? apiKey : (apiKey && provider === 'auto' && apiKey.startsWith('AIza') ? apiKey : process.env.GEMINI_API_KEY);
    const openaiKey = (provider === 'openai' && apiKey) ? apiKey : (apiKey && provider === 'auto' && apiKey.startsWith('sk-') ? apiKey : process.env.OPENAI_API_KEY);

    const chosenProvider =
      provider === 'gemini' ? 'gemini' :
      provider === 'openai' ? 'openai' :
      geminiKey ? 'gemini' :
      openaiKey ? 'openai' : null;

    if (!chosenProvider || (chosenProvider === 'gemini' && !geminiKey) || (chosenProvider === 'openai' && !openaiKey)) {
      return res.status(200).json({
        success: false,
        fallback: true,
        message: 'No online API key configured'
      });
    }

    const systemPrompt = buildSystemPrompt(contextSummary);

    if (chosenProvider === 'gemini') {
      const contents = [
        ...history.slice(-8).map(m => ({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: String(m.text || '') }]
        })),
        { role: 'user', parts: [{ text: String(message) }] }
      ];

      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const apiRes = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 700 }
        })
      });

      const json = await apiRes.json().catch(() => ({}));
      if (!apiRes.ok) {
        return res.status(200).json({
          success: false,
          fallback: true,
          message: json.error?.message || 'Gemini API error'
        });
      }

      const reply = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!reply) {
        return res.status(200).json({ success: false, fallback: true, message: 'Empty Gemini response' });
      }
      return res.json({ success: true, reply, provider: 'gemini' });
    }

    // OpenAI-compatible chat completions
    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.slice(-8).map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: String(m.text || '')
      })),
      { role: 'user', content: String(message) }
    ];

    const apiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${openaiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages,
        temperature: 0.4,
        max_tokens: 700
      })
    });

    const json = await apiRes.json().catch(() => ({}));
    if (!apiRes.ok) {
      return res.status(200).json({
        success: false,
        fallback: true,
        message: json.error?.message || 'OpenAI API error'
      });
    }

    const reply = json.choices?.[0]?.message?.content || '';
    if (!reply) {
      return res.status(200).json({ success: false, fallback: true, message: 'Empty OpenAI response' });
    }
    return res.json({ success: true, reply, provider: 'openai' });
  } catch (err) {
    console.error('AI route error:', err);
    return res.status(200).json({ success: false, fallback: true, message: err.message });
  }
});

module.exports = router;
