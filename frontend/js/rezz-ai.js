// =============================================
// Rezz - 100% Offline AI Assistant for Auto Part POS
// =============================================

const REZZ_HISTORY_KEY = 'autopart_rezz_history';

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

async function rezzGenerateReply(rawQuery) {
  const query = String(rawQuery || '').trim();
  if (!query) return { text: 'تکایە پرسیارێک بنووسە!' };

  const norm = rezzNormalize(query);
  const ctx = await rezzCollectSystemContext();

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
  renderRezzMessages();

  const reply = await rezzGenerateReply(trimmed);
  rezzMessages.push({ role: 'bot', text: reply.text, actions: reply.actions || [] });
  saveRezzHistory();
  renderRezzMessages();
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
}

document.addEventListener('DOMContentLoaded', initRezzWidget);
