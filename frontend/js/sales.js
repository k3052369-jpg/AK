// public/js/sales.js
// ─────────────────────────────────────────────────────────────
// Sales section – front‑end logic
// ─────────────────────────────────────────────────────────────

let salesCurrentPage = 1;
const salesPageLimit = 20;
let salesSearchTimer = null;
let salePhotoDataUrl = '';

function getLocalSales() {
  try {
    const raw = localStorage.getItem('autopart_sales');
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveLocalSales(list) {
  try {
    localStorage.setItem('autopart_sales', JSON.stringify(list));
  } catch (e) {
    console.warn('Could not save local sales:', e);
  }
}

function adjustLocalProductStock(productId, delta) {
  if (typeof getLocalData !== 'function' || typeof setLocalData !== 'function') return;
  const products = getLocalData('products', typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS : []);
  const idx = products.findIndex(p => String(p.id) === String(productId));
  if (idx !== -1) {
    products[idx].quantity = Math.max(0, Number(products[idx].quantity || 0) + delta);
    setLocalData('products', products);
  }
}

// ─────────────────────────────────────────────────────────────
// Called when the user switches to the Sales page
// ─────────────────────────────────────────────────────────────
async function initSalesPage() {
  await loadSalesSummary();
  await loadSales();
  await loadProductsForSaleModal();
}

// ─────────────────────────────────────────────────────────────
// Load summary cards (revenue totals)
// ─────────────────────────────────────────────────────────────
async function loadSalesSummary() {
  let d = null;
  try {
    const res  = await fetch('/api/sales/summary');
    const json = await res.json();
    if (res.ok && json.success) d = json.data;
  } catch (err) {
    console.warn('Falling back to local sales summary:', err);
  }
  if (!d) {
    const local = getLocalSales();
    const today = getTodayDateString();
    const monthPrefix = today.slice(0, 7);
    d = {
      today_revenue: local.filter(s => String(s.sale_date || '').slice(0, 10) === today).reduce((sum, s) => sum + Number(s.total_price || 0), 0),
      month_revenue: local.filter(s => String(s.sale_date || '').slice(0, 7) === monthPrefix).reduce((sum, s) => sum + Number(s.total_price || 0), 0),
      total_orders: local.length,
      total_items_sold: local.reduce((sum, s) => sum + Number(s.quantity || 0), 0)
    };
  }
  const summaryUpdates = {
    salesTodayRevenue: Number(d.today_revenue || 0).toLocaleString(),
    salesMonthRevenue: Number(d.month_revenue || 0).toLocaleString(),
    salesTotalOrders:  Number(d.total_orders || 0).toLocaleString(),
    salesTotalItems:   Number(d.total_items_sold || 0).toLocaleString()
  };
  Object.entries(summaryUpdates).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  });
}

// ─────────────────────────────────────────────────────────────
// Load the sales table
// ─────────────────────────────────────────────────────────────
function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function loadSales(page = 1) {
  salesCurrentPage = page;
  const search = (document.getElementById('salesSearch') || {}).value || '';
  const today  = getTodayDateString();

  const params = new URLSearchParams({
    search,
    from_date: today,
    to_date:   today,
    page,
    limit: salesPageLimit
  });

  let json = null;
  try {
    const res = await fetch(`/api/sales?${params}`);
    const parsed = await res.json();
    if (res.ok && parsed && parsed.success) json = parsed;
  } catch (err) {
    console.warn('Falling back to local sales list:', err);
  }

  if (!json) {
    const term = search.toLowerCase().trim();
    const filtered = getLocalSales().filter(s => {
      const saleDay = String(s.sale_date || '').slice(0, 10);
      if (saleDay !== today) return false;
      if (!term) return true;
      return [s.stock_name, s.product_name, s.qr_code, s.customer_name, s.part_number]
        .some(v => String(v || '').toLowerCase().includes(term));
    });
    const total = filtered.length;
    const offset = (page - 1) * salesPageLimit;
    json = {
      success: true,
      data: filtered.slice(offset, offset + salesPageLimit),
      pagination: { total, page, limit: salesPageLimit, totalPages: Math.ceil(total / salesPageLimit) }
    };
  }

  try {
    const tbody = document.getElementById('salesTableBody');
    if (!json.success || json.data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="13" style="text-align:center;padding:40px;color:var(--text-light)">هیچ فرۆشتنێک نەدۆزرایەوە</td></tr>`;
      document.getElementById('salesPagination').innerHTML = '';
      return;
    }

    tbody.innerHTML = json.data.map((s, i) => `
      <tr>
        <td>${(page - 1) * salesPageLimit + i + 1}</td>
        <td>
          ${s.photo
            ? `<img src="${escHtml(s.photo)}" alt="وێنە" style="width:40px;height:40px;object-fit:cover;border-radius:6px;border:1px solid var(--border)">`
            : '<span style="color:var(--text-light)">—</span>'}
        </td>
        <td>
          <strong>${escHtml(s.stock_name || s.product_name)}</strong>
          ${s.part_number ? `<br><small style="color:var(--text-light)">${escHtml(s.part_number)}</small>` : ''}
        </td>
        <td>${s.qr_code ? `<code>${escHtml(s.qr_code)}</code>` : '<span style="color:var(--text-light)">—</span>'}</td>
        <td>${s.quantity}</td>
        <td>${Number(s.unit_price).toLocaleString()} IQD</td>
        <td>${Number(s.discount || 0).toLocaleString()} IQD</td>
        <td><strong>${Number(s.total_price).toLocaleString()} IQD</strong></td>
        <td>${Number(s.paid_amount || 0).toLocaleString()} IQD</td>
        <td class="${Number(s.total_price) > Number(s.paid_amount || 0) ? 'pos-debt' : 'pos-credit'}">${Math.max(0, Number(s.total_price) - Number(s.paid_amount || 0)).toLocaleString()} IQD</td>
        <td>${s.customer_name ? escHtml(s.customer_name) : '<span style="color:var(--text-light)">—</span>'}</td>
        <td>${formatDate(s.sale_date)}</td>
        <td>
          <button class="btn btn-sm btn-outline" onclick="printSaleReceipt(${s.id})" title="چاپی وەسڵ">🖨️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteSale(${s.id})" title="سڕینەوە">🗑️</button>
        </td>
      </tr>
    `).join('');

    renderSalesPagination(json.pagination);
  } catch (err) {
    console.error('Error loading sales:', err);
  }
}

// ─────────────────────────────────────────────────────────────
// Pagination
// ─────────────────────────────────────────────────────────────
function renderSalesPagination(p) {
  const container = document.getElementById('salesPagination');
  if (!p || p.totalPages <= 1) { container.innerHTML = ''; return; }

  let html = '';
  for (let i = 1; i <= p.totalPages; i++) {
    html += `<button class="btn ${i === p.page ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="loadSales(${i})">${i}</button>`;
  }
  container.innerHTML = html;
}

// ─────────────────────────────────────────────────────────────
// Search debounce
// ─────────────────────────────────────────────────────────────
function salesSearchDebounce() {
  clearTimeout(salesSearchTimer);
  salesSearchTimer = setTimeout(() => loadSales(1), 400);
}

// ─────────────────────────────────────────────────────────────
// Load products into the "Add Sale" modal dropdown
// ─────────────────────────────────────────────────────────────
async function loadProductsForSaleModal() {
  try {
    let json = typeof apiCall === 'function'
      ? await apiCall('/products?limit=500')
      : await (await fetch('/api/products?limit=500')).json();
    if ((!json || !json.success || !Array.isArray(json.data) || json.data.length === 0) && typeof handleMockApi === 'function') {
      json = handleMockApi('/products?limit=500', 'GET');
    }
    const sel = document.getElementById('saleProductId');
    if (!sel || !json || !json.success || !Array.isArray(json.data)) return;
    sel.innerHTML = '<option value="">-- بەرهەمێک هەڵبژێرە --</option>' +
      json.data.map(p => `
        <option value="${p.id}" data-name="${escHtml(p.name)}" data-part-number="${escHtml(p.part_number || '')}" data-price="${p.sell_price_iqd}" data-qty="${p.quantity}" data-expiry="${escHtml(p.expiry_date || '')}" ${Number(p.quantity) <= 0 ? 'disabled' : ''}>
          ${escHtml(p.name)}${p.part_number ? ` (${p.part_number})` : ''} — مەخزەن: ${p.quantity}
        </option>
      `).join('');

    // Auto‑fill price and stock name when product is selected
    sel.onchange = function() {
      const opt = this.selectedOptions[0];
      const stockNameInput = document.getElementById('saleStockName');
      const qrInput = document.getElementById('saleQrCode');
      if (opt && opt.dataset.price) {
        document.getElementById('saleUnitPrice').value = opt.dataset.price;
        if (stockNameInput && opt.dataset.name) stockNameInput.value = opt.dataset.name;
        if (qrInput && !qrInput.value.trim() && opt.dataset.partNumber) qrInput.value = opt.dataset.partNumber;
        const quantityInput = document.getElementById('saleQuantity');
        quantityInput.max = opt.dataset.qty;
        quantityInput.value = 1;
        const stockHint = document.getElementById('saleStockHint');
        if (stockHint) {
          const expiryDate = opt.dataset.expiry ? opt.dataset.expiry.slice(0, 10) : '';
          stockHint.textContent = `لە مەخزەن: ${opt.dataset.qty} دانە${expiryDate ? ` — بەسەرچوون: ${expiryDate}` : ''}`;
        }
        updateSaleTotal();
      } else {
        const stockHint = document.getElementById('saleStockHint');
        if (stockHint) stockHint.textContent = '';
      }
    };
    const qrInput = document.getElementById('saleQrCode');
    if (qrInput) {
      qrInput.oninput = function() {
        const code = this.value.trim().toLowerCase();
        if (!code) return;
        const match = Array.from(sel.options).find(opt =>
          !opt.disabled && opt.value && (
            (opt.dataset.partNumber || '').toLowerCase() === code ||
            opt.value === code
          )
        );
        if (match && sel.value !== match.value) {
          sel.value = match.value;
          sel.onchange();
        }
      };
    }
    document.getElementById('saleQuantity').oninput = updateSaleTotal;
    document.getElementById('saleUnitPrice').oninput = updateSaleTotal;
    try {
      const customersResponse = await fetch('/api/pos/customers');
      const customersJson = await customersResponse.json();
      const customerSelect = document.getElementById('saleCustomerId');
      if (customerSelect && customersJson.success) {
        customerSelect.innerHTML = '<option value="">کڕیاری نوێ / بێ کڕیار</option>' +
          customersJson.data.map(customer => `
            <option value="${customer.id}" data-name="${escHtml(customer.name)}">
              ${escHtml(customer.name)}${customer.phone ? ` - ${escHtml(customer.phone)}` : ''}
            </option>
          `).join('');
      }
    } catch (customerErr) {
      console.warn('Could not load customers for sale modal:', customerErr);
    }
  } catch (err) {
    console.error('Error loading products for sale modal:', err);
  }
}

// ─────────────────────────────────────────────────────────────
// Open the "Add Sale" modal
// ─────────────────────────────────────────────────────────────
async function openAddSaleModal() {
  await loadProductsForSaleModal();
  document.getElementById('saleProductId').value    = '';
  const stockNameInput = document.getElementById('saleStockName');
  if (stockNameInput) stockNameInput.value = '';
  const qrInput = document.getElementById('saleQrCode');
  if (qrInput) qrInput.value = '';
  clearSalePhoto();
  document.getElementById('saleQuantity').value     = 1;
  document.getElementById('saleQuantity').removeAttribute('max');
  document.getElementById('saleUnitPrice').value    = '';
  const discountInput = document.getElementById('saleDiscount');
  if (discountInput) discountInput.value = '0';
  const customerSelect = document.getElementById('saleCustomerId');
  if (customerSelect) customerSelect.value = '';
  const paidInput = document.getElementById('salePaidAmount');
  if (paidInput) {
    paidInput.value = '0';
    paidInput.dataset.auto = 'true';
  }
  document.getElementById('saleCustomerName').value = '';
  document.getElementById('saleNotes').value        = '';
  const stockHint = document.getElementById('saleStockHint');
  if (stockHint) stockHint.textContent = '';
  updateSaleTotal();
  openModal('addSaleModal');
}

function handleSalePhotoChange(event) {
  const file = event.target?.files?.[0];
  if (!file) {
    clearSalePhoto();
    return;
  }
  const reader = new FileReader();
  reader.onload = function(e) {
    const rawDataUrl = e.target?.result || '';
    const img = new Image();
    img.onload = function() {
      const maxDim = 800;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      salePhotoDataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const preview = document.getElementById('salePhotoPreview');
      const wrap = document.getElementById('salePhotoPreviewWrap');
      if (preview) preview.src = salePhotoDataUrl;
      if (wrap) wrap.style.display = 'flex';
    };
    img.src = rawDataUrl;
  };
  reader.readAsDataURL(file);
}

function clearSalePhoto() {
  salePhotoDataUrl = '';
  const input = document.getElementById('salePhotoInput');
  if (input) input.value = '';
  const preview = document.getElementById('salePhotoPreview');
  if (preview) preview.src = '';
  const wrap = document.getElementById('salePhotoPreviewWrap');
  if (wrap) wrap.style.display = 'none';
}

function updateSaleTotal() {
  const quantity = Number(document.getElementById('saleQuantity')?.value || 0);
  const unitPrice = Number(document.getElementById('saleUnitPrice')?.value || 0);
  const discount = Math.max(0, Number(document.getElementById('saleDiscount')?.value || 0));
  const total = Math.max(0, (quantity * unitPrice) - discount);
  const totalElement = document.getElementById('saleTotalPreview');
  if (totalElement) totalElement.textContent = total.toLocaleString();
  const paidInput = document.getElementById('salePaidAmount');
  if (paidInput && paidInput.dataset.auto === 'true') paidInput.value = String(total);
  const paid = Number(paidInput?.value || 0);
  const dueElement = document.getElementById('saleDuePreview');
  if (dueElement) dueElement.textContent = Math.max(0, total - paid).toLocaleString();
}

// ─────────────────────────────────────────────────────────────
// Submit the new sale
// ─────────────────────────────────────────────────────────────
async function submitSale() {
  const productSelect = document.getElementById('saleProductId');
  const product_id    = productSelect.value;
  const stock_name    = (document.getElementById('saleStockName')?.value || '').trim();
  const qr_code       = (document.getElementById('saleQrCode')?.value || '').trim();
  const photo         = salePhotoDataUrl || null;
  const quantity      = Number(document.getElementById('saleQuantity').value);
  const unit_price    = Number(document.getElementById('saleUnitPrice').value);
  const discount      = Number(document.getElementById('saleDiscount')?.value || 0);
  const grossTotal    = quantity * unit_price;
  const netTotal      = Math.max(0, grossTotal - discount);
  const customerSelect = document.getElementById('saleCustomerId');
  const customer_id = customerSelect?.value || null;
  const selectedCustomerName = customerSelect?.selectedOptions[0]?.dataset.name || '';
  const customer_name = selectedCustomerName || document.getElementById('saleCustomerName').value;
  const paid_amount = Number(document.getElementById('salePaidAmount')?.value || 0);
  const notes         = document.getElementById('saleNotes').value;

  if (!product_id || !Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(unit_price) || unit_price <= 0) {
    showToast('تکایە بەرهەم، بڕ و نرخ پڕ بکەرەوە', 'error');
    return;
  }
  if (!Number.isFinite(discount) || discount < 0 || discount > grossTotal) {
    showToast('بڕی داشکاندن دروست نییە', 'error');
    return;
  }
  if (!Number.isFinite(paid_amount) || paid_amount < 0 || paid_amount > netTotal) {
    showToast('بڕی پارەدان دروست نییە', 'error');
    return;
  }
  if (paid_amount < netTotal && !customer_id) {
    showToast('بۆ فرۆشتنی قەرزدار کڕیار هەڵبژێرە', 'error');
    return;
  }
  if (paid_amount < netTotal && typeof posSettings !== 'undefined' && posSettings.allow_credit_sales === 'false') {
    showToast('فرۆشتنی قەرزدار لە ڕێکخستنەکان ناچالاک کراوە', 'error');
    return;
  }
  const selectedOption = productSelect.selectedOptions[0];
  const availableStock = Number(selectedOption?.dataset.qty || 0);
  if (quantity > availableStock) {
    showToast(`بڕی فرۆشتن لە مەخزەن زیاترە؛ تەنها ${availableStock} دانە هەیە`, 'error');
    return;
  }
  const expiryDate = selectedOption?.dataset.expiry?.slice(0, 10) || '';
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (expiryDate && expiryDate < today && typeof posSettings !== 'undefined' &&
      posSettings.show_expiry_alerts !== 'false' &&
      !confirm(`ئاگاداری: بەرواری بەسەرچوونی ئەم کاڵایە ${expiryDate} بووە. بەردەوام بیت؟`)) {
    return;
  }
  if (typeof posSettings !== 'undefined' && posSettings.confirm_sales === 'true' &&
      !confirm(`دڵنیایت لە تۆمارکردنی فرۆشتنی بە بڕی ${netTotal.toLocaleString()} IQD؟`)) {
    return;
  }

  let saved = false;
  let errorMessage = '';
  try {
    const res  = await fetch('/api/sales', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_id,
        stock_name,
        qr_code,
        photo,
        quantity: parseInt(quantity),
        unit_price: parseFloat(unit_price),
        discount: parseFloat(discount),
        paid_amount,
        customer_id,
        customer_name,
        notes
      })
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success) {
      saved = true;
    } else if (res.status >= 400 && res.status < 500 && json.message) {
      errorMessage = json.message;
    }
  } catch (err) {
    console.warn('Falling back to local sale save:', err);
  }

  if (errorMessage) {
    showToast(errorMessage, 'error');
    return;
  }

  if (!saved) {
    const nowLocal = new Date();
    const localSaleDate = `${getTodayDateString()}T${String(nowLocal.getHours()).padStart(2, '0')}:${String(nowLocal.getMinutes()).padStart(2, '0')}:${String(nowLocal.getSeconds()).padStart(2, '0')}`;
    const localList = getLocalSales();
    localList.unshift({
      id: Date.now(),
      product_id: Number(product_id),
      product_name: selectedOption?.dataset.name || stock_name || 'بەرهەم',
      part_number: selectedOption?.dataset.partNumber || '',
      stock_name: stock_name || selectedOption?.dataset.name || '',
      qr_code: qr_code || '',
      photo: photo || null,
      quantity: parseInt(quantity),
      unit_price: parseFloat(unit_price),
      discount: parseFloat(discount),
      total_price: netTotal,
      paid_amount,
      customer_id,
      customer_name: customer_name || null,
      notes: notes || null,
      sale_date: localSaleDate
    });
    saveLocalSales(localList);
    adjustLocalProductStock(product_id, -parseInt(quantity));
    saved = true;
  }

  if (saved) {
    showToast('✅ فرۆشتن تۆمارکرا', 'success');
    closeModal('addSaleModal');
    await loadSalesSummary();
    await loadSales(1);
    await loadProductsForSaleModal();
    if (typeof loadProducts === 'function') await loadProducts();
    if (typeof loadDashboard === 'function') await loadDashboard();
    if (typeof loadCustomers === 'function') await loadCustomers();
    if (typeof loadCashSummary === 'function') await loadCashSummary();
  }
}

// ─────────────────────────────────────────────────────────────
// Delete a sale (restores stock automatically via the API)
// ─────────────────────────────────────────────────────────────
async function deleteSale(id) {
  if (!confirm('دڵنیایت لە سڕینەوەی ئەم فرۆشتنە؟ کەمی کاڵا دەگەڕێتەوە.')) return;
  let deleted = false;
  try {
    const res  = await fetch(`/api/sales/${id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success) deleted = true;
  } catch (err) {
    console.warn('Falling back to local sale delete:', err);
  }
  if (!deleted) {
    const localList = getLocalSales();
    const target = localList.find(s => String(s.id) === String(id));
    if (target) {
      adjustLocalProductStock(target.product_id, Number(target.quantity || 0));
      saveLocalSales(localList.filter(s => String(s.id) !== String(id)));
      deleted = true;
    }
  }
  if (deleted) {
    showToast('فرۆشتن سڕایەوە', 'success');
    await loadSalesSummary();
    await loadSales(salesCurrentPage);
    await loadProductsForSaleModal();
    if (typeof loadProducts === 'function') await loadProducts();
  } else {
    showToast('هەڵەیەک ڕوویدا', 'error');
  }
}

async function printSaleReceipt(id) {
  try {
    let sale = null;
    try {
      const result = await posApiCall(`/sales/${id}`);
      sale = result.data;
    } catch (e) {
      sale = getLocalSales().find(s => String(s.id) === String(id)) || null;
    }
    if (!sale) throw new Error('نەتوانرا وەسڵی فرۆشتن بهێنرێت');
    const total = Number(sale.total_price || 0);
    const discount = Number(sale.discount || 0);
    const paid = Number(sale.paid_amount || 0);
    const due = Math.max(0, total - paid);
    if (typeof renderThermalReceipt80mm === 'function') {
      renderThermalReceipt80mm({
        invoiceNo: sale.id,
        customerName: sale.customer_name || 'کڕیاری نەناسراو',
        date: formatDate(sale.sale_date),
        currency: 'IQD',
        paymentType: due > 0 ? 'credit' : 'cash',
        items: [{
          name: sale.stock_name || sale.product_name || 'کاڵا',
          part_number: sale.part_number || sale.qr_code || '',
          quantity: Number(sale.quantity || 1),
          unit_price: Number(sale.unit_price || total)
        }],
        gross: total + discount,
        discount,
        net: total,
        paid,
        due
      });
      return;
    }
    const receipt = document.getElementById('saleReceiptPrint');
    receipt.innerHTML = `
      <header class="sale-receipt-header">
        <strong>Auto Part</strong>
        <span>وەسڵی فرۆشتن #${Number(sale.id)}</span>
      </header>
      <div class="sale-receipt-meta">
        <span>بەروار: ${escHtml(formatDate(sale.sale_date))}</span>
        <span>کڕیار: ${escHtml(sale.customer_name || 'کڕیاری نەناسراو')}</span>
      </div>
      <hr>
      <div class="sale-receipt-item">
        <strong>${escHtml(sale.stock_name || sale.product_name)}</strong>
        ${sale.part_number ? `<small>${escHtml(sale.part_number)}</small>` : ''}
        <span>${Number(sale.quantity)} × ${Number(sale.unit_price).toLocaleString()} IQD</span>
      </div>
      <hr>
      ${discount > 0 ? `<div class="sale-receipt-total"><span>داشکاندن</span><strong>${discount.toLocaleString()} IQD</strong></div>` : ''}
      <div class="sale-receipt-total"><span>کۆی گشتی</span><strong>${total.toLocaleString()} IQD</strong></div>
      <div class="sale-receipt-total"><span>پارەی وەرگیراو</span><strong>${paid.toLocaleString()} IQD</strong></div>
      <div class="sale-receipt-total"><span>ماوە</span><strong>${due.toLocaleString()} IQD</strong></div>
      <footer>سوپاس بۆ کڕینتان</footer>
    `;
    printPosDocument('printing-sale-receipt');
  } catch (err) {
    showToast(err.message || 'نەتوانرا وەسڵی فرۆشتن بهێنرێت', 'error');
  }
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('ku-IQ', { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' });
}

// ─────────────────────────────────────────────────────────────
// Hook into the existing page‑switching mechanism in app.js
// ─────────────────────────────────────────────────────────────
(function patchSwitchPage() {
  // Wait for app.js to define switchPage, then wrap it
  const interval = setInterval(() => {
    if (typeof switchPage === 'function') {
      clearInterval(interval);
      const _orig = switchPage;
      window.switchPage = function(page) {
        _orig(page);
        if (page === 'sales') {
          initSalesPage();
        }
      };
    }
  }, 100);
})();
