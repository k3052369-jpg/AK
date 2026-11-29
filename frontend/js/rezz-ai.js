// =============================================
// Rezz - System Help Guide (Offline Documentation)
// =============================================

const REZZ_HISTORY_KEY = 'autopart_rezz_history';

function rezzEscape(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const REZZ_HELP_TOPICS = [
  {
    id: 'pos',
    keywords: ['pos', 'sell', 'فرۆشتن', 'فروشتن', 'کاشێر', 'سەبەتە', 'وەسڵ', 'invoice'],
    title: '🛒 چۆنیەتی فرۆشتن لە کاشێر (POS)',
    body:
      `1. لە شاشەی سەرەکی کلیک لە **کاڵا فرۆشتن (POS)** بکە.\n` +
      `2. بە ناو یان بارکۆد بگەڕێ یان کلیک لە کاڵاکان بکە بۆ زیادکردنیان بۆ وەسڵ.\n` +
      `3. دەتوانیت جۆری نرخ (تاك/کۆ)، دراو (دینار/دۆلار)، داشکاندن، و جۆری پارەدان (نەقد یان قەرز) دیاری بکەیت.\n` +
      `4. بۆ تەواوکردن کلیک لە **کاشێر** یان **وەسڵی A4** بکە بۆ تۆمارکردن و چاپکردن.`
  },
  {
    id: 'products',
    keywords: ['product', 'stock', 'بەرهەم', 'کاڵا', 'ستۆک', 'مەخزەن', 'بارکۆد', 'کەمبوو'],
    title: '📦 بەڕێوەبردنی بەرهەم و ستۆک',
    body:
      `1. لە بەشی **بەرهەمەکان** دەتوانیت کاڵای نوێ زیاد بکەیت (**➕ زیادکردنی بەرهەم**) یان دەستکاری نرخ و ژمارەی بکەیت.\n` +
      `2. بەشی **کاڵا کەمبووەکان** و **ئاگاداری ستۆک** ئەو کاڵایانەت پیشان دەدات کە تەواوبوون یان گەیشتوونەتە کەمترین ئاست.\n` +
      `3. دەتوانیت لە ڕێگەی کامێرا یان سکەنەرەوە بارکۆد بخوێنیتەوە.`
  },
  {
    id: 'excel',
    keywords: ['excel', 'xlsx', 'csv', 'ئێکسڵ', 'هەناردە', 'هاوردە', 'template'],
    title: '📊 چۆنیەتی بەکارهێنانی Excel (.xlsx)',
    body:
      `1. لە پەڕەکانی **بەرهەمەکان، فرۆشتنەکان، جۆرەکان، کۆمپانیاکان و کڕیارەکان** دوگمەی **📊 هەناردە بۆ Excel** هەیە.\n` +
      `2. بۆ زیادکردنی کاڵا بە کۆمەڵ: کلیک لە **📄 نموونەی Excel** بکە، فایلەکە پڕبکەرەوە، پاشان کلیک لە **📥 هاوردەکردن لە Excel** بکە.\n` +
      `3. لە پەڕەی **پاشەکەوتی داتاکان** دەتوانیت بە یەک کلیک هەموو سیستەمەکە بۆ یەک فایلی Excel (٦ شیت) هەناردە بکەیت.`
  },
  {
    id: 'recovery',
    keywords: ['backup', 'recovery', 'restore', 'باکئەپ', 'گەڕاندنەوە', 'سەلامەتی', 'ڕیسێت'],
    title: '♻️ باکئەپ و سیستەمی گەڕاندنەوە (Recovery)',
    body:
      `1. پەڕەی **💾 پاشەکەوتی داتاکان** بکەرەوە.\n` +
      `2. سیستەم هەموو ڕۆژێک خۆکارانە خاڵێکی سەلامەتی دروست دەکات، هەروەها دەتوانیت بە دەست کلیک لە **📸 دروستکردنی خاڵی گەڕاندنەوە** بکەیت.\n` +
      `3. دەتوانیت داتاکان لە فایلی **JSON** یان **Excel (.xlsx/.xls/.csv)** بگەڕێنیتەوە — پێش هەر گەڕاندنەوەیەک خاڵێکی سەلامەتی بە خۆکار هەڵدەگیرێت.`
  },
  {
    id: 'print',
    keywords: ['print', 'a4', 'receipt', 'چاپ', 'پسوڵە', 'وەسڵی a4'],
    title: '🖨️ چاپکردنی وەسڵ (A4 و کاشێر)',
    body:
      `1. **وەسڵی کاشێر (72mm):** گونجاوە بۆ پرینتەری تێرمالی کاشێر.\n` +
      `2. **وەسڵی A4:** وەسڵی تەواو بە شێوەی خشتەی فەرمی لەسەر لاپەڕەی A4 چاپ دەکات.\n` +
      `3. لە پەڕەی **فرۆشتنەکان** و **کەشف حساب**ـیش دەتوانیت هەر وەسڵێکی پێشوو دووبارە چاپ بکەیتەوە.`
  },
  {
    id: 'finance',
    keywords: ['debt', 'customer', 'expense', 'safe', 'قەرز', 'کڕیار', 'مەسروف', 'خەرجی', 'قاسە', 'دۆلار', 'rate'],
    title: '👥 کڕیار، قەرز، مەسروفات و قاسە',
    body:
      `1. **فرۆشتنی قەرز:** لە کاشێر کڕیارێک هەڵبژێرە و جۆری پارەدان بکە بە **قەرز**.\n` +
      `2. **وەرگرتنەوەی قەرز:** لە بەشی **کڕیار و قەرز** یان **وەرگرتنەوەی قەرز** بڕی پارەی وەرگیراو تۆمار بکە.\n` +
      `3. **مەسروفات و قاسە:** هەموو خەرجییەکانی ڕۆژانە لە **پارە سەرفکردن** تۆمار دەکرێن و لە ڕاپۆرتی قاسە دەردەکەون.`
  }
];

function rezzGetHelpReply(rawQuery) {
  const q = String(rawQuery || '').toLowerCase().trim();
  if (!q || ['help', 'یارمەتی', 'سڵاو', 'سلاو', 'hello', 'hi'].includes(q)) {
    return {
      text: `سڵاو! من **ڕێبەری سیستەمی Auto Part (Rezz Help)**ـم 📘\nکلیک لە یەکێک لەم بەشانەی خوارەوە بکە یان پرسیارێک بنووسە بۆ ئەوەی بزانیت چۆن کار دەکات:`,
      actions: [
        { label: '🛒 فرۆشتن (POS)', query: 'pos' },
        { label: '📦 بەرهەم و ستۆک', query: 'products' },
        { label: '📊 Excel', query: 'excel' },
        { label: '♻️ باکئەپ و گەڕاندنەوە', query: 'recovery' },
        { label: '🖨️ چاپکردنی A4', query: 'print' },
        { label: '👥 قەرز و مەسروفات', query: 'finance' }
      ]
    };
  }

  const matched = REZZ_HELP_TOPICS.filter(topic =>
    topic.keywords.some(k => q.includes(k))
  );

  if (matched.length > 0) {
    const primary = matched[0];
    return {
      text: `**${primary.title}**\n\n${primary.body}`,
      actions: REZZ_HELP_TOPICS
        .filter(t => t.id !== primary.id)
        .slice(0, 3)
        .map(t => ({ label: t.title.split(' ')[0] + ' ' + t.title.split(' ').slice(1, 3).join(' '), query: t.id }))
    };
  }

  return {
    text: `ببورە، بابەتێکی تایبەت بە **"${rawQuery}"** نەدۆزرایەوە.\nتکایە یەکێک لەم بەشانەی ڕێبەرەکە هەڵبژێرە:`,
    actions: [
      { label: '🛒 فرۆشتن (POS)', query: 'pos' },
      { label: '📦 بەرهەم و ستۆک', query: 'products' },
      { label: '📊 Excel', query: 'excel' },
      { label: '♻️ گەڕاندنەوە', query: 'recovery' }
    ]
  };
}

// ── UI Widget Logic ──
let rezzMessages = [];

function loadRezzHistory() {
  try {
    const raw = localStorage.getItem(REZZ_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed) && parsed.length) {
      rezzMessages = parsed.slice(-20);
      return;
    }
  } catch (e) {
    // Ignore
  }
  rezzMessages = [{
    role: 'bot',
    text: 'سڵاو! بەخێربێیت بۆ **ڕێبەری سیستەم (Rezz Help)** 📘\nدەتوانیت بپرسیت هەر بەشێکی سیستەم چۆن کاردەکات (فرۆشتن، بەرهەم، Excel، باکئەپ و گەڕاندنەوە، چاپکردن، قەرز).',
    actions: [
      { label: '🛒 فرۆشتن (POS)', query: 'pos' },
      { label: '📊 Excel', query: 'excel' },
      { label: '♻️ گەڕاندنەوە', query: 'recovery' }
    ]
  }];
}

function saveRezzHistory() {
  try {
    localStorage.setItem(REZZ_HISTORY_KEY, JSON.stringify(rezzMessages.slice(-20)));
  } catch (e) {
    // Ignore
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

function sendRezzMessage(prefillText = null) {
  const input = document.getElementById('rezzChatInput');
  const text = prefillText !== null ? String(prefillText) : (input ? input.value : '');
  const trimmed = text.trim();
  if (!trimmed) return;

  if (input && prefillText === null) input.value = '';

  rezzMessages.push({ role: 'user', text: trimmed });
  const reply = rezzGetHelpReply(trimmed);
  rezzMessages.push({ role: 'bot', text: reply.text, actions: reply.actions || [] });
  saveRezzHistory();
  renderRezzMessages();
}

function handleRezzAction(msgIdx, actionIdx) {
  const msg = rezzMessages[msgIdx];
  const action = msg?.actions?.[actionIdx];
  if (!action) return;
  if (action.query) sendRezzMessage(action.query);
}

function initRezzWidget() {
  loadRezzHistory();
  renderRezzMessages();
}

document.addEventListener('DOMContentLoaded', initRezzWidget);
