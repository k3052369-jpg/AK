// =============================================
// Rezz - 100% Offline AI Assistant for Auto Part POS
// =============================================

const REZZ_HISTORY_KEY = 'autopart_rezz_history';
const REZZ_SETTINGS_KEY = 'autopart_rezz_settings';
let rezzServerConfigured = false;

function getRezzSettings() {
  try {
    const raw = localStorage.getItem(REZZ_SETTINGS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      mode: parsed.mode || 'auto', // 'auto' | 'online' | 'offline'
      provider: parsed.provider || 'auto',
      apiKey: parsed.apiKey || ''
    };
  } catch (e) {
    return { mode: 'auto', provider: 'auto', apiKey: '' };
  }
}

function saveRezzSettings() {
  const mode = document.getElementById('rezzSettingMode')?.value || 'auto';
  const provider = document.getElementById('rezzSettingProvider')?.value || 'auto';
  const apiKey = (document.getElementById('rezzSettingApiKey')?.value || '').trim();
  localStorage.setItem(REZZ_SETTINGS_KEY, JSON.stringify({ mode, provider, apiKey }));
  toggleRezzSettings(false);
  updateRezzStatusBadge();
  showToast('✅ ڕێکخستنی Rezz AI پاشەکەوتکرا', 'success');
}

function toggleRezzSettings(forceState) {
  const drawer = document.getElementById('rezzSettingsDrawer');
  if (!drawer) return;
  const open = typeof forceState === 'boolean' ? forceState : !drawer.classList.contains('open');
  drawer.classList.toggle('open', open);
  if (open) {
    const s = getRezzSettings();
    const mEl = document.getElementById('rezzSettingMode');
    const pEl = document.getElementById('rezzSettingProvider');
    const kEl = document.getElementById('rezzSettingApiKey');
    if (mEl) mEl.value = s.mode;
    if (pEl) pEl.value = s.provider;
    if (kEl) kEl.value = s.apiKey;
  }
}

async function checkRezzServerStatus() {
  const base = typeof API_BASE !== 'undefined' ? API_BASE : '/api';
  try {
    const res = await fetch(`${base}/ai/status`);
    const json = await res.json();
    rezzServerConfigured = Boolean(res.ok && json.success && json.configured);
  } catch (e) {
    rezzServerConfigured = false;
  }
  updateRezzStatusBadge();
}

function updateRezzStatusBadge() {
  const badge = document.getElementById('rezzStatusPill');
  if (!badge) return;
  const s = getRezzSettings();
  const canOnline = s.mode !== 'offline' && navigator.onLine && (Boolean(s.apiKey) || rezzServerConfigured);
  if (canOnline) {
    badge.textContent = '🟢 Online AI';
    badge.classList.add('online');
  } else {
    badge.textContent = '🟡 Offline AI';
    badge.classList.remove('online');
  }
}

function rezzBuildContextSummary(ctx) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const todaySales = ctx.sales.filter(s => String(s.sale_date || '').startsWith(todayStr));
  const outOfStock = ctx.products.filter(p => Number(p.quantity || 0) === 0).map(p => p.name);
  const lowStock = ctx.products
    .filter(p => Number(p.quantity || 0) > 0 && Number(p.quantity || 0) <= Number(p.min_stock || 5))
    .map(p => ({ name: p.name, qty: p.quantity, min: p.min_stock || 5 }));

  return {
    rate_iqd_per_usd: ctx.rate,
    totals: {
      products_count: ctx.products.length,
      total_quantity: ctx.products.reduce((s, p) => s + Number(p.quantity || 0), 0),
      inventory_value_iqd: ctx.products.reduce((s, p) => s + (Number(p.quantity || 0) * Number(p.sell_price_iqd || 0)), 0),
      sales_count: ctx.sales.length,
      total_sales_iqd: ctx.sales.reduce((s, x) => s + Number(x.total_price || 0), 0),
      today_sales_count: todaySales.length,
      today_sales_iqd: todaySales.reduce((s, x) => s + Number(x.total_price || 0), 0),
      expenses_count: ctx.expenses.length,
      total_expenses_iqd: ctx.expenses.reduce((s, e) => s + Number(e.amount || 0), 0),
      debtors_count: ctx.debtors.length
    },
    out_of_stock: outOfStock.slice(0, 15),
    low_stock: lowStock.slice(0, 15),
    products_sample: ctx.products.slice(0, 40).map(p => ({
      name: p.name,
      part_number: p.part_number || '',
      qty: p.quantity,
      sell_iqd: p.sell_price_iqd,
      sell_usd: p.sell_price_usd,
      location: p.location || ''
    }))
  };
}

function rezzEscape(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function rezzReadLocal(key, fallback) {
  try {
    const raw = localStorage.getItem('autopart_' + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function rezzGetRate() {
  const rate = Number(localStorage.getItem('autopart_rate'));
  return rate > 0 ? rate : 1500;
}

async function rezzCollectSystemContext() {
  let products = rezzReadLocal('products', typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS : []);
  let categories = rezzReadLocal('categories', typeof INITIAL_CATEGORIES !== 'undefined' ? INITIAL_CATEGORIES : []);
  let suppliers = rezzReadLocal('companies', typeof INITIAL_COMPANIES !== 'undefined' ? INITIAL_COMPANIES : []);
  let sales = rezzReadLocal('sales', []);
  let expenses = rezzReadLocal('pos_expenses', []);
  let debtors = rezzReadLocal('debtors_records', []);

  // Try enriching with live API if backend is reachable, without blocking offline mode
  const base = typeof API_BASE !== 'undefined' ? API_BASE : '/api';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const [prodRes, salesRes] = await Promise.all([
      fetch(`${base}/products?limit=1000`, { signal: controller.signal }).then(r => r.json()).catch(() => null),
      fetch(`${base}/sales?limit=1000`, { signal: controller.signal }).then(r => r.json()).catch(() => null)
    ]);
    clearTimeout(timer);
    if (prodRes && prodRes.success && Array.isArray(prodRes.data) && prodRes.data.length) {
      products = prodRes.data;
    }
    if (salesRes && salesRes.success && Array.isArray(salesRes.data) && salesRes.data.length) {
      sales = salesRes.data;
    }
  } catch (e) {
    // Offline mode: localStorage data already loaded
  }

  return {
    products: Array.isArray(products) ? products : [],
    categories: Array.isArray(categories) ? categories : [],
    suppliers: Array.isArray(suppliers) ? suppliers : [],
    sales: Array.isArray(sales) ? sales : [],
    expenses: Array.isArray(expenses) ? expenses : [],
    debtors: Array.isArray(debtors) ? debtors : [],
    rate: rezzGetRate()
  };
}

function rezzFormatNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function rezzNormalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[إأآا]/g, 'ا')
    .replace(/[يى]/g, 'ی')
    .replace(/ة/g, 'ە')
    .trim();
}

function rezzIncludesAny(text, keywords) {
  return keywords.some(k => text.includes(rezzNormalize(k)));
}

function rezzTryMathOrCurrency(rawQuery, rate) {
  const q = rawQuery.trim();

  // Currency conversion e.g. "100$", "100 usd", "150000 iqd"
  const usdMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:\$|usd|دۆلار|دولار)/i);
  if (usdMatch) {
    const usd = Number(usdMatch[1]);
    const iqd = Math.round(usd * rate);
    return {
      text: `💱 **گۆڕینی دراو (نرخی ئێستا: 1$ = ${rezzFormatNum(rate)} IQD)**\n• **$${rezzFormatNum(usd)}** = **${rezzFormatNum(iqd)} IQD**`
    };
  }

  const iqdMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:iqd|دینار|دینار)/i);
  if (iqdMatch) {
    const iqd = Number(iqdMatch[1]);
    const usd = (iqd / rate).toFixed(2);
    return {
      text: `💱 **گۆڕینی دراو (نرخی ئێستا: 1$ = ${rezzFormatNum(rate)} IQD)**\n• **${rezzFormatNum(iqd)} IQD** = **$${usd}**`
    };
  }

  // Safe arithmetic expression (only digits, spaces, + - * / ( ) .)
  if (/^[\d\s+\-*/().]+$/.test(q) && /[+\-*/]/.test(q)) {
    try {
      const val = Function(`"use strict"; return (${q})`)();
      if (typeof val === 'number' && Number.isFinite(val)) {
        return { text: `🧮 ئەنجام: **${rezzFormatNum(val)}**` };
      }
    } catch (e) {
      // Ignore invalid math
    }
  }
  return null;
}

async function rezzGenerateOfflineReply(rawQuery, ctxOverride = null) {
  const query = String(rawQuery || '').trim();
  if (!query) return { text: 'تکایە پرسیارێک بنووسە!' };

  const norm = rezzNormalize(query);
  const ctx = ctxOverride || await rezzCollectSystemContext();

  // 1. Greetings & Identity
  if (rezzIncludesAny(norm, ['سلاو', 'سڵاو', 'hello', 'hi', 'hey', 'rezz', 'ڕێز', 'تۆ کێیت', 'who are you', 'مرحبا'])) {
    return {
      text: `سڵاو! من **Rezz (ڕێز)**ـم — زیرەکی دەستکردی ئۆفلاینی سیستەمی **Auto Part POS**.\n\nدەتوانم یارمەتیت بدەم بەبێ ئینتەرنێت لە:\n• گەڕان بەدوای کاڵا و نرخ و شوێنی ڕەفە\n• پشکنینی کاڵا کەمبوو و نەماوەکان\n• شیکردنەوەی فرۆشتنی ئەمڕۆ، قازانج و قەرزەکان\n• گۆڕینی دۆلار/دینار و ژمێریاری\n• هەناردە بۆ Excel یان دروستکردنی خاڵی گەڕاندنەوە`,
      actions: [
        { label: '📊 ڕاپۆرتی گشتی', query: 'ڕاپۆرتی گشتی' },
        { label: '⚠️ کاڵا کەمبووەکان', query: 'کاڵا کەمبووەکان' }
      ]
    };
  }

  // 2. Math & Currency Conversion
  const mathReply = rezzTryMathOrCurrency(query, ctx.rate);
  if (mathReply) return mathReply;

  // 3. Action commands (Navigation, Excel, Recovery)
  if (rezzIncludesAny(norm, ['export excel', 'هەناردە بۆ excel', 'فایلی excel', 'excel export'])) {
    return {
      text: '📊 دەتوانیت ئێستا هەموو داتاکانی سیستەم یان بەرهەمەکان هەناردە بکەیت بۆ Excel:',
      actions: [
        { label: '📊 هەناردەی هەموو سیستەم (.xlsx)', run: 'exportAllToExcel' },
        { label: '📦 هەناردەی بەرهەمەکان (.xlsx)', run: 'exportProductsToExcel' }
      ]
    };
  }

  if (rezzIncludesAny(norm, ['backup', 'recovery', 'باکئەپ', 'گەڕاندنەوە', 'خاڵی سەلامەتی'])) {
    return {
      text: '♻️ دەتوانیت خاڵێکی گەڕاندنەوە دروست بکەیت یان بچیتە پەڕەی باکئەپ و گەڕاندنەوە:',
      actions: [
        { label: '📸 دروستکردنی خاڵی گەڕاندنەوە', run: 'createManualRecoveryPoint' },
        { label: '💾 کردنەوەی پەڕەی باکئەپ', page: 'backup' }
      ]
    };
  }

  if (rezzIncludesAny(norm, ['open pos', 'بڕۆ بۆ فرۆشتن', 'کاشێر', 'فرۆشتنی نوێ'])) {
    if (typeof handlePosModule === 'function') handlePosModule('pos-sell');
    return { text: '🛒 پەڕەی کاڵا فرۆشتن (POS) کرایەوە!' };
  }

  // 4. Low stock & out of stock
  if (rezzIncludesAny(norm, ['کەمبوو', 'نەماوە', 'ستۆک', 'low stock', 'out of stock', 'alert', 'ئاگاداری', 'کەمە'])) {
    const outOfStock = ctx.products.filter(p => Number(p.quantity || 0) === 0);
    const lowStock = ctx.products.filter(p => Number(p.quantity || 0) > 0 && Number(p.quantity || 0) <= Number(p.min_stock || 5));

    const lines = [];
    if (outOfStock.length) {
      lines.push(`🚫 **نەماوە (${outOfStock.length} کاڵا):**`);
      outOfStock.slice(0, 5).forEach(p => lines.push(`• ${p.name} (${p.part_number || '-'})`));
    }
    if (lowStock.length) {
      lines.push(`\n⚠️ **لە کەمی دایە (${lowStock.length} کاڵا):**`);
      lowStock.slice(0, 5).forEach(p => lines.push(`• ${p.name}: ماوە **${p.quantity}** (کەمترین: ${p.min_stock || 5})`));
    }
    if (!lines.length) {
      return { text: '🎉 هەموو کاڵاکان ستۆکی تەواویان هەیە و هیچ کەمبوونێک نییە!' };
    }
    return {
      text: lines.join('\n'),
      actions: [{ label: '📦 کردنەوەی بەرهەمەکان', page: 'products' }]
    };
  }

  // 5. Today / Total Sales & Profit
  if (rezzIncludesAny(norm, ['فرۆشتن', 'فروشتن', 'قازانج', 'sales', 'revenue', 'profit', 'ئەمڕۆ', 'today'])) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todaySales = ctx.sales.filter(s => String(s.sale_date || '').startsWith(todayStr));
    const totalRev = ctx.sales.reduce((sum, s) => sum + Number(s.total_price || 0), 0);
    const todayRev = todaySales.reduce((sum, s) => sum + Number(s.total_price || 0), 0);
    const totalPaid = ctx.sales.reduce((sum, s) => sum + Number(s.paid_amount || 0), 0);
    const totalDue = Math.max(0, totalRev - totalPaid);

    return {
      text: `💰 **شیکردنەوەی فرۆشتن (ئۆفلاین)**\n` +
        `• فرۆشتنی ئەمڕۆ: **${todaySales.length}** وەسڵ (**${rezzFormatNum(todayRev)} IQD**)\n` +
        `• کۆی هەموو فرۆشتنەکان: **${ctx.sales.length}** وەسڵ (**${rezzFormatNum(totalRev)} IQD**)\n` +
        `• پارەی وەرگیراو: **${rezzFormatNum(totalPaid)} IQD**\n` +
        `• ماوەی قەرز لە فرۆشتن: **${rezzFormatNum(totalDue)} IQD**`,
      actions: [
        { label: '💰 پەڕەی فرۆشتنەکان', page: 'sales' },
        { label: '📊 هەناردەی فرۆشتن بۆ Excel', run: 'exportSalesToExcel' }
      ]
    };
  }

  // 6. Debts / Customers
  if (rezzIncludesAny(norm, ['قەرز', 'قەرزار', 'کڕیار', 'debt', 'customer', 'credit'])) {
    const debtorsWithDebt = ctx.debtors.filter(d => Number(d.balance || d.debt || d.amount || 0) > 0);
    const salesDebt = ctx.sales.reduce((sum, s) => sum + Math.max(0, Number(s.total_price || 0) - Number(s.paid_amount || 0)), 0);
    const lines = [
      `👥 **ڕاپۆرتی قەرز و کڕیارەکان**`,
      `• قەرزی تۆمارکراو لەسەر وەسڵەکان: **${rezzFormatNum(salesDebt)} IQD**`,
      `• ژمارەی قەرزدارەکان: **${debtorsWithDebt.length}**`
    ];
    debtorsWithDebt.slice(0, 5).forEach(d => {
      lines.push(`• ${d.name || 'کڕیار'}: **${rezzFormatNum(d.balance || d.debt || d.amount)} IQD**`);
    });
    return {
      text: lines.join('\n'),
      actions: [{ label: '👥 کردنەوەی کڕیار و قەرز', page: 'customers' }]
    };
  }

  // 7. Expenses
  if (rezzIncludesAny(norm, ['مەسروف', 'خەرجی', 'سەرف', 'expense'])) {
    const totalExp = ctx.expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    return {
      text: `💸 **ڕاپۆرتی مەسروفات**\n• ژمارەی تۆمارەکان: **${ctx.expenses.length}**\n• کۆی گشتی مەسروفات: **${rezzFormatNum(totalExp)} IQD**`,
      actions: [{ label: '💸 کردنەوەی مەسروفات', page: 'expenses' }]
    };
  }

  // 8. General System Summary
  if (rezzIncludesAny(norm, ['ڕاپۆرت', 'گشتی', 'summary', 'report', 'status', 'ئامار', 'چەند'])) {
    const totalQty = ctx.products.reduce((s, p) => s + Number(p.quantity || 0), 0);
    const invValue = ctx.products.reduce((s, p) => s + (Number(p.quantity || 0) * Number(p.sell_price_iqd || 0)), 0);
    const alerts = ctx.products.filter(p => Number(p.quantity || 0) <= Number(p.min_stock || 5)).length;
    const totalSales = ctx.sales.reduce((s, x) => s + Number(x.total_price || 0), 0);

    return {
      text: `📊 **ڕاپۆرتی گشتی سیستەم (Rezz AI)**\n` +
        `• کۆی بەرهەمەکان: **${ctx.products.length}** جۆر (**${rezzFormatNum(totalQty)}** دانە)\n` +
        `• بەهای مەخزەن: **${rezzFormatNum(invValue)} IQD**\n` +
        `• ئاگاداری کەمبوونی ستۆک: **${alerts}** کاڵا\n` +
        `• کۆی فرۆشتن: **${ctx.sales.length}** (**${rezzFormatNum(totalSales)} IQD**)\n` +
        `• نرخی دۆلار: **1$ = ${rezzFormatNum(ctx.rate)} IQD**`,
      actions: [
        { label: '📊 هەناردەی هەموو سیستەم (.xlsx)', run: 'exportAllToExcel' }
      ]
    };
  }

  // 9. Smart Product Search across name, part_number, barcode, model, brand, category
  const stopWords = ['بۆم', 'بدۆزەرەوە', 'نرخی', 'چەندە', 'هەیە', 'کاڵای', 'search', 'find', 'price', 'of', 'for', 'how', 'much'];
  const tokens = norm.split(/\s+/).filter(t => t.length >= 2 && !stopWords.includes(t));

  if (tokens.length > 0) {
    const matches = ctx.products
      .map(p => {
        const hay = rezzNormalize(`${p.name} ${p.part_number || ''} ${p.barcode || ''} ${p.model || ''} ${p.brand || ''} ${p.category_name || ''}`);
        const score = tokens.reduce((sc, tok) => sc + (hay.includes(tok) ? 1 : 0), 0);
        return { p, score };
      })
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    if (matches.length > 0) {
      const lines = [`🔍 **${matches.length} کاڵای هاوشێوە دۆزرانەوە:**`];
      matches.forEach(({ p }) => {
        const qty = Number(p.quantity || 0);
        const statusIcon = qty === 0 ? '🚫' : qty <= Number(p.min_stock || 5) ? '⚠️' : '✅';
        lines.push(
          `${statusIcon} **${p.name}**\n` +
          `   دانە: **${qty}** | نرخ: **${rezzFormatNum(p.sell_price_iqd)} IQD** ($${Number(p.sell_price_usd || 0).toFixed(2)}) | شوێن: ${p.location || '-'}`
        );
      });
      return {
        text: lines.join('\n'),
        actions: [{ label: '📦 کردنەوەی بەرهەمەکان', page: 'products' }]
      };
    }
  }

  // 10. Helpful fallback
  return {
    text: `تێنەگەیشتم لە **"${query}"**.\nدەتوانیت ناوی کاڵا یان ژمارەی پارچە بنووسیت بۆ گەڕان، یان یەکێک لەمانە تاقیبکەیتەوە:`,
    actions: [
      { label: '📊 ڕاپۆرتی گشتی', query: 'ڕاپۆرتی گشتی' },
      { label: '⚠️ کاڵا کەمبووەکان', query: 'کاڵا کەمبووەکان' },
      { label: '💰 فرۆشتنی ئەمڕۆ', query: 'فرۆشتنی ئەمڕۆ' },
      { label: '💱 100$ بە دینار', query: '100$' }
    ]
  };
}

async function rezzAskOnline(rawQuery, ctx, settings) {
  const contextSummary = rezzBuildContextSummary(ctx);
  const base = typeof API_BASE !== 'undefined' ? API_BASE : '/api';
  const history = rezzMessages.slice(-8).map(m => ({ role: m.role, text: m.text }));

  // 1. Try backend AI proxy first
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(`${base}/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        message: rawQuery,
        history,
        contextSummary,
        provider: settings.provider,
        apiKey: settings.apiKey
      })
    });
    clearTimeout(timer);
    const json = await res.json().catch(() => null);
    if (res.ok && json && json.success && json.reply) {
      return { text: json.reply, online: true };
    }
  } catch (e) {
    // Backend unavailable; try direct Gemini if user provided key
  }

  // 2. Direct browser fallback for Gemini if user supplied an API key
  if (settings.apiKey && (settings.provider === 'gemini' || (settings.provider === 'auto' && settings.apiKey.startsWith('AIza')))) {
    try {
      const sysPrompt = `You are Rezz (ڕێز), the smart AI assistant for Auto Part POS. Reply in the user's language (Kurdish, Arabic, or English). Live store context: ${JSON.stringify(contextSummary)}`;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysPrompt }] },
          contents: [{ role: 'user', parts: [{ text: String(rawQuery) }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 700 }
        })
      });
      const json = await res.json().catch(() => null);
      const reply = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (res.ok && reply) return { text: reply, online: true };
    } catch (e) {
      // Fallback to offline
    }
  }

  return null;
}

async function rezzGenerateReply(rawQuery) {
  const query = String(rawQuery || '').trim();
  if (!query) return { text: 'تکایە پرسیارێک بنووسە!' };

  const ctx = await rezzCollectSystemContext();
  const settings = getRezzSettings();

  if (settings.mode !== 'offline' && navigator.onLine && (settings.apiKey || rezzServerConfigured)) {
    const onlineReply = await rezzAskOnline(query, ctx, settings);
    if (onlineReply) return onlineReply;
  }

  return rezzGenerateOfflineReply(query, ctx);
}

// ── UI Widget Logic ──
let rezzMessages = [];

function loadRezzHistory() {
  try {
    const raw = localStorage.getItem(REZZ_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed) && parsed.length) {
      rezzMessages = parsed.slice(-30);
      return;
    }
  } catch (e) {
    // Ignore
  }
  rezzMessages = [{
    role: 'bot',
    text: 'سڵاو! من **Rezz (ڕێز)**ـم 🤖\nیاریدەدەری زیرەکی ئۆفلاین بۆ سیستەمی Auto Part.\nلێم بپرسە دەربارەی کاڵا، ستۆک، فرۆشتن، قەرز یان گۆڕینی دراو!'
  }];
}

function saveRezzHistory() {
  try {
    localStorage.setItem(REZZ_HISTORY_KEY, JSON.stringify(rezzMessages.slice(-30)));
  } catch (e) {
    // Ignore quota errors
  }
}

function formatRezzMarkdown(text) {
  return rezzEscape(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

function renderRezzMessages() {
  const box = document.getElementById('rezzChatMessages');
  if (!box) return;

  box.innerHTML = rezzMessages.map((msg, idx) => {
    const cls = msg.role === 'user' ? 'rezz-msg rezz-msg-user' : 'rezz-msg rezz-msg-bot';
    const actionsHtml = Array.isArray(msg.actions) && msg.actions.length
      ? `<div class="rezz-msg-actions">${msg.actions.map((a, aIdx) =>
          `<button type="button" class="rezz-action-chip" onclick="handleRezzAction(${idx}, ${aIdx})">${rezzEscape(a.label)}</button>`
        ).join('')}</div>`
      : '';
    return `<div class="${cls}"><div class="rezz-bubble">${formatRezzMarkdown(msg.text)}</div>${actionsHtml}</div>`;
  }).join('');

  box.scrollTop = box.scrollHeight;
}

function toggleRezzPanel(forceState) {
  const panel = document.getElementById('rezzAiPanel');
  if (!panel) return;
  const isOpen = typeof forceState === 'boolean' ? forceState : !panel.classList.contains('open');
  panel.classList.toggle('open', isOpen);
  if (isOpen) {
    renderRezzMessages();
    setTimeout(() => document.getElementById('rezzChatInput')?.focus(), 80);
  }
}

function clearRezzChat() {
  localStorage.removeItem(REZZ_HISTORY_KEY);
  loadRezzHistory();
  renderRezzMessages();
}

async function sendRezzMessage(prefillText = null) {
  const input = document.getElementById('rezzChatInput');
  const text = prefillText !== null ? String(prefillText) : (input ? input.value : '');
  const trimmed = text.trim();
  if (!trimmed) return;

  if (input && prefillText === null) input.value = '';

  rezzMessages.push({ role: 'user', text: trimmed });
  rezzMessages.push({ role: 'bot', text: '⏳ بیرکردنەوە...', temp: true });
  renderRezzMessages();

  const reply = await rezzGenerateReply(trimmed);
  rezzMessages = rezzMessages.filter(m => !m.temp);
  rezzMessages.push({ role: 'bot', text: reply.text, actions: reply.actions || [] });
  saveRezzHistory();
  renderRezzMessages();
  updateRezzStatusBadge();
}

function handleRezzAction(msgIdx, actionIdx) {
  const msg = rezzMessages[msgIdx];
  const action = msg?.actions?.[actionIdx];
  if (!action) return;

  if (action.query) {
    sendRezzMessage(action.query);
  } else if (action.page && typeof switchPage === 'function') {
    switchPage(action.page);
    toggleRezzPanel(false);
  } else if (action.run && typeof window[action.run] === 'function') {
    window[action.run]();
  }
}

function initRezzWidget() {
  loadRezzHistory();
  renderRezzMessages();
  checkRezzServerStatus();
  window.addEventListener('online', updateRezzStatusBadge);
  window.addEventListener('offline', updateRezzStatusBadge);
}

document.addEventListener('DOMContentLoaded', initRezzWidget);
