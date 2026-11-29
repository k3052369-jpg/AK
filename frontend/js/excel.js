// =============================================
// Auto Part - Excel (.xlsx / .xls / .csv) Integration
// =============================================

function getExcelDateStamp() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildWorksheetFromColumns(data, columns) {
  const rows = data.map(item => {
    const row = {};
    columns.forEach(col => {
      const val = typeof col.value === 'function' ? col.value(item) : item[col.key];
      row[col.label] = val !== undefined && val !== null ? val : '';
    });
    return row;
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = columns.map(col => {
    const headerLen = String(col.label || '').length;
    const maxCellLen = rows.reduce((max, r) => Math.max(max, String(r[col.label] || '').length), 0);
    return { wch: Math.min(45, Math.max(12, headerLen + 4, maxCellLen + 3)) };
  });
  return ws;
}

function exportToExcel(data, filename, columns, sheetName = 'Data') {
  if (!data || !data.length) {
    showToast('هیچ داتایەک نییە بۆ هەناردەکردن بۆ Excel', 'warning');
    return;
  }

  if (typeof XLSX === 'undefined') {
    // Fallback to UTF-8 BOM CSV if SheetJS is unavailable
    if (typeof exportToCSV === 'function') {
      exportToCSV(data, filename.replace(/\.xlsx$/i, '.csv'), columns);
    }
    return;
  }

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  const ws = buildWorksheetFromColumns(data, columns);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename);
  showToast(`✅ فایلی Excel (${filename}) بە سەرکەوتوویی دابەزێنرا`, 'success');
}

// ── Product Columns ──
const EXCEL_PRODUCT_COLUMNS = [
  { key: 'name', label: 'بەرهەم' },
  { key: 'category_name', label: 'جۆر' },
  { key: 'brand', label: 'براند' },
  { key: 'model', label: 'مۆدێل' },
  { key: 'part_number', label: 'ژمارەی پارچە' },
  { key: 'barcode', label: 'بارکۆد' },
  { key: 'quantity', label: 'دانە' },
  { key: 'min_stock', label: 'کەمترین ستۆک' },
  { key: 'buy_price_iqd', label: 'نرخی کڕین (IQD)' },
  { key: 'sell_price_iqd', label: 'نرخی فرۆشتن (IQD)' },
  { key: 'buy_price_usd', label: 'نرخی کڕین ($)' },
  { key: 'sell_price_usd', label: 'نرخی فرۆشتن ($)' },
  { key: 'location', label: 'شوێن' },
  { key: 'description', label: 'وەسف' }
];

async function exportProductsToExcel() {
  try {
    const result = await apiCall('/products?limit=10000');
    const products = result.data || [];
    exportToExcel(products, `autopart_products_${getExcelDateStamp()}.xlsx`, EXCEL_PRODUCT_COLUMNS, 'بەرهەمەکان');
  } catch (err) {
    showToast('هەڵە لە هەناردەکردنی بەرهەمەکان بۆ Excel', 'error');
  }
}

async function exportCategoriesToExcel() {
  try {
    const result = await apiCall('/categories');
    const categories = result.data || [];
    const columns = [
      { key: 'name', label: 'ناوی جۆر' },
      { key: 'description', label: 'وەسف' },
      { key: 'product_count', label: 'ژمارەی بەرهەم' }
    ];
    exportToExcel(categories, `autopart_categories_${getExcelDateStamp()}.xlsx`, columns, 'جۆرەکان');
  } catch (err) {
    showToast('هەڵە لە هەناردەکردنی جۆرەکان بۆ Excel', 'error');
  }
}

async function exportSuppliersToExcel() {
  try {
    const result = await apiCall('/suppliers');
    const suppliers = result.data || [];
    const columns = [
      { key: 'name', label: 'ناوی کۆمپانیا' },
      { key: 'phone', label: 'مۆبایل' },
      { key: 'address', label: 'ناونیشان' }
    ];
    exportToExcel(suppliers, `autopart_suppliers_${getExcelDateStamp()}.xlsx`, columns, 'کۆمپانیاکان');
  } catch (err) {
    showToast('هەڵە لە هەناردەکردنی کۆمپانیاکان بۆ Excel', 'error');
  }
}

async function fetchAllSalesForExcel() {
  try {
    const res = await fetch('/api/sales?limit=10000');
    const json = await res.json();
    if (res.ok && json.success && Array.isArray(json.data)) {
      return json.data;
    }
  } catch (err) {
    // Fallback to localStorage below
  }
  return typeof getLocalSales === 'function' ? getLocalSales() : [];
}

async function exportSalesToExcel() {
  try {
    const sales = await fetchAllSalesForExcel();
    const columns = [
      { key: 'id', label: '#' },
      { key: 'product_name', label: 'بەرهەم / کاڵا', value: s => s.product_name || s.stock_name || '' },
      { key: 'qr_code', label: 'بارکۆد / QR', value: s => s.qr_code || s.part_number || '' },
      { key: 'quantity', label: 'دانە' },
      { key: 'unit_price', label: 'نرخی یەکە' },
      { key: 'discount', label: 'داشکاندن' },
      { key: 'total_price', label: 'کۆی نرخ' },
      { key: 'paid_amount', label: 'پارەدراو' },
      { key: 'due_amount', label: 'ماوە', value: s => Math.max(0, Number(s.total_price || 0) - Number(s.paid_amount || 0)) },
      { key: 'customer_name', label: 'کڕیار', value: s => s.customer_name || 'کڕیاری گشتی' },
      { key: 'sale_date', label: 'بەروار' },
      { key: 'notes', label: 'تێبینی' }
    ];
    exportToExcel(sales, `autopart_sales_${getExcelDateStamp()}.xlsx`, columns, 'فرۆشتنەکان');
  } catch (err) {
    showToast('هەڵە لە هەناردەکردنی فرۆشتنەکان بۆ Excel', 'error');
  }
}

async function exportCustomersToExcel() {
  try {
    let customers = [];
    try {
      const res = await fetch('/api/pos/customers');
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        customers = json.data;
      }
    } catch (e) {
      customers = [];
    }
    const columns = [
      { key: 'name', label: 'ناوی کڕیار' },
      { key: 'phone', label: 'مۆبایل' },
      { key: 'address', label: 'ناونیشان' },
      { key: 'balance', label: 'قەرز / باڵانس', value: c => Number(c.balance || c.debt || 0) }
    ];
    exportToExcel(customers, `autopart_customers_${getExcelDateStamp()}.xlsx`, columns, 'کڕیارەکان');
  } catch (err) {
    showToast('هەڵە لە هەناردەکردنی کڕیارەکان بۆ Excel', 'error');
  }
}

async function exportAllToExcel() {
  if (typeof XLSX === 'undefined') {
    showToast('کتێبخانەی Excel بارنەبووە', 'error');
    return;
  }

  try {
    showToast('⏳ خەریکی ئامادەکردنی فایلی گشتی Excel...', 'info');
    const [prodRes, catRes, supRes, salesList] = await Promise.all([
      apiCall('/products?limit=10000'),
      apiCall('/categories'),
      apiCall('/suppliers'),
      fetchAllSalesForExcel()
    ]);

    let customers = [];
    let expenses = [];
    try {
      const [custRes, expRes] = await Promise.all([
        fetch('/api/pos/customers').then(r => r.json()).catch(() => ({})),
        fetch('/api/pos/expenses').then(r => r.json()).catch(() => ({}))
      ]);
      if (custRes.success && Array.isArray(custRes.data)) customers = custRes.data;
      if (expRes.success && Array.isArray(expRes.data)) expenses = expRes.data;
    } catch (e) {
      // Optional POS tables
    }

    const wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };

    const addSheet = (rows, cols, title) => {
      const safeRows = rows && rows.length ? rows : [{}];
      const ws = buildWorksheetFromColumns(safeRows, cols);
      XLSX.utils.book_append_sheet(wb, ws, title.slice(0, 31));
    };

    addSheet(prodRes.data || [], EXCEL_PRODUCT_COLUMNS, 'بەرهەمەکان');
    addSheet(salesList || [], [
      { key: 'id', label: '#' },
      { key: 'product_name', label: 'بەرهەم / کاڵا', value: s => s.product_name || s.stock_name || '' },
      { key: 'quantity', label: 'دانە' },
      { key: 'unit_price', label: 'نرخی یەکە' },
      { key: 'discount', label: 'داشکاندن' },
      { key: 'total_price', label: 'کۆی نرخ' },
      { key: 'paid_amount', label: 'پارەدراو' },
      { key: 'customer_name', label: 'کڕیار', value: s => s.customer_name || 'کڕیاری گشتی' },
      { key: 'sale_date', label: 'بەروار' }
    ], 'فرۆشتنەکان');
    addSheet(catRes.data || [], [
      { key: 'name', label: 'ناوی جۆر' },
      { key: 'description', label: 'وەسف' },
      { key: 'product_count', label: 'ژمارەی بەرهەم' }
    ], 'جۆرەکان');
    addSheet(supRes.data || [], [
      { key: 'name', label: 'ناوی کۆمپانیا' },
      { key: 'phone', label: 'مۆبایل' },
      { key: 'address', label: 'ناونیشان' }
    ], 'کۆمپانیاکان');
    addSheet(customers, [
      { key: 'name', label: 'ناوی کڕیار' },
      { key: 'phone', label: 'مۆبایل' },
      { key: 'address', label: 'ناونیشان' },
      { key: 'balance', label: 'قەرز / باڵانس', value: c => Number(c.balance || c.debt || 0) }
    ], 'کڕیارەکان');
    addSheet(expenses, [
      { key: 'title', label: 'ناونیشان / بابەت', value: e => e.title || e.category || '' },
      { key: 'amount', label: 'بڕ' },
      { key: 'expense_date', label: 'بەروار', value: e => e.expense_date || e.created_at || '' },
      { key: 'notes', label: 'تێبینی' }
    ], 'مەسروفات');

    const filename = `autopart_full_system_${getExcelDateStamp()}.xlsx`;
    XLSX.writeFile(wb, filename);
    showToast(`✅ هەموو داتاکان لە فایلی ${filename} هەناردەکران`, 'success');
  } catch (err) {
    console.error('Full Excel export error:', err);
    showToast('هەڵە لە هەناردەکردنی گشتی بۆ Excel', 'error');
  }
}

// ── Excel Template & Import for Products ──
function downloadProductsExcelTemplate() {
  const sample = [{
    name: 'فلتەری هەوا تۆیۆتا کامری',
    category_name: 'فلتەرەکان',
    brand: 'Toyota',
    model: 'Camry 2018-2023',
    part_number: 'AF-TY-17801',
    barcode: '8934500999',
    quantity: 10,
    min_stock: 3,
    buy_price_iqd: 8000,
    sell_price_iqd: 12000,
    buy_price_usd: 5.5,
    sell_price_usd: 8.0,
    location: 'A-01-01',
    description: 'نموونەی بەرهەم بۆ هاوردەکردن'
  }];
  exportToExcel(sample, 'autopart_products_template.xlsx', EXCEL_PRODUCT_COLUMNS, 'بەرهەمەکان');
}

function triggerExcelProductImport() {
  const input = document.getElementById('excelProductImportInput');
  if (input) {
    input.value = '';
    input.click();
  }
}

function pickExcelField(row, keys) {
  const rowKeys = Object.keys(row);
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== '') return row[key];
    const lowerKey = key.toLowerCase();
    const matched = rowKeys.find(rk => rk.trim().toLowerCase() === lowerKey);
    if (matched && row[matched] !== undefined && row[matched] !== '') return row[matched];
  }
  return '';
}

async function importProductsFromExcel(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;

  if (typeof XLSX === 'undefined') {
    showToast('کتێبخانەی Excel بارنەبووە', 'error');
    return;
  }

  try {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) {
      showToast('فایلەکە هیچ شیتێکی تێدا نییە', 'error');
      return;
    }

    const rows = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { defval: '' });
    if (!rows.length) {
      showToast('فایلی Excel بەتاڵە', 'warning');
      return;
    }

    const catRes = await apiCall('/categories');
    const categories = catRes.data || [];

    let imported = 0;
    let skipped = 0;

    for (const row of rows) {
      const name = String(pickExcelField(row, ['بەرهەم', 'ناو', 'ناوی بەرهەم', 'name', 'product', 'product_name'])).trim();
      if (!name) {
        skipped++;
        continue;
      }

      const categoryName = String(pickExcelField(row, ['جۆر', 'category', 'category_name'])).trim();
      const matchedCat = categories.find(c => String(c.name).trim().toLowerCase() === categoryName.toLowerCase());

      const payload = {
        name,
        category_id: matchedCat ? matchedCat.id : (categories[0]?.id || null),
        brand: String(pickExcelField(row, ['براند', 'brand'])).trim(),
        model: String(pickExcelField(row, ['مۆدێل', 'model'])).trim(),
        part_number: String(pickExcelField(row, ['ژمارەی پارچە', 'part_number', 'part number'])).trim(),
        barcode: String(pickExcelField(row, ['بارکۆد', 'barcode'])).trim(),
        quantity: Number(pickExcelField(row, ['دانە', 'quantity', 'qty', 'stock'])) || 0,
        min_stock: Number(pickExcelField(row, ['کەمترین ستۆک', 'min_stock', 'min stock'])) || 5,
        buy_price_iqd: Number(pickExcelField(row, ['نرخی کڕین (IQD)', 'buy_price_iqd', 'buy price iqd'])) || 0,
        sell_price_iqd: Number(pickExcelField(row, ['نرخی فرۆشتن (IQD)', 'sell_price_iqd', 'sell price iqd', 'price'])) || 0,
        buy_price_usd: Number(pickExcelField(row, ['نرخی کڕین ($)', 'buy_price_usd', 'buy price usd'])) || 0,
        sell_price_usd: Number(pickExcelField(row, ['نرخی فرۆشتن ($)', 'sell_price_usd', 'sell price usd'])) || 0,
        location: String(pickExcelField(row, ['شوێن', 'location'])).trim(),
        description: String(pickExcelField(row, ['وەسف', 'description', 'notes'])).trim()
      };

      const res = await apiCall('/products', 'POST', payload);
      if (res && res.success) {
        imported++;
      } else {
        skipped++;
      }
    }

    if (typeof loadProducts === 'function') await loadProducts(1);
    if (typeof loadDashboard === 'function') await loadDashboard();
    showToast(`✅ ${imported} بەرهەم لە Excel هاوردەکران${skipped ? ` (${skipped} ڕەتکرانەوە)` : ''}`, 'success');
  } catch (err) {
    console.error('Excel import error:', err);
    showToast('هەڵە لە خوێندنەوەی فایلی Excel', 'error');
  }
}

// Keep backward compatibility with existing export button calls
function exportProducts() { return exportProductsToExcel(); }
function exportCategories() { return exportCategoriesToExcel(); }
function exportSuppliers() { return exportSuppliersToExcel(); }

// ── Parse an Excel (.xlsx / .xls / .csv) file into a System Recovery/Backup Payload ──
async function parseExcelBackupWorkbook(file) {
  if (typeof XLSX === 'undefined') {
    throw new Error('کتێبخانەی Excel بارنەبووە');
  }

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  if (!wb.SheetNames || !wb.SheetNames.length) {
    throw new Error('فایلەکە هیچ شیتێکی تێدا نییە');
  }

  const data = {};
  const existingCategories = (typeof getLocalData === 'function')
    ? getLocalData('categories', typeof INITIAL_CATEGORIES !== 'undefined' ? INITIAL_CATEGORIES : [])
    : [];

  const mapProductRow = (row, idx) => {
    const name = String(pickExcelField(row, ['بەرهەم', 'ناو', 'ناوی بەرهەم', 'name', 'product', 'product_name'])).trim();
    if (!name) return null;
    const categoryName = String(pickExcelField(row, ['جۆر', 'category', 'category_name'])).trim();
    const matchedCat = existingCategories.find(c => String(c.name).trim().toLowerCase() === categoryName.toLowerCase());
    return {
      id: Number(pickExcelField(row, ['id', '#'])) || (Date.now() + idx),
      name,
      category_id: matchedCat ? matchedCat.id : (existingCategories[0]?.id || 1),
      category_name: categoryName || (matchedCat ? matchedCat.name : 'گشتی'),
      brand: String(pickExcelField(row, ['براند', 'brand'])).trim(),
      model: String(pickExcelField(row, ['مۆدێل', 'model'])).trim(),
      part_number: String(pickExcelField(row, ['ژمارەی پارچە', 'part_number', 'part number'])).trim(),
      barcode: String(pickExcelField(row, ['بارکۆد', 'barcode'])).trim(),
      quantity: Number(pickExcelField(row, ['دانە', 'quantity', 'qty', 'stock'])) || 0,
      min_stock: Number(pickExcelField(row, ['کەمترین ستۆک', 'min_stock', 'min stock'])) || 5,
      buy_price_iqd: Number(pickExcelField(row, ['نرخی کڕین (IQD)', 'buy_price_iqd', 'buy price iqd'])) || 0,
      sell_price_iqd: Number(pickExcelField(row, ['نرخی فرۆشتن (IQD)', 'sell_price_iqd', 'sell price iqd', 'price'])) || 0,
      buy_price_usd: Number(pickExcelField(row, ['نرخی کڕین ($)', 'buy_price_usd', 'buy price usd'])) || 0,
      sell_price_usd: Number(pickExcelField(row, ['نرخی فرۆشتن ($)', 'sell_price_usd', 'sell price usd'])) || 0,
      location: String(pickExcelField(row, ['شوێن', 'location'])).trim(),
      description: String(pickExcelField(row, ['وەسف', 'description', 'notes'])).trim()
    };
  };

  for (const sheetName of wb.SheetNames) {
    const rawRows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
    if (!rawRows.length) continue;

    const lower = sheetName.trim().toLowerCase();

    if (lower === 'بەرهەمەکان' || lower === 'products') {
      const mapped = rawRows.map(mapProductRow).filter(Boolean);
      if (mapped.length) data.products = mapped;
    } else if (lower === 'فرۆشتنەکان' || lower === 'sales') {
      const mapped = rawRows.map((row, idx) => {
        const productName = String(pickExcelField(row, ['بەرهەم / کاڵا', 'بەرهەم', 'product_name', 'stock_name', 'name'])).trim();
        if (!productName) return null;
        return {
          id: Number(pickExcelField(row, ['#', 'id'])) || (Date.now() + idx),
          product_name: productName,
          stock_name: productName,
          qr_code: String(pickExcelField(row, ['بارکۆد / QR', 'qr_code', 'barcode'])).trim(),
          quantity: Number(pickExcelField(row, ['دانە', 'quantity', 'qty'])) || 1,
          unit_price: Number(pickExcelField(row, ['نرخی یەکە', 'unit_price', 'price'])) || 0,
          discount: Number(pickExcelField(row, ['داشکاندن', 'discount'])) || 0,
          total_price: Number(pickExcelField(row, ['کۆی نرخ', 'total_price', 'total'])) || 0,
          paid_amount: Number(pickExcelField(row, ['پارەدراو', 'paid_amount', 'paid'])) || 0,
          customer_name: String(pickExcelField(row, ['کڕیار', 'customer_name', 'customer']) || 'کڕیاری گشتی').trim(),
          sale_date: String(pickExcelField(row, ['بەروار', 'sale_date', 'date']) || new Date().toISOString()).trim(),
          notes: String(pickExcelField(row, ['تێبینی', 'notes'])).trim()
        };
      }).filter(Boolean);
      if (mapped.length) data.sales = mapped;
    } else if (lower === 'جۆرەکان' || lower === 'categories') {
      const mapped = rawRows.map((row, idx) => {
        const name = String(pickExcelField(row, ['ناوی جۆر', 'name', 'category'])).trim();
        if (!name) return null;
        return {
          id: Number(pickExcelField(row, ['id', '#'])) || (idx + 1),
          name,
          description: String(pickExcelField(row, ['وەسف', 'description'])).trim(),
          product_count: Number(pickExcelField(row, ['ژمارەی بەرهەم', 'product_count'])) || 0
        };
      }).filter(Boolean);
      if (mapped.length) data.categories = mapped;
    } else if (lower === 'کۆمپانیاکان' || lower === 'suppliers' || lower === 'companies') {
      const mapped = rawRows.map((row, idx) => {
        const name = String(pickExcelField(row, ['ناوی کۆمپانیا', 'name', 'company'])).trim();
        if (!name) return null;
        return {
          id: Number(pickExcelField(row, ['id', '#'])) || (idx + 1),
          name,
          phone: String(pickExcelField(row, ['مۆبایل', 'phone'])).trim(),
          address: String(pickExcelField(row, ['ناونیشان', 'address'])).trim()
        };
      }).filter(Boolean);
      if (mapped.length) {
        data.companies = mapped;
        data.suppliers = mapped;
      }
    } else if (lower === 'کڕیارەکان' || lower === 'customers') {
      const mapped = rawRows.map((row, idx) => {
        const name = String(pickExcelField(row, ['ناوی کڕیار', 'name', 'customer'])).trim();
        if (!name) return null;
        return {
          id: Number(pickExcelField(row, ['id', '#'])) || (idx + 1),
          name,
          phone: String(pickExcelField(row, ['مۆبایل', 'phone'])).trim(),
          address: String(pickExcelField(row, ['ناونیشان', 'address'])).trim(),
          balance: Number(pickExcelField(row, ['قەرز / باڵانس', 'balance', 'debt'])) || 0
        };
      }).filter(Boolean);
      if (mapped.length) data.customers = mapped;
    } else if (lower === 'مەسروفات' || lower === 'expenses' || lower === 'pos_expenses') {
      const mapped = rawRows.map((row, idx) => {
        const title = String(pickExcelField(row, ['ناونیشان / بابەت', 'title', 'category'])).trim();
        if (!title) return null;
        return {
          id: Number(pickExcelField(row, ['id', '#'])) || (Date.now() + idx),
          title,
          amount: Number(pickExcelField(row, ['بڕ', 'amount'])) || 0,
          expense_date: String(pickExcelField(row, ['بەروار', 'expense_date', 'date']) || new Date().toISOString().slice(0, 10)).trim(),
          notes: String(pickExcelField(row, ['تێبینی', 'notes'])).trim()
        };
      }).filter(Boolean);
      if (mapped.length) data.pos_expenses = mapped;
    } else if (wb.SheetNames.length === 1) {
      // Single custom sheet: treat rows as products by default
      const mapped = rawRows.map(mapProductRow).filter(Boolean);
      if (mapped.length) data.products = mapped;
    }
  }

  if (Object.keys(data).length === 0) {
    throw new Error('هیچ داتایەکی گونجاو لە فایلی Excel نەدۆزرایەوە');
  }

  return {
    system: 'Auto Part POS (Excel Import)',
    label: file.name,
    exportedAt: new Date().toISOString(),
    data
  };
}
