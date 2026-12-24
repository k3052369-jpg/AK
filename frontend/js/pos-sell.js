// =============================================
// SAFE POS - کاڵا فرۆشتن (Full POS Sell Screen)
// =============================================

const posSellState = {
  products: [],
  categories: [],
  customers: [],
  cart: [],
  selectedCategoryId: 'all',
  searchTerm: '',
  priceTier: 'retail', // 'wholesale' | 'retail' | 'special'
  currency: 'IQD',     // 'CENT' | 'IQD' | 'USD'
  paymentType: 'cash', // 'cash' | 'credit'
  uiLang: 'KU',
  receiptLang: 'KU',
  discount: 0,
  invoiceNo: 1,
  note: '',
  rightTab: 'catalog',
  heldInvoices: []
};

function getPosSellRate() {
  const saved = Number(localStorage.getItem('autopart_rate'));
  return saved > 0 ? saved : 1500;
}

function getPosSellNextInvoiceNo() {
  const stored = Number(localStorage.getItem('autopart_pos_invoice_seq') || '20');
  return stored;
}

function bumpPosSellInvoiceNo() {
  const next = getPosSellNextInvoiceNo() + 1;
  localStorage.setItem('autopart_pos_invoice_seq', String(next));
  return next;
}

async function initPosSellPage() {
  posSellState.invoiceNo = getPosSellNextInvoiceNo();
  const invInput = document.getElementById('posSellInvoiceNo');
  if (invInput) invInput.value = posSellState.invoiceNo;

  try {
    posSellState.heldInvoices = JSON.parse(localStorage.getItem('autopart_pos_held_invoices') || '[]');
  } catch (e) {
    posSellState.heldInvoices = [];
  }

  await Promise.all([
    loadPosSellCategories(),
    loadPosSellProducts(),
    loadPosSellCustomers()
  ]);

  renderPosSellCategories();
  renderPosSellCatalog();
  renderPosSellCart();
  setTimeout(() => {
    const searchEl = document.getElementById('posSellSearchInput');
    if (searchEl) searchEl.focus();
  }, 60);
}

async function loadPosSellCategories() {
  try {
    let res = typeof apiCall === 'function' ? await apiCall('/categories') : null;
    if ((!res || !res.success || !Array.isArray(res.data)) && typeof handleMockApi === 'function') {
      res = handleMockApi('/categories', 'GET');
    }
    posSellState.categories = (res && res.data) ? res.data : [];
  } catch (err) {
    posSellState.categories = typeof INITIAL_CATEGORIES !== 'undefined' ? INITIAL_CATEGORIES : [];
  }
}

async function loadPosSellProducts() {
  try {
    let res = typeof apiCall === 'function' ? await apiCall('/products?limit=500') : null;
    if ((!res || !res.success || !Array.isArray(res.data) || res.data.length === 0) && typeof handleMockApi === 'function') {
      res = handleMockApi('/products?limit=500', 'GET');
    }
    posSellState.products = (res && res.data) ? res.data : [];
  } catch (err) {
    posSellState.products = typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS : [];
  }
}

async function loadPosSellCustomers() {
  try {
    const res = await fetch('/api/pos/customers');
    const json = await res.json();
    if (res.ok && json.success && Array.isArray(json.data)) {
      posSellState.customers = json.data;
    }
  } catch (err) {
    posSellState.customers = [];
  }
  const select = document.getElementById('posSellCustomerSelect');
  if (select) {
    select.innerHTML = '<option value="">کڕیاری گشتی (نەقد)</option>' +
      posSellState.customers.map(c =>
        `<option value="${c.id}" data-phone="${posSellEscape(c.phone || '')}" data-name="${posSellEscape(c.name)}">${posSellEscape(c.name)}</option>`
      ).join('');
  }
}

function posSellEscape(val) {
  return String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function onPosSellCustomerChange() {
  const select = document.getElementById('posSellCustomerSelect');
  const opt = select?.selectedOptions?.[0];
  const phoneInput = document.getElementById('posSellCustomerPhone');
  if (phoneInput && opt) {
    phoneInput.value = opt.dataset.phone || '';
  }
}

function selectPosSellCategory(categoryId) {
  posSellState.selectedCategoryId = categoryId;
  renderPosSellCategories();
  renderPosSellCatalog();
}

function renderPosSellCategories() {
  const container = document.getElementById('posSellCategoriesCol');
  if (!container) return;

  const buttons = [
    `<button type="button" class="pos-sell-cat-btn ${posSellState.selectedCategoryId === 'all' ? 'active' : ''}" onclick="selectPosSellCategory('all')">هەموو کاڵاکان</button>`,
    ...posSellState.categories.map(cat => `
      <button type="button" class="pos-sell-cat-btn ${String(posSellState.selectedCategoryId) === String(cat.id) ? 'active' : ''}" onclick="selectPosSellCategory('${cat.id}')">
        ${posSellEscape(cat.name)}
      </button>
    `)
  ];
  container.innerHTML = buttons.join('');
}

function getPosSellProductPrice(product) {
  const baseIQD = Number(product.sell_price_iqd || 0);
  const baseUSD = Number(product.sell_price_usd || 0);
  const rate = getPosSellRate();
  const explicitTierPrice = posSellState.priceTier === 'wholesale'
    ? {
        iqd: Number(product.sell_price_wholesale_iqd || 0),
        usd: Number(product.sell_price_wholesale_usd || 0)
      }
    : posSellState.priceTier === 'special'
      ? {
          iqd: Number(product.sell_price_special_iqd || 0),
          usd: Number(product.sell_price_special_usd || 0)
        }
      : null;

  if (explicitTierPrice && (explicitTierPrice.iqd > 0 || explicitTierPrice.usd > 0)) {
    if (posSellState.currency === 'USD') {
      return explicitTierPrice.usd > 0
        ? Number(explicitTierPrice.usd.toFixed(2))
        : Number((explicitTierPrice.iqd / rate).toFixed(2));
    }
    return explicitTierPrice.iqd > 0
      ? explicitTierPrice.iqd
      : Math.round(explicitTierPrice.usd * rate);
  }

  let discount = 1;
  if (posSellState.priceTier === 'wholesale') discount = 0.9;
  else if (posSellState.priceTier === 'special') discount = 0.95;

  const priceIQD = Math.round((baseIQD > 0 ? baseIQD : baseUSD * rate) * discount);
  if (posSellState.currency === 'USD') {
    return baseUSD > 0
      ? Number((baseUSD * discount).toFixed(2))
      : Number((priceIQD / rate).toFixed(2));
  }
  return priceIQD;
}

function onPosSellSearchInput(value) {
  posSellState.searchTerm = value || '';
  renderPosSellCatalog();
}

function onPosSellSearchKeydown(event) {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  const term = (posSellState.searchTerm || '').trim();
  if (!term) return;

  const exact = typeof findProductByScanCode === 'function'
    ? findProductByScanCode(posSellState.products, term)
    : posSellState.products.find(p =>
        String(p.barcode || '').toLowerCase() === term.toLowerCase() ||
        String(p.part_number || '').toLowerCase() === term.toLowerCase() ||
        String(p.id) === term
      );
  if (exact) {
    addProductToPosSellCart(exact.id);
    clearPosSellSearch();
  }
}

function startPosSellScanner() {
  if (typeof startBarcodeScanner !== 'function') return;
  startBarcodeScanner((code) => {
    const found = typeof findProductByScanCode === 'function'
      ? findProductByScanCode(posSellState.products, code)
      : posSellState.products.find(p =>
          String(p.barcode || '').toLowerCase() === code.toLowerCase() ||
          String(p.part_number || '').toLowerCase() === code.toLowerCase()
        );
    if (found) {
      addProductToPosSellCart(found.id);
      showToast(`✅ ${found.name} زیادکرا بۆ وەسڵ`, 'success');
    } else {
      const input = document.getElementById('posSellSearchInput');
      if (input) input.value = code;
      onPosSellSearchInput(code);
      showToast(`کاڵا نەدۆزرایەوە بۆ کۆدی: ${code}`, 'error');
    }
  });
}

function clearPosSellSearch() {
  posSellState.searchTerm = '';
  const input = document.getElementById('posSellSearchInput');
  if (input) input.value = '';
  renderPosSellCatalog();
}

function setPosSellPriceTier(tier) {
  posSellState.priceTier = tier;
  renderPosSellCatalog();
}

function setPosSellCurrency(curr) {
  posSellState.currency = curr;
  renderPosSellCatalog();
  renderPosSellCart();
}

function setPosSellRightTab(tabName) {
  posSellState.rightTab = tabName;
  document.querySelectorAll('.pos-sell-right-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  const catalogEl = document.getElementById('posSellCatalogPane');
  const noteEl = document.getElementById('posSellNotePane');
  const discountEl = document.getElementById('posSellDiscountPane');
  if (catalogEl) catalogEl.style.display = tabName === 'catalog' || tabName === 'special' ? 'grid' : 'none';
  if (noteEl) noteEl.style.display = tabName === 'note' ? 'block' : 'none';
  if (discountEl) discountEl.style.display = tabName === 'discount' ? 'block' : 'none';
  if (tabName === 'special' || tabName === 'catalog') {
    renderPosSellCatalog();
  }
}

function onPosSellCarFilterChange() {
  renderPosSellCatalog();
}

function clearPosSellCarFilter() {
  if (document.getElementById('posSellCarMake')) document.getElementById('posSellCarMake').value = '';
  if (document.getElementById('posSellCarModel')) document.getElementById('posSellCarModel').value = '';
  if (document.getElementById('posSellCarYear')) document.getElementById('posSellCarYear').value = '';
  renderPosSellCatalog();
}

function renderPosSellCatalog() {
  const tbody = document.getElementById('posSellCatalogBody');
  if (!tbody) return;

  const allowZeroStock = Boolean(document.getElementById('posSellAllowOutOfStock')?.checked);
  const term = (posSellState.searchTerm || '').toLowerCase().trim();
  const carMake = document.getElementById('posSellCarMake')?.value?.trim() || '';
  const carModel = document.getElementById('posSellCarModel')?.value?.trim() || '';
  const carYear = document.getElementById('posSellCarYear')?.value?.trim() || '';

  const filtered = posSellState.products.filter(p => {
    if (!allowZeroStock && Number(p.quantity || 0) <= 0) return false;
    if (posSellState.selectedCategoryId !== 'all' && String(p.category_id) !== String(posSellState.selectedCategoryId)) {
      return false;
    }
    if (typeof matchesCarFitFilter === 'function' && !matchesCarFitFilter(p, carMake, carModel, carYear)) {
      return false;
    }
    if (!term) return true;
    const carTextMatch = Array.isArray(p.cars) && p.cars.some(c =>
      [c.make, c.model, c.year_from, c.year_to].some(v => String(v || '').toLowerCase().includes(term))
    );
    return carTextMatch || [p.name, p.part_number, p.alt_part_numbers, p.barcode, p.brand, p.model]
      .some(v => String(v || '').toLowerCase().includes(term));
  });

  if (filtered.length === 0) {
    // Check if there is an out-of-stock match and suggest in-stock alternatives automatically!
    let altHtml = '';
    if (term && typeof findAlternativeProducts === 'function') {
      const outMatches = posSellState.products.filter(p =>
        Number(p.quantity || 0) <= 0 &&
        [p.name, p.part_number, p.alt_part_numbers, p.barcode, p.brand, p.model]
          .some(v => String(v || '').toLowerCase().includes(term))
      );
      if (outMatches.length) {
        const seen = new Set();
        const alts = [];
        outMatches.forEach(om => {
          findAlternativeProducts(om, posSellState.products).forEach(m => {
            if (!seen.has(String(m.product.id))) {
              seen.add(String(m.product.id));
              alts.push(m);
            }
          });
        });
        if (alts.length) {
          const currSuffix = posSellState.currency === 'USD' ? '$' : 'IQD';
          altHtml = `
            <tr><td colspan="3" style="background:rgba(59,130,246,0.12);color:var(--primary);font-weight:800;font-size:12px;padding:8px 10px;">
              🔄 "${posSellEscape(outMatches[0].name)}" نەماوە — جێگرەوەی بەردەست (${alts.length}):
            </td></tr>
            ${alts.slice(0, 5).map(({ product: p, reason }) => {
              const price = getPosSellProductPrice(p);
              const thumb = p.photo || p.image_url || '';
              return `
                <tr class="pos-sell-catalog-row" onclick="addProductToPosSellCart('${p.id}')">
                  <td>
                    <strong>${posSellEscape(p.name)}</strong>
                    <small class="pos-sell-sub" style="color:var(--primary)">✨ ${posSellEscape(reason)}</small>
                  </td>
                  <td style="text-align:center;">
                    ${thumb ? `<img src="${posSellEscape(thumb)}" alt="" class="pos-sell-thumb">` : `<span class="pos-sell-thumb-placeholder">🔄</span>`}
                  </td>
                  <td style="text-align:center;">
                    <strong>${Number(price).toLocaleString()} ${currSuffix}</strong>
                    <small class="pos-sell-sub">مەخزەن: ${Number(p.quantity || 0)}</small>
                  </td>
                </tr>
              `;
            }).join('')}
          `;
        }
      }
    }
    tbody.innerHTML = altHtml || `<tr><td colspan="3" style="text-align:center;padding:24px;color:#64748b;">هیچ کاڵایەک نەدۆزرایەوە</td></tr>`;
    return;
  }

  const currSuffix = posSellState.currency === 'USD' ? '$' : 'IQD';
  tbody.innerHTML = filtered.map(p => {
    const price = getPosSellProductPrice(p);
    const thumb = p.photo || p.image_url || '';
    const carsText = Array.isArray(p.cars) && p.cars.length && typeof formatCarFitLabel === 'function'
      ? p.cars.slice(0, 2).map(c => formatCarFitLabel(c)).join(' • ')
      : '';
    return `
      <tr class="pos-sell-catalog-row" onclick="addProductToPosSellCart('${p.id}')">
        <td>
          <strong>${posSellEscape(p.name)}</strong>
          ${p.part_number ? `<small class="pos-sell-sub">${posSellEscape(p.part_number)}</small>` : ''}
          ${carsText ? `<small class="pos-sell-sub pos-sell-car-badge"><i data-lucide="car"></i> ${posSellEscape(carsText)}${p.cars.length > 2 ? ` +${p.cars.length - 2}` : ''}</small>` : ''}
        </td>
        <td style="text-align:center;">
          ${thumb
            ? `<img src="${posSellEscape(thumb)}" alt="" class="pos-sell-thumb" onclick="event.stopPropagation();openPhotoZoom('${posSellEscape(thumb)}', '${posSellEscape(p.name).replace(/'/g, "\\'")}')" title="کلیک بکە بۆ گەورەکردن" style="cursor:zoom-in">`
            : `<span class="pos-sell-thumb-placeholder"><i data-lucide="package"></i></span>`}
        </td>
        <td style="text-align:center;">
          <strong class="tabular-nums">${Number(price).toLocaleString()} ${currSuffix}</strong>
          <small class="pos-sell-sub tabular-nums">مەخزەن: ${Number(p.quantity || 0)}</small>
        </td>
      </tr>
    `;
  }).join('');
}

function addProductToPosSellCart(productId) {
  const product = posSellState.products.find(p => String(p.id) === String(productId));
  if (!product) return;

  const allowZero = Boolean(document.getElementById('posSellAllowOutOfStock')?.checked);
  const existing = posSellState.cart.find(item => !item.isExternal && String(item.product_id) === String(product.id));
  const nextQty = (existing ? existing.quantity : 0) + 1;

  if (!allowZero && nextQty > Number(product.quantity || 0)) {
    if (Number(product.quantity || 0) <= 0 && typeof findAlternativeProducts === 'function' && typeof openAlternativePartsModal === 'function') {
      const alts = findAlternativeProducts(product, posSellState.products);
      if (alts.length) {
        openAlternativePartsModal(product.id, (altProd) => addProductToPosSellCart(altProd.id));
        return;
      }
    }
    showToast(`تەنها ${Number(product.quantity || 0)} دانە لە مەخزەن هەیە`, 'error');
    return;
  }

  if (existing) {
    existing.quantity = nextQty;
  } else {
    posSellState.cart.push({
      uid: 'p_' + product.id,
      product_id: product.id,
      name: product.name,
      part_number: product.part_number || '',
      unit_price: getPosSellProductPrice(product),
      quantity: 1,
      max_qty: Number(product.quantity || 0),
      unit: 'دانە',
      isExternal: false
    });
  }
  renderPosSellCart();
}

function addExternalItemToPosSell() {
  const name = prompt('ناوی کاڵای دەرەکی بنووسە:');
  if (!name || !name.trim()) return;
  const priceStr = prompt('نرخی یەکە بنووسە (IQD):', '0');
  const price = Number(priceStr);
  if (!Number.isFinite(price) || price < 0) return;

  posSellState.cart.push({
    uid: 'ext_' + Date.now(),
    product_id: null,
    name: name.trim(),
    part_number: 'دەرەکی',
    unit_price: price,
    quantity: 1,
    max_qty: 9999,
    unit: 'دانە',
    isExternal: true
  });
  renderPosSellCart();
}

function updatePosSellCartQty(uid, delta) {
  const item = posSellState.cart.find(i => i.uid === uid);
  if (!item) return;
  const allowZero = Boolean(document.getElementById('posSellAllowOutOfStock')?.checked);
  const next = item.quantity + delta;
  if (next <= 0) {
    removePosSellCartItem(uid);
    return;
  }
  if (!item.isExternal && !allowZero && next > item.max_qty) {
    showToast(`لە مەخزەن تەنها ${item.max_qty} دانە هەیە`, 'error');
    return;
  }
  item.quantity = next;
  renderPosSellCart();
}

function setPosSellCartQty(uid, value) {
  const item = posSellState.cart.find(i => i.uid === uid);
  if (!item) return;
  const qty = parseInt(value, 10);
  if (!Number.isInteger(qty) || qty <= 0) {
    renderPosSellCart();
    return;
  }
  const allowZero = Boolean(document.getElementById('posSellAllowOutOfStock')?.checked);
  if (!item.isExternal && !allowZero && qty > item.max_qty) {
    showToast(`لە مەخزەن تەنها ${item.max_qty} دانە هەیە`, 'error');
    renderPosSellCart();
    return;
  }
  item.quantity = qty;
  renderPosSellCart();
}

function setPosSellCartPrice(uid, value) {
  const item = posSellState.cart.find(i => i.uid === uid);
  if (!item) return;
  const price = Number(value);
  if (Number.isFinite(price) && price >= 0) {
    item.unit_price = price;
  }
  renderPosSellCart();
}

const posSellUndoStack = [];

function pushPosSellUndo() {
  posSellUndoStack.push({
    cart: JSON.parse(JSON.stringify(posSellState.cart || [])),
    discount: posSellState.discount || 0,
    note: posSellState.note || ''
  });
  if (posSellUndoStack.length > 20) posSellUndoStack.shift();
}

function undoPosSellCart() {
  if (!posSellUndoStack.length) return false;
  const prev = posSellUndoStack.pop();
  posSellState.cart = prev.cart || [];
  posSellState.discount = prev.discount || 0;
  posSellState.note = prev.note || '';
  const discInput = document.getElementById('posSellDiscountInput');
  if (discInput) discInput.value = String(posSellState.discount);
  const noteInput = document.getElementById('posSellNoteInput');
  if (noteInput) noteInput.value = posSellState.note;
  renderPosSellCart();
  if (typeof showToast === 'function') showToast('↩️ گەڕاندنەوەی سەبەتە (Ctrl+Z)', 'info');
  return true;
}

function removePosSellCartItem(uid) {
  pushPosSellUndo();
  posSellState.cart = posSellState.cart.filter(i => i.uid !== uid);
  renderPosSellCart();
}

function clearPosSellCart() {
  if (posSellState.cart && posSellState.cart.length) pushPosSellUndo();
  posSellState.cart = [];
  posSellState.discount = 0;
  posSellState.note = '';
  const discInput = document.getElementById('posSellDiscountInput');
  if (discInput) discInput.value = '0';
  const noteInput = document.getElementById('posSellNoteInput');
  if (noteInput) noteInput.value = '';
  renderPosSellCart();
}

function setPosSellDiscount(val) {
  const disc = Number(val);
  posSellState.discount = Number.isFinite(disc) && disc >= 0 ? disc : 0;
  updatePosSellTotalsDisplay();
}

function promptPosSellDiscount() {
  const val = prompt('بڕی داشکاندن بنووسە:', String(posSellState.discount || 0));
  if (val === null) return;
  setPosSellDiscount(val);
  const discInput = document.getElementById('posSellDiscountInput');
  if (discInput) discInput.value = String(posSellState.discount);
}

function getPosSellTotals() {
  const gross = posSellState.cart.reduce((sum, item) => sum + (Number(item.unit_price) * Number(item.quantity)), 0);
  const discount = Math.min(gross, Math.max(0, Number(posSellState.discount || 0)));
  const net = Math.max(0, gross - discount);
  return { gross, discount, net };
}

function updatePosSellTotalsDisplay() {
  const { discount, net } = getPosSellTotals();
  const totalEl = document.getElementById('posSellNetTotal');
  const discEl = document.getElementById('posSellDiscountDisplay');
  if (totalEl) totalEl.textContent = Number(net).toLocaleString();
  if (discEl) discEl.textContent = Number(discount).toLocaleString();
}

function renderPosSellCart() {
  const tbody = document.getElementById('posSellCartBody');
  if (!tbody) return;

  if (posSellState.cart.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:48px 12px;color:#94a3b8;">هیچ کاڵایەک لە وەسڵەکەدا نییە — لە لیستی کاڵاکان کلیک بکە</td></tr>`;
    updatePosSellTotalsDisplay();
    return;
  }

  tbody.innerHTML = posSellState.cart.map((item, idx) => {
    const lineTotal = Number(item.unit_price) * Number(item.quantity);
    return `
      <tr>
        <td class="tabular-nums">${idx + 1}</td>
        <td style="text-align:start;"><strong>${posSellEscape(item.name)}</strong></td>
        <td>
          <input type="number" class="pos-sell-inline-input tabular-nums" min="0" value="${item.unit_price}" onchange="setPosSellCartPrice('${item.uid}', this.value)">
        </td>
        <td><button type="button" class="pos-sell-qty-btn" onclick="updatePosSellCartQty('${item.uid}', -1)"><i data-lucide="minus"></i></button></td>
        <td>
          <input type="number" class="pos-sell-inline-input pos-sell-qty-input tabular-nums" min="1" value="${item.quantity}" onchange="setPosSellCartQty('${item.uid}', this.value)">
        </td>
        <td><button type="button" class="pos-sell-qty-btn" onclick="updatePosSellCartQty('${item.uid}', 1)"><i data-lucide="plus"></i></button></td>
        <td class="tabular-nums"><strong>${lineTotal.toLocaleString()}</strong></td>
        <td>${posSellEscape(item.unit)}</td>
        <td><button type="button" class="pos-sell-del-btn" onclick="removePosSellCartItem('${item.uid}')" title="سڕینەوە"><i data-lucide="x"></i></button></td>
      </tr>
    `;
  }).join('');

  updatePosSellTotalsDisplay();
}

async function completePosSell(mode) {
  if (posSellState.cart.length === 0) {
    showToast('تکایە سەرەتا کاڵا زیاد بکە', 'error');
    return;
  }

  const customerSelect = document.getElementById('posSellCustomerSelect');
  const customerId = customerSelect?.value || null;
  const customerName = customerSelect?.selectedOptions?.[0]?.dataset.name || 'کڕیاری گشتی';
  const paymentType = document.getElementById('posSellPaymentType')?.value || 'cash';
  const { gross, discount, net } = getPosSellTotals();
  const isCredit = paymentType === 'credit';

  if (isCredit && !customerId) {
    showToast('بۆ فرۆشتنی قەرز تکایە کڕیار هەڵبژێرە', 'error');
    return;
  }

  const receiptLang = document.querySelector('input[name="posSellReceiptLang"]:checked')?.value || posSellState.receiptLang || 'KU';

  // ── Build receipt snapshot BEFORE any async work ──
  const receiptSnapshot = {
    invoiceNo: posSellState.invoiceNo,
    customerName,
    items: [...posSellState.cart],
    gross,
    discount,
    net,
    paid: isCredit ? 0 : net,
    due: isCredit ? net : 0,
    currency: posSellState.currency,
    paymentType,
    rate: getPosSellRate(),
    lang: receiptLang,
    date: new Date().toLocaleString('ku-IQ')
  };

  // ── Print first so the dialog opens immediately ──
  if (mode === 'cashier' || mode === 'a4') {
    printPosSellReceipt(receiptSnapshot, mode);
  }

  // ── Then save each item to sales (API with localStorage fallback) ──
  try {
    const localSales = typeof getLocalSales === 'function' ? getLocalSales() : [];
    const todayStr = typeof getTodayDateString === 'function'
      ? getTodayDateString()
      : new Date().toISOString().slice(0, 10);
    const nowLocal = new Date();
    const localSaleDate = `${todayStr}T${String(nowLocal.getHours()).padStart(2, '0')}:${String(nowLocal.getMinutes()).padStart(2, '0')}:${String(nowLocal.getSeconds()).padStart(2, '0')}`;

    for (let i = 0; i < posSellState.cart.length; i++) {
      const item = posSellState.cart[i];
      const itemDiscount = i === 0 ? discount : 0;
      const itemGross = Number(item.unit_price) * Number(item.quantity);
      const itemNet = Math.max(0, itemGross - itemDiscount);
      const paidAmount = isCredit ? 0 : itemNet;

      let savedViaApi = false;
      if (item.product_id) {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 3000);
          const res = await fetch('/api/sales', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              product_id: item.product_id,
              stock_name: item.name,
              qr_code: item.part_number || '',
              quantity: item.quantity,
              unit_price: item.unit_price,
              discount: itemDiscount,
              paid_amount: paidAmount,
              customer_id: customerId,
              customer_name: customerName,
              notes: posSellState.note || `وەسڵ #${posSellState.invoiceNo}`
            })
          });
          clearTimeout(timeout);
          const json = await res.json().catch(() => ({}));
          if (res.ok && json.success) savedViaApi = true;
        } catch (e) {
          // Fallback below
        }
      }

      if (!savedViaApi) {
        localSales.unshift({
          id: Date.now() + i,
          product_id: item.product_id || 0,
          product_name: item.name,
          part_number: item.part_number || '',
          stock_name: item.name,
          qr_code: item.part_number || '',
          photo: null,
          quantity: item.quantity,
          unit_price: item.unit_price,
          discount: itemDiscount,
          total_price: itemNet,
          paid_amount: paidAmount,
          customer_id: customerId,
          customer_name: customerName,
          notes: posSellState.note || `وەسڵ #${posSellState.invoiceNo}`,
          sale_date: localSaleDate
        });
        if (item.product_id && typeof adjustLocalProductStock === 'function') {
          adjustLocalProductStock(item.product_id, -Number(item.quantity));
        }
      }
    }

    if (typeof saveLocalSales === 'function') {
      saveLocalSales(localSales);
    }
  } catch (err) {
    console.error('Sale save error:', err);
  }

  showToast(`✅ وەسڵ #${posSellState.invoiceNo} تۆمارکرا`, 'success');
  posSellState.invoiceNo = bumpPosSellInvoiceNo();
  const invInput = document.getElementById('posSellInvoiceNo');
  if (invInput) invInput.value = posSellState.invoiceNo;

  clearPosSellCart();
  await loadPosSellProducts();
  renderPosSellCatalog();
  if (typeof loadSales === 'function') await loadSales(1);
  if (typeof loadSalesSummary === 'function') await loadSalesSummary();
  if (typeof loadProducts === 'function') await loadProducts();
}

function printPosSellReceipt(data, mode) {
  if (mode !== 'a4' && typeof renderThermalReceipt80mm === 'function') {
    renderThermalReceipt80mm(data);
    return;
  }

  const receipt = document.getElementById('saleReceiptPrint');
  if (!receipt) return;

  const layoutClass = mode === 'a4' ? 'printing-sale-receipt-a4' : 'printing-sale-receipt';
  const curr = String(data.currency || 'IQD').toUpperCase();
  const rate = Number(data.rate) > 0 ? Number(data.rate) : getPosSellRate();
  const fmtDual = (val) => {
    if (typeof formatThermalDualCurrency === 'function') {
      const d = formatThermalDualCurrency(val, curr, rate);
      return `${d.iqdText} (${d.usdText})`;
    }
    return `${Number(val).toLocaleString()} ${curr}`;
  };

  if (mode === 'a4') {
    // ── A4 full-page invoice layout ──
    receipt.innerHTML = `
      <div class="a4-invoice">
        <div class="a4-invoice-header">
          <div class="a4-invoice-company">SAFE POS - Auto Part</div>
          <div class="a4-invoice-title">وەسڵی فرۆشتن</div>
        </div>
        <div class="a4-invoice-meta">
          <div><strong>ژمارەی وەسڵ:</strong> #${data.invoiceNo}</div>
          <div><strong>بەروار:</strong> ${posSellEscape(data.date)}</div>
          <div><strong>کڕیار:</strong> ${posSellEscape(data.customerName)}</div>
          <div><strong>نرخی دۆلار:</strong> $100 = ${(rate * 100).toLocaleString()} د.ع</div>
        </div>
        <table class="a4-invoice-table">
          <thead>
            <tr>
              <th>#</th>
              <th>ناوی کاڵا</th>
              <th>نرخی یەکە (${curr === 'USD' ? '$' : 'IQD'})</th>
              <th>دانە</th>
              <th>کۆی گشتی</th>
            </tr>
          </thead>
          <tbody>
            ${data.items.map((item, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td>${posSellEscape(item.name)}</td>
                <td>${curr === 'USD' ? '$' + Number(item.unit_price).toFixed(2) : Number(item.unit_price).toLocaleString() + ' IQD'}</td>
                <td>${item.quantity}</td>
                <td>${curr === 'USD' ? '$' + (item.quantity * item.unit_price).toFixed(2) : (item.quantity * item.unit_price).toLocaleString() + ' IQD'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="a4-invoice-totals">
          ${data.discount > 0 ? `<div class="a4-total-row"><span>داشکاندن:</span><strong>${fmtDual(data.discount)}</strong></div>` : ''}
          <div class="a4-total-row a4-total-net"><span>کۆی گشتی:</span><strong>${fmtDual(data.net)}</strong></div>
          <div class="a4-total-row"><span>پارەی وەرگیراو:</span><strong>${fmtDual(data.paid)}</strong></div>
          <div class="a4-total-row"><span>ماوە:</span><strong>${fmtDual(data.due)}</strong></div>
        </div>
        <div class="a4-invoice-footer">سوپاس بۆ سەردانتان</div>
      </div>
    `;
  }

  if (typeof printPosDocument === 'function') {
    printPosDocument(layoutClass);
  } else {
    document.body.classList.add(layoutClass);
    window.print();
    document.body.classList.remove(layoutClass);
  }
}

function startNewPosSellInvoice() {
  clearPosSellCart();
  posSellState.invoiceNo = getPosSellNextInvoiceNo();
  const invInput = document.getElementById('posSellInvoiceNo');
  if (invInput) invInput.value = posSellState.invoiceNo;
  showToast('وەسڵی نوێ ئامادەیە', 'info');
}

function holdCurrentPosSellInvoice() {
  if (posSellState.cart.length === 0) {
    if (posSellState.heldInvoices.length > 0) {
      const last = posSellState.heldInvoices.pop();
      localStorage.setItem('autopart_pos_held_invoices', JSON.stringify(posSellState.heldInvoices));
      posSellState.cart = last.cart || [];
      posSellState.discount = last.discount || 0;
      posSellState.note = last.note || '';
      renderPosSellCart();
      showToast('وەسڵی ڕاگیراو گەڕێندرایەوە', 'success');
    } else {
      showToast('هیچ وەسڵێکی ڕاگیراو نییە', 'info');
    }
    return;
  }
  posSellState.heldInvoices.push({
    cart: [...posSellState.cart],
    discount: posSellState.discount,
    note: posSellState.note
  });
  localStorage.setItem('autopart_pos_held_invoices', JSON.stringify(posSellState.heldInvoices));
  clearPosSellCart();
  showToast('وەسڵ ڕاگیرا (بۆ گەڕاندنەوە دووبارە کلیک بکە)', 'info');
}

function togglePosSellUiLang(lang) {
  posSellState.uiLang = lang;
  document.getElementById('posSellLangKu')?.classList.toggle('active', lang === 'KU');
  document.getElementById('posSellLangAr')?.classList.toggle('active', lang === 'AR');
  document.getElementById('posSellLangEn')?.classList.toggle('active', lang === 'EN');
  if (typeof setAppLanguage === 'function') {
    setAppLanguage(lang.toLowerCase());
  }
}
