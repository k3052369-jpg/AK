// =============================================================
// SAFE POS - Thermal Receipt (80mm Dual Currency) & Code-128 Barcode
// =============================================================

function getThermalExchangeRate() {
  const saved = Number(localStorage.getItem('autopart_rate'));
  return saved > 0 ? saved : 1500;
}

function getProductScanCode(product) {
  if (!product) return 'AP-0';
  const raw = String(product.barcode || product.part_number || '').trim();
  if (raw) return raw;
  return `AP-${product.id || 0}`;
}

function findProductByScanCode(products, rawCode) {
  const list = Array.isArray(products) ? products : [];
  const term = String(rawCode || '').trim().toLowerCase();
  if (!term) return null;

  return list.find(p => {
    const barcode = String(p.barcode || '').trim().toLowerCase();
    const partNo = String(p.part_number || '').trim().toLowerCase();
    const apCode = `ap-${p.id}`.toLowerCase();
    const idStr = String(p.id || '').trim().toLowerCase();
    return (
      (barcode && barcode === term) ||
      (partNo && partNo === term) ||
      apCode === term ||
      idStr === term
    );
  }) || null;
}

function formatThermalDualCurrency(amount, currency = 'IQD', rate = getThermalExchangeRate()) {
  const safeRate = Number(rate) > 0 ? Number(rate) : 1500;
  const val = Number(amount) || 0;
  const isUsd = String(currency).toUpperCase() === 'USD';
  const iqd = isUsd ? Math.round(val * safeRate) : Math.round(val);
  const usd = isUsd ? val : (iqd / safeRate);
  return {
    iqd,
    usd,
    iqdText: `${iqd.toLocaleString()} د.ع`,
    usdText: `$${usd.toFixed(2)}`
  };
}

function thermalEscHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateThermalQRDataUrl(text, size = 96) {
  try {
    if (typeof AutoPartQR !== 'undefined' && typeof AutoPartQR.draw === 'function') {
      const canvas = document.createElement('canvas');
      AutoPartQR.draw(canvas, String(text || 'SAFE-POS'), size);
      return canvas.toDataURL('image/png');
    }
  } catch (e) {
    console.warn('Thermal QR generation failed:', e);
  }
  return '';
}

// Standard Code 128B encoding table (values 0..106)
const CODE128_PATTERNS = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112'
];

function generateCompactBarcodeSVG(code, height = 38) {
  const raw = String(code || '8934500101').trim() || '8934500101';
  // Filter to printable ASCII 32..126 for Code 128B
  let text = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    text += (c >= 32 && c <= 126) ? raw[i] : '-';
  }

  // Start Code B = 104
  const codes = [104];
  let checksum = 104;
  for (let i = 0; i < text.length; i++) {
    const val = text.charCodeAt(i) - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop pattern

  const quietZone = 8;
  let x = quietZone;
  const bars = [];

  for (let c = 0; c < codes.length; c++) {
    const pat = CODE128_PATTERNS[codes[c]] || CODE128_PATTERNS[0];
    for (let j = 0; j < pat.length; j++) {
      const w = Number(pat[j]);
      if (j % 2 === 0) {
        bars.push(`<rect x="${x}" y="0" width="${w}" height="${height}" fill="#111"/>`);
      }
      x += w;
    }
  }

  const totalWidth = x + quietZone;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${height}" width="100%" height="${height}" preserveAspectRatio="none" style="display:block;max-width:190px;margin:0 auto;background:#fff;padding:3px 2px;border-radius:2px">${bars.join('')}</svg>`;
}

function buildThermalReceipt80mmHTML(data) {
  const rate = Number(data.rate) > 0 ? Number(data.rate) : getThermalExchangeRate();
  const currency = String(data.currency || 'IQD').toUpperCase();
  const lang = String(data.lang || 'KU').toUpperCase();
  const isAr = lang === 'AR';

  const t = {
    storeName: 'SAFE POS - Auto Part',
    storeSub: isAr ? 'فاتورة مبيعات (حراري 80mm)' : 'وەسڵی فرۆشتن (حراراتی 80mm)',
    invoiceNo: isAr ? 'رقم الفاتورة' : 'ژمارەی وەسڵ',
    date: isAr ? 'التاريخ' : 'بەروار',
    customer: isAr ? 'الزبون' : 'کڕیار',
    payType: isAr ? 'الدفع' : 'جۆری پارەدان',
    cashLabel: isAr ? 'نقد' : 'نەقد',
    creditLabel: isAr ? 'آجل / دين' : 'قەرز',
    rateLabel: isAr ? 'سعر الصرف' : 'نرخی دۆلار',
    item: isAr ? 'المادة' : 'کاڵا',
    qty: isAr ? 'الكمية' : 'دانە',
    price: isAr ? 'السعر' : 'نرخ',
    total: isAr ? 'المجموع' : 'کۆ',
    subtotal: isAr ? 'المجموع الفرعي' : 'کۆی سەرەتایی',
    discount: isAr ? 'الخصم' : 'داشکاندن',
    grandTotal: isAr ? 'الإجمالي الكلي' : 'کۆی گشتی',
    paid: isAr ? 'المدفوع' : 'پارەی وەرگیراو',
    due: isAr ? 'المتبقي' : 'ماوە / قەرز',
    thanks: isAr ? 'شكراً لزيارتكم' : 'سوپاس بۆ سەردان و متمانەتان',
    scanHint: isAr ? 'امسح QR للتحقق من الفاتورة' : 'QR سکان بکە بۆ دڵنیابوونەوەی وەسڵ'
  };

  const items = Array.isArray(data.items) ? data.items : [];
  const grossVal = data.gross !== undefined
    ? Number(data.gross)
    : items.reduce((sum, it) => sum + (Number(it.unit_price || 0) * Number(it.quantity || 0)), 0);
  const discountVal = Number(data.discount || 0);
  const netVal = data.net !== undefined ? Number(data.net) : Math.max(0, grossVal - discountVal);
  const paidVal = data.paid !== undefined ? Number(data.paid) : netVal;
  const dueVal = data.due !== undefined ? Number(data.due) : Math.max(0, netVal - paidVal);

  const grossDual = formatThermalDualCurrency(grossVal, currency, rate);
  const discDual = formatThermalDualCurrency(discountVal, currency, rate);
  const netDual = formatThermalDualCurrency(netVal, currency, rate);
  const paidDual = formatThermalDualCurrency(paidVal, currency, rate);
  const dueDual = formatThermalDualCurrency(dueVal, currency, rate);

  const qrPayload = `INV:${data.invoiceNo || '-'}|IQD:${netDual.iqd}|USD:${netDual.usd.toFixed(2)}`;
  const qrSrc = generateThermalQRDataUrl(qrPayload, 88);
  const rate100 = Math.round(rate * 100).toLocaleString();

  const itemsRows = items.map((item, idx) => {
    const qty = Number(item.quantity || 1);
    const unitVal = Number(item.unit_price || 0);
    const lineVal = qty * unitVal;
    const unitFmt = currency === 'USD' ? `$${unitVal.toFixed(2)}` : `${Math.round(unitVal).toLocaleString()}`;
    const lineFmt = currency === 'USD' ? `$${lineVal.toFixed(2)}` : `${Math.round(lineVal).toLocaleString()}`;
    const subCode = item.part_number || item.barcode || '';
    return `
      <tr>
        <td class="tr80-col-name">
          <div class="tr80-item-title">${idx + 1}. ${thermalEscHtml(item.name || 'کاڵا')}</div>
          ${subCode ? `<div class="tr80-item-code">${thermalEscHtml(subCode)}</div>` : ''}
        </td>
        <td class="tr80-col-qty">${qty}</td>
        <td class="tr80-col-price">${unitFmt}</td>
        <td class="tr80-col-total">${lineFmt}</td>
      </tr>
    `;
  }).join('');

  return `
    <div class="thermal-receipt-80mm" dir="rtl">
      <header class="tr80-header">
        <div class="tr80-logo-badge">SAFE POS</div>
        <strong class="tr80-store">${thermalEscHtml(t.storeName)}</strong>
        <span class="tr80-subtitle">${thermalEscHtml(t.storeSub)}</span>
        <span class="tr80-phone">0750 246 7632</span>
      </header>

      <div class="tr80-dashed"></div>

      <div class="tr80-meta-grid">
        <div class="tr80-meta-row"><span>${t.invoiceNo}:</span><strong>#${thermalEscHtml(data.invoiceNo || '-')}</strong></div>
        <div class="tr80-meta-row"><span>${t.date}:</span><span>${thermalEscHtml(data.date || new Date().toLocaleString('ku-IQ'))}</span></div>
        <div class="tr80-meta-row"><span>${t.customer}:</span><strong>${thermalEscHtml(data.customerName || 'کڕیاری گشتی')}</strong></div>
        <div class="tr80-meta-row"><span>${t.payType}:</span><strong>${data.paymentType === 'credit' ? t.creditLabel : t.cashLabel} (${currency})</strong></div>
        <div class="tr80-meta-row"><span>${t.rateLabel}:</span><span>$100 = ${rate100} د.ع</span></div>
      </div>

      <div class="tr80-dashed"></div>

      <table class="tr80-table">
        <thead>
          <tr>
            <th class="tr80-col-name">${t.item}</th>
            <th class="tr80-col-qty">${t.qty}</th>
            <th class="tr80-col-price">${t.price} (${currency === 'USD' ? '$' : 'د.ع'})</th>
            <th class="tr80-col-total">${t.total}</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
        </tbody>
      </table>

      <div class="tr80-dashed"></div>

      <div class="tr80-totals">
        ${discountVal > 0 ? `
          <div class="tr80-total-row">
            <span>${t.subtotal}:</span>
            <span>${grossDual.iqdText} / ${grossDual.usdText}</span>
          </div>
          <div class="tr80-total-row">
            <span>${t.discount}:</span>
            <span>- ${discDual.iqdText} (${discDual.usdText})</span>
          </div>
        ` : ''}

        <div class="tr80-dual-grand">
          <div class="tr80-dual-title">${t.grandTotal}</div>
          <div class="tr80-dual-values">
            <span class="tr80-iqd-big">${netDual.iqdText}</span>
            <span class="tr80-usd-big">${netDual.usdText}</span>
          </div>
        </div>

        <div class="tr80-total-row">
          <span>${t.paid}:</span>
          <strong>${paidDual.iqdText} | ${paidDual.usdText}</strong>
        </div>
        <div class="tr80-total-row ${dueVal > 0 ? 'tr80-due-alert' : ''}">
          <span>${t.due}:</span>
          <strong>${dueDual.iqdText} | ${dueDual.usdText}</strong>
        </div>
      </div>

      <div class="tr80-dashed"></div>

      <footer class="tr80-footer">
        ${qrSrc ? `<img src="${qrSrc}" alt="Invoice QR" class="tr80-qr">` : ''}
        <div class="tr80-scan-hint">${t.scanHint}</div>
        <div class="tr80-thanks">${t.thanks}</div>
      </footer>
    </div>
  `;
}

function renderThermalReceipt80mm(data) {
  const receipt = document.getElementById('saleReceiptPrint');
  if (!receipt) return;
  receipt.innerHTML = buildThermalReceipt80mmHTML(data);
  if (typeof printPosDocument === 'function') {
    printPosDocument('printing-sale-receipt');
  } else {
    document.body.classList.add('printing-sale-receipt');
    window.print();
    document.body.classList.remove('printing-sale-receipt');
  }
}

function buildPurchaseInvoiceA4HTML(purchase) {
  const rate = getThermalExchangeRate();
  const total = Number(purchase.total_amount || 0);
  const paid = Number(purchase.paid_amount || 0);
  const due = Math.max(0, total - paid);
  const totDual = formatThermalDualCurrency(total, 'IQD', rate);
  const paidDual = formatThermalDualCurrency(paid, 'IQD', rate);
  const dueDual = formatThermalDualCurrency(due, 'IQD', rate);
  const rate100 = Math.round(rate * 100).toLocaleString();
  const dateStr = purchase.purchased_at ? String(purchase.purchased_at).slice(0, 16).replace('T', ' ') : new Date().toLocaleDateString('ku-IQ');
  const items = Array.isArray(purchase.items) ? purchase.items : [];
  const qrPayload = `PUR:#PUR-${purchase.id}|SUP:${purchase.supplier_name || ''}|IQD:${totDual.iqd}|USD:${totDual.usd.toFixed(2)}`;
  const qrSrc = generateThermalQRDataUrl(qrPayload, 78);

  const itemRows = items.length > 0
    ? items.map((it, idx) => {
        const qty = Number(it.quantity || 1);
        const unitCost = Number(it.unit_cost || 0);
        const lineTotal = Number(it.total_cost || (qty * unitCost));
        return `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${thermalEscHtml(it.product_name || it.name || 'کاڵا')}</strong></td>
            <td style="font-family:monospace">${thermalEscHtml(it.barcode || it.part_number || '-')}</td>
            <td>${qty}</td>
            <td>${unitCost.toLocaleString()} د.ع</td>
            <td><strong>${lineTotal.toLocaleString()} د.ع</strong></td>
          </tr>
        `;
      }).join('')
    : `
      <tr>
        <td>1</td>
        <td><strong>${thermalEscHtml(purchase.notes || 'کاڵای کۆمپانیا (کۆی گشتی وەسڵ)')}</strong></td>
        <td>-</td>
        <td>${Number(purchase.item_count || 1)} بەرهەم</td>
        <td>-</td>
        <td><strong>${totDual.iqdText}</strong></td>
      </tr>
    `;

  return `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header" style="display:flex;justify-content:space-between;align-items:center;text-align:right">
        <div>
          <div class="a4-invoice-company">SAFE POS - Auto Part</div>
          <div class="a4-invoice-title" style="color:#1e40af;font-weight:800">پسوڵەی کڕین و وەرگرتنی کاڵا (Purchase Invoice)</div>
          <div style="font-size:10pt;color:#475569;margin-top:4px">0750 246 7632</div>
        </div>
        <div style="text-align:center">
          ${qrSrc ? `<img src="${qrSrc}" alt="Purchase QR" style="width:72px;height:72px;image-rendering:pixelated">` : ''}
          <div style="font-size:9pt;font-weight:800;margin-top:2px">#PUR-${thermalEscHtml(purchase.id)}</div>
        </div>
      </div>

      <div class="a4-invoice-meta" style="background:#f8fafc;padding:10px 14px;border:1px solid #cbd5e1;border-radius:6px;flex-wrap:wrap">
        <div><strong>کۆمپانیا / دابینکەر:</strong> ${thermalEscHtml(purchase.supplier_name || 'کۆمپانیا')}</div>
        ${purchase.supplier_phone ? `<div><strong>مۆبایل:</strong> ${thermalEscHtml(purchase.supplier_phone)}</div>` : ''}
        <div><strong>بەرواری کڕین:</strong> ${thermalEscHtml(dateStr)}</div>
        <div><strong>دۆخی پارەدان:</strong> ${due <= 0 ? 'تەواو دراوە ✅' : 'قەرزدار ⚠️'}</div>
        <div><strong>نرخی دۆلار:</strong> $100 = ${rate100} د.ع</div>
      </div>

      <table class="a4-invoice-table">
        <thead>
          <tr>
            <th>#</th>
            <th>ناوی کاڵا / پێکهاتە</th>
            <th>کۆد / بارکۆد</th>
            <th>بڕ (دانە)</th>
            <th>نرخی تێچوو</th>
            <th>کۆی گشتی</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>

      ${purchase.notes ? `<div style="margin-bottom:14px;padding:8px 12px;border:1px dashed #94a3b8;border-radius:6px;font-size:10.5pt"><strong>تێبینی:</strong> ${thermalEscHtml(purchase.notes)}</div>` : ''}

      <div class="a4-invoice-totals" style="width:58%">
        <div class="a4-total-row a4-total-net">
          <span>کۆی گشتی پسوڵە:</span>
          <strong>${totDual.iqdText} &nbsp;|&nbsp; ${totDual.usdText}</strong>
        </div>
        <div class="a4-total-row">
          <span>پارەی دراو بە کۆمپانیا:</span>
          <strong style="color:#15803d">${paidDual.iqdText} &nbsp;|&nbsp; ${paidDual.usdText}</strong>
        </div>
        <div class="a4-total-row">
          <span>قەرزی ماوە بۆ کۆمپانیا:</span>
          <strong style="color:${due > 0 ? '#dc2626' : '#0f172a'}">${dueDual.iqdText} &nbsp;|&nbsp; ${dueDual.usdText}</strong>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;margin-top:36px;padding-top:12px;font-size:10.5pt">
        <div style="text-align:center;width:40%;border-top:1px dashed #64748b;padding-top:6px">واژۆی بەرپرسی مەخزەن / وەرگر</div>
        <div style="text-align:center;width:40%;border-top:1px dashed #64748b;padding-top:6px">واژۆی کۆمپانیا / دابینکەر</div>
      </div>
    </div>
  `;
}

function renderPurchaseInvoicePrint(purchase, mode = 'a4') {
  if (!purchase) return;
  if (mode === 'thermal') {
    const items = Array.isArray(purchase.items) && purchase.items.length > 0
      ? purchase.items.map(it => ({
          name: it.product_name || it.name || 'کاڵا',
          part_number: it.barcode || it.part_number || '',
          quantity: Number(it.quantity || 1),
          unit_price: Number(it.unit_cost || 0)
        }))
      : [{
          name: purchase.notes || `کڕین لە ${purchase.supplier_name || 'کۆمپانیا'}`,
          part_number: `${purchase.item_count || 1} بەرهەم`,
          quantity: 1,
          unit_price: Number(purchase.total_amount || 0)
        }];

    renderThermalReceipt80mm({
      invoiceNo: `PUR-${purchase.id}`,
      customerName: purchase.supplier_name || 'کۆمپانیا',
      date: purchase.purchased_at ? String(purchase.purchased_at).slice(0, 16).replace('T', ' ') : new Date().toLocaleString('ku-IQ'),
      currency: 'IQD',
      paymentType: (Number(purchase.total_amount || 0) - Number(purchase.paid_amount || 0)) > 0 ? 'credit' : 'cash',
      items,
      gross: Number(purchase.total_amount || 0),
      discount: 0,
      net: Number(purchase.total_amount || 0),
      paid: Number(purchase.paid_amount || 0),
      due: Math.max(0, Number(purchase.total_amount || 0) - Number(purchase.paid_amount || 0))
    });
    return;
  }

  const receipt = document.getElementById('saleReceiptPrint');
  if (!receipt) return;
  receipt.innerHTML = buildPurchaseInvoiceA4HTML(purchase);
  if (typeof printPosDocument === 'function') {
    printPosDocument('printing-sale-receipt-a4');
  } else {
    document.body.classList.add('printing-sale-receipt-a4');
    window.print();
    document.body.classList.remove('printing-sale-receipt-a4');
  }
}

function renderSalesAuditPrintA4(report) {
  const receipt = document.getElementById('saleReceiptPrint');
  if (!receipt || !report) return;

  const rate = getThermalExchangeRate();
  const rate100 = Math.round(rate * 100).toLocaleString();
  const items = Array.isArray(report.items) ? report.items : [];
  const totalQty = Number(report.totalQty || 0);
  const totalRev = Number(report.totalRevenue || 0);
  const totalPaid = Number(report.totalPaid || 0);
  const revDual = formatThermalDualCurrency(totalRev, 'IQD', rate);
  const paidDual = formatThermalDualCurrency(totalPaid, 'IQD', rate);
  let daysLabel = '';
  if (report.dateFrom && report.dateTo) {
    const d1 = new Date(report.dateFrom);
    const d2 = new Date(report.dateTo);
    if (!Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime())) {
      const diffDays = Math.max(1, Math.round((d2 - d1) / 86400000) + 1);
      daysLabel = ` (${diffDays} ڕۆژ)`;
    }
  }
  const rangeText = (report.dateFrom || report.dateTo)
    ? `${report.dateFrom || 'سەرەتا'} تا ${report.dateTo || 'ئێستا'}${daysLabel}`
    : 'هەموو بەروارەکان';

  const rowsHtml = items.map((item, idx) => {
    const sold = Number(item.sold || 0);
    const rev = Number(item.revenue || 0);
    const revUsd = (rev / rate).toFixed(2);
    const share = totalRev > 0 ? ((rev / totalRev) * 100).toFixed(1) : '0.0';
    return `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${thermalEscHtml(item.name || 'بەرهەم')}</strong></td>
        <td style="font-family:monospace">${thermalEscHtml(item.code || '—')}</td>
        <td><strong>${sold.toLocaleString()}</strong> دانە</td>
        <td>${rev.toLocaleString()} د.ع <small style="color:#475569">($${revUsd})</small></td>
        <td>${share}%</td>
      </tr>
    `;
  }).join('');

  receipt.innerHTML = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header" style="display:flex;justify-content:space-between;align-items:center;text-align:right">
        <div>
          <div class="a4-invoice-company">SAFE POS - Auto Part</div>
          <div class="a4-invoice-title" style="color:#1e40af;font-weight:800">ڕاپۆرتی جەردی فرۆشراوەکان (Sales Audit)</div>
        </div>
        <div style="text-align:left;font-size:10pt;color:#475569">
          <div>بەرواری چاپ: ${new Date().toLocaleString('ku-IQ')}</div>
          <div>نرخی دۆلار: $100 = ${rate100} د.ع</div>
        </div>
      </div>

      <div class="a4-invoice-meta" style="background:#f8fafc;padding:10px 14px;border:1px solid #cbd5e1;border-radius:6px;flex-wrap:wrap">
        <div><strong>ماوەی جەرد:</strong> ${thermalEscHtml(rangeText)}</div>
        <div><strong>ژمارەی جۆری کاڵا:</strong> ${items.length} بەرهەم</div>
        <div><strong>کۆی دانەی فرۆشراو:</strong> ${totalQty.toLocaleString()} دانە</div>
      </div>

      <table class="a4-invoice-table">
        <thead>
          <tr>
            <th>#</th>
            <th>ناوی بەرهەم</th>
            <th>کۆدی پارچە</th>
            <th>دانەی فرۆشراو</th>
            <th>کۆی نرخی فرۆشراو</th>
            <th>پشکی فرۆشتن</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <div class="a4-invoice-totals" style="width:58%">
        <div class="a4-total-row">
          <span>کۆی دانەی فرۆشراو:</span>
          <strong>${totalQty.toLocaleString()} دانە</strong>
        </div>
        <div class="a4-total-row a4-total-net">
          <span>کۆی نرخی فرۆشراو:</span>
          <strong>${revDual.iqdText} &nbsp;|&nbsp; ${revDual.usdText}</strong>
        </div>
        <div class="a4-total-row">
          <span>کۆی پارەی وەرگیراو:</span>
          <strong style="color:#15803d">${paidDual.iqdText} &nbsp;|&nbsp; ${paidDual.usdText}</strong>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;margin-top:32px;padding-top:10px;font-size:10pt">
        <div>چاپکراوە لەلایەن سیستەمی SAFE POS</div>
        <div style="text-align:center;width:35%;border-top:1px dashed #64748b;padding-top:6px">واژۆی بەرپرس / کاشێر</div>
      </div>
    </div>
  `;

  if (typeof printPosDocument === 'function') {
    printPosDocument('printing-sale-receipt-a4');
  } else {
    document.body.classList.add('printing-sale-receipt-a4');
    window.print();
    document.body.classList.remove('printing-sale-receipt-a4');
  }
}

