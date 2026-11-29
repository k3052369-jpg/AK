// =============================================
// Rezz - Advanced 100% Offline AI & Automation Engine
// =============================================

const REZZ_HISTORY_KEY = 'autopart_rezz_history';

const rezzMemory = {
  lastProductId: null,
  lastProductName: null,
  pendingConfirm: null
};

function rezzEscape(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function rezzToLatinDigits(str) {
  return String(str || '')
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0));
}

function rezzReadLocal(key, fallback) {
  try {
    const raw = localStorage.getItem('autopart_' + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function rezzWriteLocal(key, val) {
  try {
    localStorage.setItem('autopart_' + key, JSON.stringify(val));
  } catch (e) {
    console.warn('Rezz localStorage write failed:', e);
  }
}

function rezzGetRate() {
  const rate = Number(localStorage.getItem('autopart_rate'));
  return rate > 0 ? rate : 1500;
}

function rezzFormatNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function rezzNormalize(text) {
  return rezzToLatinDigits(String(text || ''))
    .toLowerCase()
    .replace(/[إأآا]/g, 'ا')
    .replace(/[يى]/g, 'ی')
    .replace(/ة/g, 'ە')
    .replace(/,/g, '')
    .trim();
}

function rezzIncludesAny(text, keywords) {
  return keywords.some(k => text.includes(rezzNormalize(k)));
}

function rezzLevenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      m[i][j] = a[i - 1] === b[j - 1]
        ? m[i - 1][j - 1]
        : 1 + Math.min(m[i - 1][j], m[i][j - 1], m[i - 1][j - 1]);
    }
  }
  return m[a.length][b.length];
}

async function rezzCollectSystemContext() {
  let products = rezzReadLocal('products', typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS : []);
  let categories = rezzReadLocal('categories', typeof INITIAL_CATEGORIES !== 'undefined' ? INITIAL_CATEGORIES : []);
  let suppliers = rezzReadLocal('companies', typeof INITIAL_COMPANIES !== 'undefined' ? INITIAL_COMPANIES : []);
  let sales = rezzReadLocal('sales', []);
  let expenses = rezzReadLocal('pos_expenses', []);
  let debtors = rezzReadLocal('debtors_records', []);

  const base = typeof API_BASE !== 'undefined' ? API_BASE : '/api';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const [prodRes, salesRes, catRes] = await Promise.all([
      fetch(`${base}/products?limit=1000`, { signal: controller.signal }).then(r => r.json()).catch(() => null),
      fetch(`${base}/sales?limit=1000`, { signal: controller.signal }).then(r => r.json()).catch(() => null),
      fetch(`${base}/categories`, { signal: controller.signal }).then(r => r.json()).catch(() => null)
    ]);
    clearTimeout(timer);
    if (prodRes && prodRes.success && Array.isArray(prodRes.data) && prodRes.data.length) products = prodRes.data;
    if (salesRes && salesRes.success && Array.isArray(salesRes.data) && salesRes.data.length) sales = salesRes.data;
    if (catRes && catRes.success && Array.isArray(catRes.data) && catRes.data.length) categories = catRes.data;
  } catch (e) {
    // Offline mode: localStorage already loaded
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

function rezzFindBestProduct(queryText, products) {
  const norm = rezzNormalize(queryText);
  if (!norm) return null;

  // Check pronoun reference to last discussed product
  if (rezzMemory.lastProductId && rezzIncludesAny(norm, ['ئەمە', 'ئەو', 'هەمان', 'it', 'its', 'this', 'that', 'same'])) {
    const memMatch = products.find(p => String(p.id) === String(rezzMemory.lastProductId));
    if (memMatch) return memMatch;
  }

  const ignore = new Set([
    'add', 'set', 'change', 'update', 'sell', 'buy', 'to', 'of', 'for', 'the', 'a', 'an',
    'price', 'qty', 'quantity', 'stock', 'product', 'item', 'cart', 'more', 'by', 'into',
    'زیادکردنی', 'زیادبکە', 'بکە', 'گۆڕینی', 'نرخی', 'نرخ', 'دانە', 'ستۆکی', 'ستۆک',
    'بۆ', 'لە', 'فرۆشتنی', 'بفرۆشە', 'کاڵای', 'کاڵا', 'بەرهەم', 'بەرهەمی'
  ]);

  const tokens = norm.split(/\s+/).filter(t => t.length >= 2 && !/^\d+(\.\d+)?k?\$?$/.test(t) && !ignore.has(t));
  if (!tokens.length) return null;

  // Exact part_number or barcode match
  for (const tok of tokens) {
    const exact = products.find(p =>
      rezzNormalize(p.part_number || '') === tok ||
      rezzNormalize(p.barcode || '') === tok
    );
    if (exact) return exact;
  }

  let best = null;
  let bestScore = 0;

  for (const p of products) {
    const hay = rezzNormalize(`${p.name} ${p.part_number || ''} ${p.barcode || ''} ${p.model || ''} ${p.brand || ''} ${p.category_name || ''}`);
    const hayWords = hay.split(/\s+/);
    let score = 0;

    for (const tok of tokens) {
      if (hay.includes(tok)) {
        score += 3;
      } else {
        // Fuzzy match against individual words for typos
        for (const hw of hayWords) {
          if (hw.length >= 4 && tok.length >= 4 && rezzLevenshtein(tok, hw) <= 1) {
            score += 1.5;
            break;
          }
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }

  return bestScore >= 1.5 ? best : null;
}

function rezzSearchProducts(queryText, products) {
  const norm = rezzNormalize(queryText);
  const stopWords = new Set(['بۆم', 'بدۆزەرەوە', 'نرخی', 'چەندە', 'هەیە', 'کاڵای', 'search', 'find', 'price', 'of', 'for', 'how', 'much', 'show', 'list']);
  const tokens = norm.split(/\s+/).filter(t => t.length >= 2 && !stopWords.has(t));
  if (!tokens.length) return [];

  return products
    .map(p => {
      const hay = rezzNormalize(`${p.name} ${p.part_number || ''} ${p.barcode || ''} ${p.model || ''} ${p.brand || ''} ${p.category_name || ''}`);
      const hayWords = hay.split(/\s+/);
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 3;
        else if (hayWords.some(hw => hw.length >= 4 && tok.length >= 4 && rezzLevenshtein(tok, hw) <= 1)) score += 1.5;
      }
      return { p, score };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}

function rezzExtractNumbers(rawText) {
  const norm = rezzToLatinDigits(rawText).replace(/,/g, '');
  const matches = [];
  const regex = /(\d+(?:\.\d+)?)\s*(k|\$|usd|iqd|%)?/gi;
  let m;
  while ((m = regex.exec(norm)) !== null) {
    let val = Number(m[1]);
    const unit = (m[2] || '').toLowerCase();
    if (unit === 'k') val *= 1000;
    matches.push({ val, unit, raw: m[0] });
  }
  return matches;
}

async function rezzRefreshUi() {
  try {
    if (typeof loadDashboard === 'function') await loadDashboard();
    if (typeof loadProducts === 'function') await loadProducts(1);
    if (typeof loadSales === 'function') await loadSales(1);
    if (typeof loadSalesSummary === 'function') await loadSalesSummary();
    if (typeof loadCategories === 'function') await loadCategories();
    if (typeof loadCustomers === 'function') await loadCustomers();
    if (typeof loadExpenses === 'function') await loadExpenses();
  } catch (e) {
    // Ignore inactive tabs
  }
}

// ── Automated Action Handlers ──

async function rezzAutoUpdateProduct(product, updates) {
  const payload = {
    name: updates.name !== undefined ? updates.name : product.name,
    category_id: updates.category_id !== undefined ? updates.category_id : (product.category_id || 1),
    brand: product.brand || '',
    model: product.model || '',
    part_number: product.part_number || '',
    barcode: product.barcode || '',
    quantity: updates.quantity !== undefined ? updates.quantity : Number(product.quantity || 0),
    buy_price_iqd: updates.buy_price_iqd !== undefined ? updates.buy_price_iqd : Number(product.buy_price_iqd || 0),
    sell_price_iqd: updates.sell_price_iqd !== undefined ? updates.sell_price_iqd : Number(product.sell_price_iqd || 0),
    buy_price_usd: updates.buy_price_usd !== undefined ? updates.buy_price_usd : Number(product.buy_price_usd || 0),
    sell_price_usd: updates.sell_price_usd !== undefined ? updates.sell_price_usd : Number(product.sell_price_usd || 0),
    min_stock: Number(product.min_stock || 5),
    location: product.location || '',
    description: product.description || ''
  };

  if (typeof apiCall === 'function') {
    await apiCall(`/products/${product.id}`, 'PUT', payload);
  }
  // Ensure localStorage reflects update even if API returned ok
  const localProds = rezzReadLocal('products', typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS : []);
  const idx = localProds.findIndex(p => String(p.id) === String(product.id));
  if (idx !== -1) {
    localProds[idx] = { ...localProds[idx], ...payload };
    rezzWriteLocal('products', localProds);
  }
  await rezzRefreshUi();
}

async function rezzHandleAddProduct(rawQuery, ctx) {
  const norm = rezzToLatinDigits(rawQuery);
  const priceMatch = norm.match(/(?:price|نرخی|نرخ|سعر)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(k|\$|usd|iqd)?/i);
  const qtyMatch = norm.match(/(?:qty|quantity|stock|دانە|بڕ|الكمية)\s*[:=]?\s*(\d+)/i);

  let sellIQD = 0;
  let sellUSD = 0;
  let qty = qtyMatch ? Number(qtyMatch[1]) : 1;

  if (priceMatch) {
    let p = Number(priceMatch[1]);
    const u = (priceMatch[2] || '').toLowerCase();
    if (u === 'k') p *= 1000;
    if (u === '$' || u === 'usd') {
      sellUSD = p;
      sellIQD = Math.round(p * ctx.rate);
    } else {
      sellIQD = p;
      sellUSD = Number((p / ctx.rate).toFixed(2));
    }
  } else {
    // Check trailing numbers: "<name> <price> <qty>"
    const nums = rezzExtractNumbers(norm);
    if (nums.length >= 1) {
      const first = nums[0];
      if (first.unit === '$' || first.unit === 'usd') {
        sellUSD = first.val;
        sellIQD = Math.round(first.val * ctx.rate);
      } else {
        sellIQD = first.val;
        sellUSD = Number((first.val / ctx.rate).toFixed(2));
      }
    }
    if (nums.length >= 2) qty = nums[1].val;
  }

  // Extract product name by stripping command keywords & numeric clauses
  let name = norm
    .replace(/^(?:add\s+product|new\s+product|create\s+product|زیادکردنی\s+کاڵا|زیادکردنی\s+بەرهەم|کاڵای\s+نوێ|اضافة\s+منتج)\s*/i, '')
    .replace(/(?:price|نرخی|نرخ|سعر)\s*[:=]?\s*\d+(?:\.\d+)?\s*(?:k|\$|usd|iqd)?/gi, '')
    .replace(/(?:qty|quantity|stock|دانە|بڕ|الكمية)\s*[:=]?\s*\d+/gi, '')
    .replace(/\b\d+(?:\.\d+)?\s*(?:k|\$|usd|iqd)?\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!name || name.length < 2) {
    return {
      text: '⚠️ تکایە ناوی کاڵاکە بنووسە، بۆ نموونە:\n`add product Toyota Oil Filter price 15000 qty 20`'
    };
  }

  const matchedCat = ctx.categories.find(c => norm.toLowerCase().includes(String(c.name).toLowerCase())) || ctx.categories[0];
  const payload = {
    name,
    category_id: matchedCat ? matchedCat.id : 1,
    brand: '',
    model: '',
    part_number: '',
    barcode: String(Date.now()).slice(-10),
    quantity: qty,
    buy_price_iqd: Math.round(sellIQD * 0.75),
    sell_price_iqd: sellIQD,
    buy_price_usd: Number((sellUSD * 0.75).toFixed(2)),
    sell_price_usd: sellUSD,
    min_stock: 5,
    location: '',
    description: 'زیادکرا لەلایەن Rezz AI'
  };

  const res = typeof apiCall === 'function' ? await apiCall('/products', 'POST', payload) : null;
  if (res && res.data) {
    rezzMemory.lastProductId = res.data.id;
    rezzMemory.lastProductName = res.data.name;
  }
  await rezzRefreshUi();

  return {
    text: `✅ **بەرهەمی نوێ بە شێوەی خۆکار زیادکرا!**\n` +
      `• ناو: **${name}**\n` +
      `• نرخ: **${rezzFormatNum(sellIQD)} IQD** ($${sellUSD.toFixed(2)})\n` +
      `• دانە: **${qty}**\n` +
      `• جۆر: ${matchedCat ? matchedCat.name : 'گشتی'}`,
    actions: [{ label: '📦 بینینی بەرهەمەکان', page: 'products' }]
  };
}

async function rezzHandleStockChange(rawQuery, ctx) {
  const norm = rezzNormalize(rawQuery);
  const nums = rezzExtractNumbers(rawQuery);
  if (!nums.length) return null;

  const product = rezzFindBestProduct(rawQuery, ctx.products);
  if (!product) {
    return { text: '⚠️ نەمتوانی ئەو کاڵایە بدۆزمەوە. تکایە ناو یان ژمارەی پارچەکە بە ڕوونی بنووسە.' };
  }

  const amount = Math.round(nums[0].val);
  const currentQty = Number(product.quantity || 0);
  const isAdd = rezzIncludesAny(norm, ['add', 'plus', 'restock', 'زیاد', 'زیادبکە', 'اضافة', '+']);
  const isSub = rezzIncludesAny(norm, ['remove', 'subtract', 'minus', 'کەم', 'داشکێنە', '-']);

  let newQty = amount;
  if (isAdd && !rezzIncludesAny(norm, ['set', 'بکە', 'to'])) {
    newQty = currentQty + amount;
  } else if (isSub) {
    newQty = Math.max(0, currentQty - amount);
  }

  await rezzAutoUpdateProduct(product, { quantity: newQty });
  rezzMemory.lastProductId = product.id;
  rezzMemory.lastProductName = product.name;

  return {
    text: `✅ **ستۆک بە شێوەی خۆکار نوێکرایەوە!**\n` +
      `• کاڵا: **${product.name}**\n` +
      `• پێشوو: ${currentQty} دانە → ئێستا: **${newQty} دانە**`,
    actions: [{ label: '📦 پەڕەی بەرهەمەکان', page: 'products' }]
  };
}

async function rezzHandlePriceChange(rawQuery, ctx) {
  const norm = rezzNormalize(rawQuery);
  const nums = rezzExtractNumbers(rawQuery);
  if (!nums.length) return null;

  // Bulk % price adjustment
  const pctNum = nums.find(n => n.unit === '%');
  if (pctNum && rezzIncludesAny(norm, ['all', 'هەموو', 'هەمووی', 'every', 'الكل'])) {
    const isDecrease = rezzIncludesAny(norm, ['decrease', 'discount', 'reduce', 'کەم', 'داشکاندن', 'نزم']);
    const factor = isDecrease ? (1 - pctNum.val / 100) : (1 + pctNum.val / 100);

    rezzMemory.pendingConfirm = async () => {
      for (const p of ctx.products) {
        const nextIQD = Math.max(0, Math.round(Number(p.sell_price_iqd || 0) * factor));
        const nextUSD = Number((nextIQD / ctx.rate).toFixed(2));
        await rezzAutoUpdateProduct(p, { sell_price_iqd: nextIQD, sell_price_usd: nextUSD });
      }
      return {
        text: `✅ نرخی **${ctx.products.length}** کاڵا بە ڕێژەی **${isDecrease ? '-' : '+'}${pctNum.val}%** نوێکرایەوە!`
      };
    };

    return {
      text: `⚠️ ئایا دڵنیایت لە گۆڕینی نرخی **هەموو ${ctx.products.length} کاڵاکە** بە ڕێژەی **${isDecrease ? '-' : '+'}${pctNum.val}%**؟`,
      actions: [{ label: '✅ بەڵێ، جێبەجێی بکە', confirmPending: true }]
    };
  }

  const product = rezzFindBestProduct(rawQuery, ctx.products);
  if (!product) {
    return { text: '⚠️ نەمتوانی ئەو کاڵایە بدۆزمەوە بۆ گۆڕینی نرخ.' };
  }

  const target = nums[nums.length - 1];
  const newIQD = (target.unit === '$' || target.unit === 'usd')
    ? Math.round(target.val * ctx.rate)
    : Math.round(target.val);
  const newUSD = (target.unit === '$' || target.unit === 'usd')
    ? Number(target.val.toFixed(2))
    : Number((newIQD / ctx.rate).toFixed(2));

  const oldIQD = Number(product.sell_price_iqd || 0);
  await rezzAutoUpdateProduct(product, { sell_price_iqd: newIQD, sell_price_usd: newUSD });
  rezzMemory.lastProductId = product.id;
  rezzMemory.lastProductName = product.name;

  return {
    text: `✅ **نرخ بە شێوەی خۆکار گۆڕدرا!**\n` +
      `• کاڵا: **${product.name}**\n` +
      `• پێشوو: ${rezzFormatNum(oldIQD)} IQD → ئێستا: **${rezzFormatNum(newIQD)} IQD** ($${newUSD.toFixed(2)})`
  };
}

async function rezzHandleQuickSell(rawQuery, ctx) {
  const norm = rezzNormalize(rawQuery);
  const nums = rezzExtractNumbers(rawQuery);
  const qty = nums.length ? Math.max(1, Math.round(nums[0].val)) : 1;

  const product = rezzFindBestProduct(rawQuery, ctx.products);
  if (!product) {
    return { text: '⚠️ نەمتوانی کاڵاکە بدۆزمەوە. بنووسە بۆ نموونە: `sell 2 NGK`' };
  }

  // If user asked to add to POS cart
  if (rezzIncludesAny(norm, ['cart', 'سەبەتە', 'pos', 'کاشێر'])) {
    if (typeof addProductToPosSellCart === 'function') {
      for (let i = 0; i < qty; i++) addProductToPosSellCart(product.id);
      if (typeof handlePosModule === 'function') handlePosModule('pos-sell');
      rezzMemory.lastProductId = product.id;
      rezzMemory.lastProductName = product.name;
      return { text: `🛒 **${qty} × ${product.name}** زیادکرا بۆ سەبەتەی کاشێر (POS)!` };
    }
  }

  if (Number(product.quantity || 0) < qty) {
    return {
      text: `🚫 لە مەخزەن تەنها **${Number(product.quantity || 0)}** دانە لە **${product.name}** ماوە (ناتوانرێت ${qty} بفرۆشرێت).`
    };
  }

  const unitPrice = Number(product.sell_price_iqd || Math.round((product.sell_price_usd || 0) * ctx.rate));
  const total = unitPrice * qty;

  let savedViaApi = false;
  try {
    const base = typeof API_BASE !== 'undefined' ? API_BASE : '/api';
    const res = await fetch(`${base}/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_id: product.id,
        stock_name: product.name,
        qr_code: product.part_number || '',
        quantity: qty,
        unit_price: unitPrice,
        discount: 0,
        paid_amount: total,
        customer_name: 'کڕیاری گشتی',
        notes: 'تۆمارکرا لەلایەن Rezz AI'
      })
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success) savedViaApi = true;
  } catch (e) {
    // Offline fallback
  }

  if (!savedViaApi) {
    const localSales = rezzReadLocal('sales', []);
    localSales.unshift({
      id: Date.now(),
      product_id: product.id,
      product_name: product.name,
      part_number: product.part_number || '',
      stock_name: product.name,
      qr_code: product.part_number || '',
      quantity: qty,
      unit_price: unitPrice,
      discount: 0,
      total_price: total,
      paid_amount: total,
      customer_name: 'کڕیاری گشتی',
      notes: 'تۆمارکرا لەلایەن Rezz AI',
      sale_date: new Date().toISOString()
    });
    rezzWriteLocal('sales', localSales);
    if (typeof adjustLocalProductStock === 'function') adjustLocalProductStock(product.id, -qty);
  }

  rezzMemory.lastProductId = product.id;
  rezzMemory.lastProductName = product.name;
  await rezzRefreshUi();

  return {
    text: `✅ **فرۆشتن بە شێوەی خۆکار تۆمارکرا!**\n` +
      `• کاڵا: **${product.name}**\n` +
      `• بڕ: **${qty} دانە** × ${rezzFormatNum(unitPrice)} IQD\n` +
      `• کۆی گشتی: **${rezzFormatNum(total)} IQD**\n` +
      `• ماوە لە ستۆک: **${Math.max(0, Number(product.quantity || 0) - qty)} دانە**`,
    actions: [{ label: '💰 بینینی فرۆشتنەکان', page: 'sales' }]
  };
}

async function rezzHandleAddExpense(rawQuery) {
  const nums = rezzExtractNumbers(rawQuery);
  if (!nums.length) {
    return { text: '⚠️ تکایە بڕی مەسروفاتەکە بنووسە، بۆ نموونە: `add expense electricity 50000`' };
  }

  const amount = Math.round(nums[nums.length - 1].val);
  const title = rezzToLatinDigits(rawQuery)
    .replace(/^(?:add\s+expense|expense|مەسروفات|مەسروف|خەرجی|سەرفکردنی|سەرف)\s*/i, '')
    .replace(/\b\d+(?:\.\d+)?\s*(?:k|\$|usd|iqd)?\b/gi, '')
    .replace(/\b(?:بۆ|for)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || 'مەسروفاتی گشتی';

  const expenseRecord = {
    id: Date.now(),
    title,
    category: title,
    amount,
    expense_date: new Date().toISOString().slice(0, 10),
    notes: 'تۆمارکرا لەلایەن Rezz AI'
  };

  try {
    if (typeof posApiCall === 'function') {
      await posApiCall('/pos/expenses', 'POST', { title, amount, expense_date: expenseRecord.expense_date, notes: expenseRecord.notes });
    }
  } catch (e) {
    // Fallback below
  }

  const localExp = rezzReadLocal('pos_expenses', []);
  localExp.unshift(expenseRecord);
  rezzWriteLocal('pos_expenses', localExp);
  await rezzRefreshUi();

  return {
    text: `✅ **مەسروفات بە شێوەی خۆکار تۆمارکرا!**\n` +
      `• بابەت: **${title}**\n` +
      `• بڕ: **${rezzFormatNum(amount)} IQD**\n` +
      `• بەروار: ${expenseRecord.expense_date}`,
    actions: [{ label: '💸 پەڕەی مەسروفات', page: 'expenses' }]
  };
}

async function rezzHandleAddCustomer(rawQuery) {
  const clean = rezzToLatinDigits(rawQuery)
    .replace(/^(?:add\s+customer|new\s+customer|زیادکردنی\s+کڕیار|کڕیاری\s+نوێ)\s*/i, '')
    .trim();

  const phoneMatch = clean.match(/0\d{9,10}/);
  const phone = phoneMatch ? phoneMatch[0] : '';
  const name = clean.replace(/0\d{9,10}/g, '').replace(/\s+/g, ' ').trim();

  if (!name) {
    return { text: '⚠️ تکایە ناوی کڕیار بنووسە، بۆ نموونە: `add customer Azad 07501234567`' };
  }

  try {
    if (typeof posApiCall === 'function') {
      await posApiCall('/pos/customers', 'POST', { name, phone, address: '' });
    }
  } catch (e) {
    // Local fallback
  }

  await rezzRefreshUi();
  return {
    text: `✅ **کڕیاری نوێ زیادکرا!**\n• ناو: **${name}**${phone ? `\n• مۆبایل: ${phone}` : ''}`,
    actions: [{ label: '👥 پەڕەی کڕیارەکان', page: 'customers' }]
  };
}

function rezzHandleSetRate(rawQuery) {
  const nums = rezzExtractNumbers(rawQuery);
  if (!nums.length) return { text: '⚠️ تکایە نرخی دۆلار بنووسە، بۆ نموونە: `set rate 1500`' };
  const rate = Math.round(nums[0].val);
  if (rate <= 0) return { text: '⚠️ نرخی دۆلار دەبێت لە سفر گەورەتر بێت.' };

  localStorage.setItem('autopart_rate', String(rate));
  const rateEl = document.getElementById('exchangeRateDisplay');
  if (rateEl) rateEl.textContent = rezzFormatNum(rate);

  return {
    text: `✅ **نرخی دۆلار نوێکرایەوە:** 1$ = **${rezzFormatNum(rate)} IQD**`
  };
}

function rezzHandleSmartReorder(ctx) {
  const needReorder = ctx.products
    .filter(p => Number(p.quantity || 0) <= Number(p.min_stock || 5))
    .sort((a, b) => Number(a.quantity || 0) - Number(b.quantity || 0));

  if (!needReorder.length) {
    return { text: '🎉 هەموو کاڵاکان ستۆکیان تەواوە و پێویستیان بە کڕین نییە!' };
  }

  let estCost = 0;
  const lines = [`📦 **پێشنیاری کڕینی زیرەک (${needReorder.length} کاڵا):**`];
  needReorder.slice(0, 6).forEach(p => {
    const targetQty = Math.max(10, Number(p.min_stock || 5) * 3);
    const orderQty = Math.max(1, targetQty - Number(p.quantity || 0));
    const cost = orderQty * Number(p.buy_price_iqd || 0);
    estCost += cost;
    lines.push(`• **${p.name}** — ماوە: ${p.quantity} | پێشنیار: **+${orderQty} دانە** (~${rezzFormatNum(cost)} IQD)`);
  });
  lines.push(`\n💵 کۆی تێچووی خەمڵێنراو: **${rezzFormatNum(estCost)} IQD**`);

  return {
    text: lines.join('\n'),
    actions: [{ label: '📊 هەناردەی لیستی کڕین بۆ Excel', run: 'exportReorderExcel' }]
  };
}

function exportReorderExcel() {
  const products = rezzReadLocal('products', typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS : []);
  const needReorder = products
    .filter(p => Number(p.quantity || 0) <= Number(p.min_stock || 5))
    .map(p => {
      const target = Math.max(10, Number(p.min_stock || 5) * 3);
      const orderQty = Math.max(1, target - Number(p.quantity || 0));
      return {
        name: p.name,
        part_number: p.part_number || '',
        current_qty: p.quantity,
        min_stock: p.min_stock || 5,
        suggested_order: orderQty,
        buy_price_iqd: p.buy_price_iqd || 0,
        est_cost: orderQty * Number(p.buy_price_iqd || 0)
      };
    });

  if (typeof exportToExcel === 'function') {
    exportToExcel(needReorder, `autopart_reorder_${new Date().toISOString().slice(0, 10)}.xlsx`, [
      { key: 'name', label: 'بەرهەم' },
      { key: 'part_number', label: 'ژمارەی پارچە' },
      { key: 'current_qty', label: 'ماوە' },
      { key: 'min_stock', label: 'کەمترین ستۆک' },
      { key: 'suggested_order', label: 'بڕی پێشنیارکراو' },
      { key: 'buy_price_iqd', label: 'نرخی کڕین (IQD)' },
      { key: 'est_cost', label: 'تێچووی گشتی (IQD)' }
    ], 'پێشنیاری کڕین');
  }
}

function rezzTryMathOrCurrency(rawQuery, rate) {
  const q = rezzToLatinDigits(rawQuery).trim();
  const usdMatch = q.match(/^(\d+(?:\.\d+)?)\s*(?:\$|usd|دۆلار|دولار)$/i) || q.match(/(?:convert|گۆڕینی)\s+(\d+(?:\.\d+)?)\s*(?:\$|usd|دۆلار|دولار)/i);
  if (usdMatch) {
    const usd = Number(usdMatch[1]);
    return {
      text: `💱 **گۆڕینی دراو (1$ = ${rezzFormatNum(rate)} IQD)**\n• **$${rezzFormatNum(usd)}** = **${rezzFormatNum(Math.round(usd * rate))} IQD**`
    };
  }

  const iqdMatch = q.match(/^(\d+(?:\.\d+)?)\s*(?:iqd|دینار)$/i) || q.match(/(?:convert|گۆڕینی)\s+(\d+(?:\.\d+)?)\s*(?:iqd|دینار)/i);
  if (iqdMatch) {
    const iqd = Number(iqdMatch[1]);
    return {
      text: `💱 **گۆڕینی دراو (1$ = ${rezzFormatNum(rate)} IQD)**\n• **${rezzFormatNum(iqd)} IQD** = **$${(iqd / rate).toFixed(2)}**`
    };
  }

  if (/^[\d\s+\-*/().]+$/.test(q) && /[+\-*/]/.test(q)) {
    try {
      const val = Function(`"use strict"; return (${q})`)();
      if (typeof val === 'number' && Number.isFinite(val)) {
        return { text: `🧮 ئەنجام: **${rezzFormatNum(val)}**` };
      }
    } catch (e) {
      // Ignore
    }
  }
  return null;
}

// ── Main Offline NLU Router ──

async function rezzGenerateReply(rawQuery) {
  const query = String(rawQuery || '').trim();
  if (!query) return { text: 'تکایە پرسیارێک یان فەرمانێک بنووسە!' };

  const norm = rezzNormalize(query);
  const ctx = await rezzCollectSystemContext();

  // 0. Pending confirmation ("yes" / "بەڵێ")
  if (rezzMemory.pendingConfirm && rezzIncludesAny(norm, ['yes', 'confirm', 'ok', 'بەڵێ', 'بیکە', 'باشە'])) {
    const fn = rezzMemory.pendingConfirm;
    rezzMemory.pendingConfirm = null;
    return await fn();
  }

  // 1. Greetings & Capabilities Help
  if (rezzIncludesAny(norm, ['سلاو', 'سڵاو', 'hello', 'hi', 'hey', 'rezz', 'ڕێز', 'help', 'یارمەتی', 'چۆن کاردەکەیت'])) {
    return {
      text: `سڵاو! من **Rezz (ڕێز)**ـم 🤖 — زیرەکی دەستکردی ئۆفلاینی پێشکەوتوو.\n\nدەتوانیت فەرمانم پێ بدەیت و **بە شێوەی خۆکار** کارەکانت بۆ دەکەم:\n` +
        `• **زیادکردنی کاڵا:** \`add product Oil Filter price 15000 qty 20\`\n` +
        `• **نوێکردنەوەی ستۆک:** \`add 10 to NGK\` یان \`set NGK qty 50\`\n` +
        `• **گۆڕینی نرخ:** \`change price NGK to 9000\` یان \`increase all prices 10%\`\n` +
        `• **فرۆشتنی خێرا:** \`sell 2 NGK\` یان \`add 2 NGK to cart\`\n` +
        `• **تۆمارکردنی مەسروف:** \`add expense electricity 50000\`\n` +
        `• **نرخی دۆلار:** \`set rate 1520\`\n` +
        `• **پێشنیاری کڕین & Excel:** \`reorder\` یان \`export excel\``,
      actions: [
        { label: '📊 ڕاپۆرتی گشتی', query: 'ڕاپۆرتی گشتی' },
        { label: '📦 پێشنیاری کڕین', query: 'reorder' }
      ]
    };
  }

  // 2. Math & Currency
  const mathReply = rezzTryMathOrCurrency(query, ctx.rate);
  if (mathReply) return mathReply;

  // 3. Automated Write / Mutation Intents
  if (/^(?:add\s+product|new\s+product|create\s+product|زیادکردنی\s+کاڵا|زیادکردنی\s+بەرهەم|کاڵای\s+نوێ|اضافة\s+منتج)/i.test(norm)) {
    return await rezzHandleAddProduct(query, ctx);
  }

  if (/^(?:add\s+expense|expense|مەسروفات|مەسروف|خەرجی|سەرفکردنی|سەرف)/i.test(norm) && rezzExtractNumbers(query).length > 0) {
    return await rezzHandleAddExpense(query);
  }

  if (/^(?:add\s+customer|new\s+customer|زیادکردنی\s+کڕیار|کڕیاری\s+نوێ)/i.test(norm)) {
    return await rezzHandleAddCustomer(query);
  }

  if (rezzIncludesAny(norm, ['set rate', 'change rate', 'نرخی دۆلار', 'دۆلار بکە']) && rezzExtractNumbers(query).length > 0) {
    return rezzHandleSetRate(query);
  }

  if (/^(?:sell|فرۆشتنی|بفرۆشە)/i.test(norm) || (rezzIncludesAny(norm, ['cart', 'سەبەتە']) && rezzIncludesAny(norm, ['add', 'زیاد']))) {
    return await rezzHandleQuickSell(query, ctx);
  }

  if (rezzIncludesAny(norm, ['price', 'نرخ', 'نرخی', 'داشکاندن']) && rezzIncludesAny(norm, ['change', 'set', 'update', 'increase', 'decrease', 'بکە', 'گۆڕین', 'زیاد', 'کەم']) && rezzExtractNumbers(query).length > 0) {
    const priceRes = await rezzHandlePriceChange(query, ctx);
    if (priceRes) return priceRes;
  }

  if (rezzIncludesAny(norm, ['add', 'set', 'restock', 'remove', 'زیاد', 'کەم', 'ستۆکی', 'بکە']) && rezzExtractNumbers(query).length > 0 && !rezzIncludesAny(norm, ['excel', 'backup'])) {
    const stockRes = await rezzHandleStockChange(query, ctx);
    if (stockRes) return stockRes;
  }

  // 4. Smart Reorder & Purchasing
  if (rezzIncludesAny(norm, ['reorder', 'پێشنیاری کڕین', 'چی بکڕم', 'کڕین پێویست'])) {
    return rezzHandleSmartReorder(ctx);
  }

  // 5. Excel & Recovery & Navigation Actions
  if (rezzIncludesAny(norm, ['export excel', 'هەناردە بۆ excel', 'فایلی excel', 'excel'])) {
    return {
      text: '📊 هەناردەکردنی خۆکار بۆ Excel:',
      actions: [
        { label: '📊 هەناردەی هەموو سیستەم (.xlsx)', run: 'exportAllToExcel' },
        { label: '📦 هەناردەی بەرهەمەکان (.xlsx)', run: 'exportProductsToExcel' },
        { label: '💰 هەناردەی فرۆشتنەکان (.xlsx)', run: 'exportSalesToExcel' }
      ]
    };
  }

  if (rezzIncludesAny(norm, ['backup', 'recovery', 'باکئەپ', 'گەڕاندنەوە', 'خاڵی سەلامەتی'])) {
    if (rezzIncludesAny(norm, ['create', 'make', 'دروست', 'بکە'])) {
      if (typeof createManualRecoveryPoint === 'function') await createManualRecoveryPoint();
      return { text: '📸 خاڵێکی گەڕاندنەوە (Recovery Point) بە شێوەی خۆکار دروستکرا!' };
    }
    return {
      text: '♻️ دەتوانیت خاڵێکی گەڕاندنەوە دروست بکەیت یان پەڕەی باکئەپ بکەیتەوە:',
      actions: [
        { label: '📸 دروستکردنی خاڵی گەڕاندنەوە', run: 'createManualRecoveryPoint' },
        { label: '💾 کردنەوەی پەڕەی باکئەپ', page: 'backup' }
      ]
    };
  }

  if (rezzIncludesAny(norm, ['open pos', 'بڕۆ بۆ فرۆشتن', 'کاشێر'])) {
    if (typeof handlePosModule === 'function') handlePosModule('pos-sell');
    return { text: '🛒 پەڕەی کاڵا فرۆشتن (POS) کرایەوە!' };
  }

  // 6. Low Stock / Out of Stock
  if (rezzIncludesAny(norm, ['کەمبوو', 'نەماوە', 'ستۆک', 'low stock', 'out of stock', 'alert', 'ئاگاداری'])) {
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
    if (!lines.length) return { text: '🎉 هەموو کاڵاکان ستۆکی تەواویان هەیە!' };

    return {
      text: lines.join('\n'),
      actions: [
        { label: '📦 پێشنیاری کڕین', query: 'reorder' },
        { label: '📦 پەڕەی بەرهەمەکان', page: 'products' }
      ]
    };
  }

  // 7. Sales & Profit Analytics
  if (rezzIncludesAny(norm, ['فرۆشتن', 'فروشتن', 'قازانج', 'sales', 'revenue', 'profit', 'ئەمڕۆ', 'today', 'top'])) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todaySales = ctx.sales.filter(s => String(s.sale_date || '').startsWith(todayStr));
    const totalRev = ctx.sales.reduce((sum, s) => sum + Number(s.total_price || 0), 0);
    const todayRev = todaySales.reduce((sum, s) => sum + Number(s.total_price || 0), 0);
    const totalPaid = ctx.sales.reduce((sum, s) => sum + Number(s.paid_amount || 0), 0);
    const totalDue = Math.max(0, totalRev - totalPaid);

    // Estimate gross profit using product buy_price_iqd
    let estProfit = 0;
    const itemCountMap = {};
    ctx.sales.forEach(s => {
      const name = s.product_name || s.stock_name || 'کاڵا';
      itemCountMap[name] = (itemCountMap[name] || 0) + Number(s.quantity || 1);
      const prod = ctx.products.find(p => String(p.id) === String(s.product_id) || p.name === name);
      if (prod) {
        const buyCost = Number(prod.buy_price_iqd || 0) * Number(s.quantity || 1);
        estProfit += Math.max(0, Number(s.total_price || 0) - buyCost);
      }
    });

    const topItem = Object.entries(itemCountMap).sort((a, b) => b[1] - a[1])[0];

    return {
      text: `💰 **شیکردنەوەی فرۆشتن و قازانج**\n` +
        `• فرۆشتنی ئەمڕۆ: **${todaySales.length}** وەسڵ (**${rezzFormatNum(todayRev)} IQD**)\n` +
        `• کۆی گشتی فرۆشتن: **${ctx.sales.length}** وەسڵ (**${rezzFormatNum(totalRev)} IQD**)\n` +
        `• قازانجی خەمڵێنراو: **${rezzFormatNum(estProfit)} IQD**\n` +
        `• پارەی وەرگیراو: **${rezzFormatNum(totalPaid)} IQD** | ماوە: **${rezzFormatNum(totalDue)} IQD**` +
        (topItem ? `\n• پڕفرۆشترین کاڵا: **${topItem[0]}** (${topItem[1]} دانە)` : ''),
      actions: [
        { label: '💰 پەڕەی فرۆشتنەکان', page: 'sales' },
        { label: '📊 هەناردەی فرۆشتن (.xlsx)', run: 'exportSalesToExcel' }
      ]
    };
  }

  // 8. Debts & Customers
  if (rezzIncludesAny(norm, ['قەرز', 'قەرزار', 'کڕیار', 'debt', 'customer', 'credit'])) {
    const debtorsWithDebt = ctx.debtors.filter(d => Number(d.balance || d.debt || d.amount || 0) > 0);
    const salesDebt = ctx.sales.reduce((sum, s) => sum + Math.max(0, Number(s.total_price || 0) - Number(s.paid_amount || 0)), 0);
    const lines = [
      `👥 **ڕاپۆرتی قەرز و کڕیارەکان**`,
      `• قەرزی وەسڵەکان: **${rezzFormatNum(salesDebt)} IQD**`,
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

  // 9. Expenses
  if (rezzIncludesAny(norm, ['مەسروف', 'خەرجی', 'سەرف', 'expense'])) {
    const totalExp = ctx.expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    return {
      text: `💸 **ڕاپۆرتی مەسروفات**\n• ژمارەی تۆمارەکان: **${ctx.expenses.length}**\n• کۆی گشتی: **${rezzFormatNum(totalExp)} IQD**`,
      actions: [{ label: '💸 کردنەوەی مەسروفات', page: 'expenses' }]
    };
  }

  // 10. Executive System Summary
  if (rezzIncludesAny(norm, ['ڕاپۆرت', 'گشتی', 'summary', 'report', 'status', 'ئامار', 'چەند'])) {
    const totalQty = ctx.products.reduce((s, p) => s + Number(p.quantity || 0), 0);
    const invValue = ctx.products.reduce((s, p) => s + (Number(p.quantity || 0) * Number(p.sell_price_iqd || 0)), 0);
    const alerts = ctx.products.filter(p => Number(p.quantity || 0) <= Number(p.min_stock || 5)).length;
    const totalSales = ctx.sales.reduce((s, x) => s + Number(x.total_price || 0), 0);
    const totalExp = ctx.expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

    return {
      text: `📊 **ڕاپۆرتی گشتی سیستەم (Rezz AI)**\n` +
        `• بەرهەمەکان: **${ctx.products.length}** جۆر (**${rezzFormatNum(totalQty)}** دانە)\n` +
        `• بەهای مەخزەن: **${rezzFormatNum(invValue)} IQD**\n` +
        `• ئاگاداری ستۆک: **${alerts}** کاڵا\n` +
        `• کۆی فرۆشتن: **${ctx.sales.length}** (**${rezzFormatNum(totalSales)} IQD**)\n` +
        `• مەسروفات: **${rezzFormatNum(totalExp)} IQD**\n` +
        `• نرخی دۆلار: **1$ = ${rezzFormatNum(ctx.rate)} IQD**`,
      actions: [
        { label: '📊 هەناردەی گشتی (.xlsx)', run: 'exportAllToExcel' },
        { label: '📦 پێشنیاری کڕین', query: 'reorder' }
      ]
    };
  }

  // 11. Fuzzy Product Search
  const matches = rezzSearchProducts(query, ctx.products);
  if (matches.length > 0) {
    rezzMemory.lastProductId = matches[0].p.id;
    rezzMemory.lastProductName = matches[0].p.name;

    const lines = [`🔍 **${matches.length} کاڵا دۆزرانەوە:**`];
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
      actions: [
        { label: `🛒 فرۆشتنی ${matches[0].p.name}`, query: `sell 1 ${matches[0].p.name}` },
        { label: '📦 کردنەوەی بەرهەمەکان', page: 'products' }
      ]
    };
  }

  // 12. Smart Fallback
  return {
    text: `تێنەگەیشتم لە **"${query}"**.\nبنووسە \`help\` بۆ بینینی هەموو فەرمانە خۆکارەکان، یان یەکێک لەمانە هەڵبژێرە:`,
    actions: [
      { label: '❓ فەرمانەکان (Help)', query: 'help' },
      { label: '📊 ڕاپۆرتی گشتی', query: 'ڕاپۆرتی گشتی' },
      { label: '📦 پێشنیاری کڕین', query: 'reorder' }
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
    text: 'سڵاو! من **Rezz (ڕێز)**ـم 🤖 — زیرەکی دەستکردی ئۆفلاین.\nتەنها پێم بڵێ چی بکەم و خۆم بە شێوەی خۆکار جێبەجێی دەکەم!\n(بۆ نموونە: `add 10 to NGK` یان `sell 2 NGK` یان `add expense rent 50000`)'
  }];
}

function saveRezzHistory() {
  try {
    localStorage.setItem(REZZ_HISTORY_KEY, JSON.stringify(rezzMessages.slice(-30)));
  } catch (e) {
    // Ignore
  }
}

function formatRezzMarkdown(text) {
  return rezzEscape(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code style="background:#e2e8f0;padding:1px 5px;border-radius:4px;font-size:12px;direction:ltr;display:inline-block">$1</code>')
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
  rezzMemory.lastProductId = null;
  rezzMemory.lastProductName = null;
  rezzMemory.pendingConfirm = null;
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

async function handleRezzAction(msgIdx, actionIdx) {
  const msg = rezzMessages[msgIdx];
  const action = msg?.actions?.[actionIdx];
  if (!action) return;

  if (action.confirmPending && rezzMemory.pendingConfirm) {
    const fn = rezzMemory.pendingConfirm;
    rezzMemory.pendingConfirm = null;
    const res = await fn();
    rezzMessages.push({ role: 'bot', text: res.text, actions: res.actions || [] });
    saveRezzHistory();
    renderRezzMessages();
  } else if (action.query) {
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
