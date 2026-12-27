// =============================================
// Auto Part - Main Application JavaScript
// =============================================

const isLocalFrontend = ['localhost', '127.0.0.1'].includes(window.location.hostname)
  && window.location.port !== '3000';
const API_BASE = isLocalFrontend
  ? `${window.location.protocol}//${window.location.hostname}:3000/api`
  : '/api';
let currentPage = 1;
let searchTimeout = null;
let cachedStockAlerts = [];
let currentAlertFilter = 'all';

// =============================================
// MOCK DATA (داتای وەهمی و تاقیکردنەوە)
// =============================================
const INITIAL_CATEGORIES = [
  { id: 1, name: 'فلتەرەکان', description: 'فلتەری هەوا، ڕۆن، بەنزین و تەبرێت', product_count: 4 },
  { id: 2, name: 'سیستەمی بریک', description: 'پەدی بریک، دیسک، دەبل و ڕۆنی بریک', product_count: 4 },
  { id: 3, name: 'بزوێنەر و مەکینە', description: 'پلاک، قایش، پەمپ و ڕۆڵە', product_count: 4 },
  { id: 4, name: 'سەسپانسیۆن و جامپەر', description: 'دەبڵ، جامپەر، بۆڵبرین و بەستەر', product_count: 3 },
  { id: 5, name: 'کارەبایی و باتری', description: 'باتری، دینەمۆ، سویچ و لایت', product_count: 3 },
  { id: 6, name: 'سێرڤس و زەیت', description: 'زەیتی مەکینە، زەیتی گێڕ و هایدرۆلیک', product_count: 2 },
  { id: 7, name: 'گێڕ و کلەچ', description: 'دیسک و پلێت، کلەچ کیت و فلایویل', product_count: 2 },
  { id: 8, name: 'ساردکەرەوە و ڕادیاتۆر', description: 'ڕادیاتۆر، وەتەرپەمپ، تێرمۆستات و پانکە', product_count: 2 }
];

const INITIAL_COMPANIES = [
  { id: 1, name: 'کۆمپانیای ئەڵمان پارت', phone: '0750 445 1234', address: 'هەولێر - شەقامی ١٠٠ مەتری، بەرامبەر پیشەسازی باشوور' },
  { id: 2, name: 'کۆمپانیای گۆڵدن ئۆتۆ', phone: '0770 152 7890', address: 'سلێمانی - شەقامی بازنەیی مەلیک مەحمود' },
  { id: 3, name: 'کۆمپانیای داهێنەر بۆ هاوردە', phone: '0750 889 6543', address: 'دهۆک - پیشەسازی نوێ' },
  { id: 4, name: 'کۆمپانیای یابانی پارت', phone: '0770 334 9911', address: 'هەولێر - پیشەسازی باکوور' },
  { id: 5, name: 'کۆمپانیای کۆریا سپێر پارت', phone: '0750 711 2233', address: 'سلێمانی - ناوچەی پیشەسازی کانی گۆمە' }
];

const INITIAL_PRODUCTS = [
  // فلتەرەکان
  { id: 1, name: 'فلتەری هەوا تۆیۆتا کۆرۆڵا', category_id: 1, category_name: 'فلتەرەکان', model: 'Corolla 2018-2023', part_number: 'AF-TY-17801', barcode: '8934500112', quantity: 28, buy_price_iqd: 7500, sell_price_iqd: 11000, buy_price_usd: 5.00, sell_price_usd: 7.50, min_stock: 6, location: 'A-01-01', photo: 'img/products/air-filter.svg', description: 'فلتەری هەوای ئەسڵی جۆری تۆیۆتا' },
  { id: 2, name: 'فلتەری زەیت هیۆندای و کیا', category_id: 1, category_name: 'فلتەرەکان', model: 'Elantra / Tucson / Sportage', part_number: 'OF-HY-26300', barcode: '8934500113', quantity: 4, buy_price_iqd: 4500, sell_price_iqd: 7000, buy_price_usd: 3.00, sell_price_usd: 4.75, min_stock: 8, location: 'A-01-02', description: 'فلتەری ڕۆنی مەکینەی فابریکە - لە کەمی دایە!' },
  { id: 3, name: 'فلتەری بەنزین نیسان سەنی', category_id: 1, category_name: 'فلتەرەکان', model: 'Sunny 2015-2022', part_number: 'FF-NS-16400', barcode: '8934500114', quantity: 0, buy_price_iqd: 12000, sell_price_iqd: 18000, buy_price_usd: 8.00, sell_price_usd: 12.00, min_stock: 5, location: 'A-01-03', description: 'فلتەری تانکی بەنزین - تەواو بووە لە مەخزەن!' },
  { id: 4, name: 'فلتەری تەبرێت (کابینە) کامری', category_id: 1, category_name: 'فلتەرەکان', model: 'Camry 2020+', part_number: 'CF-TY-87139', barcode: '8934500115', quantity: 18, buy_price_iqd: 6000, sell_price_iqd: 9500, buy_price_usd: 4.00, sell_price_usd: 6.50, min_stock: 5, location: 'A-01-04', description: 'فلتەری کەشوهەوای ناو ئۆتۆمۆبێل' },

  // سیستەمی بریک
  { id: 5, name: 'پەدی بریکی پێشەوە تۆیۆتا لاندکرۆزەر', category_id: 2, category_name: 'سیستەمی بریک', model: 'Land Cruiser V8 2016-2021', part_number: 'BP-LC-04465', barcode: '8934500201', quantity: 3, buy_price_iqd: 38000, sell_price_iqd: 55000, buy_price_usd: 25.50, sell_price_usd: 37.00, min_stock: 5, location: 'B-02-01', photo: 'img/products/brake-pad.svg', description: 'پەدی سیرامیک کوالیتی بەرز - لە کەمی دایە' },
  { id: 6, name: 'دیسکی بریکی پێشەوە کیا سپۆرتاج', category_id: 2, category_name: 'سیستەمی بریک', model: 'Sportage 2018-2022', part_number: 'BD-KI-51712', barcode: '8934500202', quantity: 8, buy_price_iqd: 32000, sell_price_iqd: 48000, buy_price_usd: 21.50, sell_price_usd: 32.00, min_stock: 4, location: 'B-02-02', description: 'دیسکی پۆڵا بەهێزکراو' },
  { id: 7, name: 'پەدی بریکی دواوە هیۆندای ئەکسێنت', category_id: 2, category_name: 'سیستەمی بریک', model: 'Accent 2017-2023', part_number: 'BP-HY-58302', barcode: '8934500203', quantity: 0, buy_price_iqd: 14000, sell_price_iqd: 22000, buy_price_usd: 9.50, sell_price_usd: 15.00, min_stock: 6, location: 'B-02-03', description: 'پەدی تێرمی دواوە - سفر دانە ماوە' },
  { id: 8, name: 'ڕۆنی بریک DOT4 بۆش ئەڵمانی', category_id: 2, category_name: 'سیستەمی بریک', model: 'Universal (گشتی)', part_number: 'BF-BS-004', barcode: '8934500204', quantity: 35, buy_price_iqd: 5000, sell_price_iqd: 8000, buy_price_usd: 3.50, sell_price_usd: 5.50, min_stock: 10, location: 'B-02-04', description: 'قوتوی 1 لیتری پلەی یەک' },

  // بزوێنەر و مەکینە
  { id: 9, name: 'سپارک پلەگ (پلاک) لیزەری NGK', category_id: 3, category_name: 'بزوێنەر و مەکینە', model: 'Toyota / Nissan 4-Cyl', part_number: 'SP-NGK-6994', barcode: '8934500301', quantity: 80, buy_price_iqd: 4000, sell_price_iqd: 7000, buy_price_usd: 2.75, sell_price_usd: 4.75, min_stock: 20, location: 'C-03-01', photo: 'img/products/spark-plug.svg', description: 'پلاکی ئیریدیۆم تەمەن درێژ' },
  { id: 10, name: 'قایشی تایمینگ ئۆپترا و ئاڤیۆ', category_id: 3, category_name: 'بزوێنەر و مەکینە', model: 'Optra / Aveo 1.6', part_number: 'TB-GM-96814', barcode: '8934500302', quantity: 2, buy_price_iqd: 18000, sell_price_iqd: 28000, buy_price_usd: 12.00, sell_price_usd: 19.00, min_stock: 5, location: 'C-03-02', description: 'قایشی سەرەکی مەکینە گەیتس ئەسڵی - کەمە' },
  { id: 11, name: 'پەمپی بەنزینی ناو تانکی کامری', category_id: 3, category_name: 'بزوێنەر و مەکینە', model: 'Camry / Avalon 2012-2017', part_number: 'FP-TY-23220', barcode: '8934500303', quantity: 0, buy_price_iqd: 45000, sell_price_iqd: 65000, buy_price_usd: 30.00, sell_price_usd: 44.00, min_stock: 3, location: 'C-03-03', description: 'پەمپی بەنزین تەواو ئەسڵی - نەماوە' },
  { id: 12, name: 'وەتەر پەمپ نیسان ئاڵتیما', category_id: 3, category_name: 'بزوێنەر و مەکینە', model: 'Altima 2.5L 2013-2019', part_number: 'WP-NS-21010', barcode: '8934500304', quantity: 5, buy_price_iqd: 28000, sell_price_iqd: 42000, buy_price_usd: 19.00, sell_price_usd: 28.50, min_stock: 3, location: 'C-03-04', description: 'وەتەرپەمپی ئاو مەکینە' },

  // سەسپانسیۆن و جامپەر
  { id: 13, name: 'دەبڵ و جامپەری پێشەوە هیۆندای ئیلانترا', category_id: 4, category_name: 'سەسپانسیۆن و جامپەر', model: 'Elantra 2016-2020', part_number: 'SH-HY-54651', barcode: '8934500401', quantity: 1, buy_price_iqd: 42000, sell_price_iqd: 60000, buy_price_usd: 28.00, sell_price_usd: 40.00, min_stock: 4, location: 'D-04-01', description: 'تەنها 1 دانە ماوە لە مەخزەن - ئاگاداری!' },
  { id: 14, name: 'بۆڵبرینی ویلی پێشەوە تۆیۆتا یارس', category_id: 4, category_name: 'سەسپانسیۆن و جامپەر', model: 'Yaris 2015-2021', part_number: 'WB-TY-43560', barcode: '8934500402', quantity: 12, buy_price_iqd: 16000, sell_price_iqd: 25000, buy_price_usd: 11.00, sell_price_usd: 17.00, min_stock: 4, location: 'D-04-02', description: 'بۆڵبرینی ژاپۆنی کۆیۆ' },
  { id: 15, name: 'بۆشەکانی ئەکسل و جۆینت تۆیۆتا', category_id: 4, category_name: 'سەسپانسیۆن و جامپەر', model: 'Corolla / RAV4', part_number: 'BS-TY-48654', barcode: '8934500403', quantity: 24, buy_price_iqd: 6000, sell_price_iqd: 10000, buy_price_usd: 4.00, sell_price_usd: 7.00, min_stock: 8, location: 'D-04-03', description: 'لاستیکی قۆڵەکانی ئەکسل' },

  // کارەبایی و باتری
  { id: 16, name: 'باتری ڤارتا 70 ئەمپێر ئەڵمانی', category_id: 5, category_name: 'کارەبایی و باتری', model: 'European / Asian Standard', part_number: 'BT-VR-70AH', barcode: '8934500501', quantity: 7, buy_price_iqd: 95000, sell_price_iqd: 125000, buy_price_usd: 64.00, sell_price_usd: 84.00, min_stock: 5, location: 'E-05-01', photo: 'img/products/battery.svg', description: 'باتری گەرەنتی ١ ساڵ' },
  { id: 17, name: 'دینەمۆی شەحن تۆیۆتا هایلوکس', category_id: 5, category_name: 'کارەبایی و باتری', model: 'Hilux D-4D / 2.7', part_number: 'AL-TY-27060', barcode: '8934500502', quantity: 0, buy_price_iqd: 11000, sell_price_iqd: 155000, buy_price_usd: 75.00, sell_price_usd: 105.00, min_stock: 2, location: 'E-05-02', description: 'دینەمۆی گەورە - نەماوە لە مەخزەن' },
  { id: 18, name: 'لایتی پێشەوە LED تۆیۆتا پرادۆ', category_id: 5, category_name: 'کارەبایی و باتری', model: 'Prado 2018-2022', part_number: 'HL-PR-81110', barcode: '8934500503', quantity: 4, buy_price_iqd: 180000, sell_price_iqd: 240000, buy_price_usd: 122.00, sell_price_usd: 162.00, min_stock: 2, location: 'E-05-03', description: 'جووت لایتی ئەسڵی زینۆن' },

  // سێرڤس و زەیت
  { id: 19, name: 'زەیتی مەکینە مۆبیڵ وەن 5W30', category_id: 6, category_name: 'سێرڤس و زەیت', model: 'Universal Synthetic', part_number: 'OL-MB-5W30', barcode: '8934500601', quantity: 45, buy_price_iqd: 14000, sell_price_iqd: 20000, buy_price_usd: 9.50, sell_price_usd: 13.50, min_stock: 15, location: 'F-06-01', photo: 'img/products/motor-oil.svg', description: 'قوتوی 1 لیتری فول سینتەتیک' },
  { id: 20, name: 'زەیتی گێڕ تۆیۆتا WS ئەسڵی', category_id: 6, category_name: 'سێرڤس و زەیت', model: 'Toyota Automatic Transmission', part_number: 'TF-TY-08886', barcode: '8934500602', quantity: 3, buy_price_iqd: 17000, sell_price_iqd: 26000, buy_price_usd: 11.50, sell_price_usd: 17.50, min_stock: 10, location: 'F-06-02', description: 'ڕۆنی گێڕی تۆیۆتا - زۆر کەم ماوە!' },

  // گێڕ و کلەچ
  { id: 21, name: 'کلەچ کیت (دیسک و پلێت) نیسان پیکاب', category_id: 7, category_name: 'گێڕ و کلەچ', model: 'Nissan Pickup D22', part_number: 'CK-NS-30001', barcode: '8934500701', quantity: 2, buy_price_iqd: 85000, sell_price_iqd: 120000, buy_price_usd: 58.00, sell_price_usd: 81.00, min_stock: 3, location: 'G-07-01', description: 'کیتێکی تەواو ڤالیۆ فەرەنسی - لە کەمی دایە' },
  { id: 22, name: 'فلایویل تۆیۆتا هایس گاز', category_id: 7, category_name: 'گێڕ و کلەچ', model: 'Hiace 2KD Engine', part_number: 'FW-TY-13405', barcode: '8934500702', quantity: 0, buy_price_iqd: 135000, sell_price_iqd: 180000, buy_price_usd: 92.00, sell_price_usd: 122.00, min_stock: 2, location: 'G-07-02', description: 'فلایویلی مەکینە - تەواوبووە' },

  // ساردکەرەوە و ڕادیاتۆر
  { id: 23, name: 'ڕادیاتۆری ئاو تۆیۆتا کامری', category_id: 8, category_name: 'ساردکەرەوە و ڕادیاتۆر', model: 'Camry 2.5 2018-2023', part_number: 'RD-TY-16400', barcode: '8934500801', quantity: 6, buy_price_iqd: 65000, sell_price_iqd: 92000, buy_price_usd: 44.00, sell_price_usd: 62.00, min_stock: 3, location: 'H-08-01', description: 'ڕادیاتۆری ئەلەمنیۆم دوو لولە' },
  { id: 24, name: 'تێرمۆستات مەکینە هیۆندای سۆناتا', category_id: 8, category_name: 'ساردکەرەوە و ڕادیاتۆر', model: 'Sonata / Optima 2.4', part_number: 'TH-HY-25500', barcode: '8934500802', quantity: 15, buy_price_iqd: 8000, sell_price_iqd: 13000, buy_price_usd: 5.50, sell_price_usd: 9.00, min_stock: 5, location: 'H-08-02', description: 'تێرمۆستاتی پلەی 82C' },

  // بەرهەمە تاقیکارییەکان بە وێنەوە (Experiment Products with Pictures)
  { id: 25, name: 'فلتەری هەوای ئەزموونی کامری', category_id: 1, category_name: 'فلتەرەکان', model: 'Camry 2020-2024', part_number: 'EXP-AF-001', barcode: '8934500901', quantity: 20, buy_price_iqd: 9000, sell_price_iqd: 14000, buy_price_usd: 6.00, sell_price_usd: 9.50, min_stock: 5, location: 'A-02-01', photo: 'img/products/air-filter.svg', description: 'بەرهەمی تاقیکاری بە وێنەوە' },
  { id: 26, name: 'پەد و دیسکی بریکی ئەزموونی', category_id: 2, category_name: 'سیستەمی بریک', model: 'Universal / SUV', part_number: 'EXP-BP-002', barcode: '8934500902', quantity: 12, buy_price_iqd: 25000, sell_price_iqd: 38000, buy_price_usd: 16.50, sell_price_usd: 25.00, min_stock: 4, location: 'B-03-01', photo: 'img/products/brake-pad.svg', description: 'بەرهەمی تاقیکاری بە وێنەوە' },
  { id: 27, name: 'زەیتی مەکینەی ئەزموونی 5W30', category_id: 6, category_name: 'سێرڤس و زەیت', model: 'Full Synthetic 4L', part_number: 'EXP-OL-003', barcode: '8934500903', quantity: 18, buy_price_iqd: 22000, sell_price_iqd: 32000, buy_price_usd: 14.50, sell_price_usd: 21.50, min_stock: 5, location: 'F-07-01', photo: 'img/products/motor-oil.svg', description: 'بەرهەمی تاقیکاری بە وێنەوە' }
];

// Helper functions for Local Storage
function getLocalData(key, defaultData) {
  try {
    const saved = localStorage.getItem('autopart_' + key);
    if (!saved) {
      localStorage.setItem('autopart_' + key, JSON.stringify(defaultData));
      return defaultData;
    }
    const parsed = JSON.parse(saved);
    if (key === 'products' && Array.isArray(parsed) && !localStorage.getItem('autopart_sample_photos_v1')) {
      const sampleById = new Map(INITIAL_PRODUCTS.map(p => [String(p.id), p]));
      let updated = parsed.map(p => {
        const ref = sampleById.get(String(p.id));
        return (ref && ref.photo && !p.photo) ? { ...p, photo: ref.photo } : p;
      });
      for (const exp of INITIAL_PRODUCTS.filter(p => p.id >= 25)) {
        if (!updated.some(p => String(p.id) === String(exp.id))) {
          updated.unshift(exp);
        }
      }
      localStorage.setItem('autopart_products', JSON.stringify(updated));
      localStorage.setItem('autopart_sample_photos_v1', '1');
      return updated;
    }
    return parsed;
  } catch (e) {
    return defaultData;
  }
}

function setLocalData(key, data) {
  try {
    localStorage.setItem('autopart_' + key, JSON.stringify(data));
  } catch (e) {
    console.warn('LocalStorage error:', e);
  }
}

// Transparent Mock API Handler
function handleMockApi(endpoint, method, data) {
  let products = getLocalData('products', INITIAL_PRODUCTS);
  let categories = getLocalData('categories', INITIAL_CATEGORIES);
  let companies = getLocalData('companies', INITIAL_COMPANIES);

  // Parse path and query
  const [path, queryString] = endpoint.split('?');
  const params = new URLSearchParams(queryString || '');

  // 0. Authentication Handler (Mock / Offline fallback)
  if (path === '/auth/login' && method === 'POST') {
    const username = (data && data.username ? data.username.trim() : '');
    const password = (data && data.password ? data.password.trim() : '');
    if (username === 'admin' && password === '1234') {
      const mockUser = { id: 1, username: 'admin', fullName: 'ئەدمینی سەرەکی', role: 'admin' };
      return {
        success: true,
        message: 'چوونەژوورەوە سەرکەوتوو بوو',
        token: 'mock-jwt-token-autopart-2026',
        user: mockUser
      };
    } else {
      return {
        success: false,
        message: 'ناوی بەکارهێنەر یان وشەی نهێنی هەڵەیە!'
      };
    }
  }

  if (path === '/auth/me') {
    return {
      success: true,
      user: { id: 1, username: 'admin', fullName: 'ئەدمینی سەرەکی', role: 'admin' }
    };
  }

  if (path === '/auth/logout') {
    return { success: true, message: 'دەرچوون سەرکەوتوو بوو' };
  }

  // 1. Dashboard Stats
  if (path === '/dashboard/stats') {
    const totalProducts = products.length;
    const totalCategories = categories.length;
    const totalQuantity = products.reduce((sum, p) => sum + (Number(p.quantity) || 0), 0);
    const lowStock = products.filter(p => Number(p.quantity) > 0 && Number(p.quantity) <= Number(p.min_stock)).length;
    const outOfStock = products.filter(p => Number(p.quantity) === 0).length;
    const totalValueIQD = products.reduce((sum, p) => sum + ((Number(p.quantity) || 0) * (Number(p.sell_price_iqd) || 0)), 0);
    const totalValueUSD = products.reduce((sum, p) => sum + ((Number(p.quantity) || 0) * (Number(p.sell_price_usd) || 0)), 0);

    return {
      success: true,
      data: {
        totalProducts,
        totalCategories,
        totalQuantity,
        lowStock,
        outOfStock,
        totalAlerts: lowStock + outOfStock,
        totalValueIQD,
        totalValueUSD
      }
    };
  }

  // 2. Stock Alerts Report
  if (path === '/dashboard/stock-alerts') {
    const alerts = products
      .filter(p => Number(p.quantity) <= Number(p.min_stock))
      .sort((a, b) => Number(a.quantity) - Number(b.quantity));
    return { success: true, data: alerts };
  }

  // 3. Products List & Operations
  if (path === '/products') {
    if (method === 'GET') {
      const search = (params.get('search') || '').toLowerCase().trim();
      const category_id = params.get('category_id');
      const stock_status = params.get('stock_status');
      const page = parseInt(params.get('page') || '1');
      const limit = parseInt(params.get('limit') || '15');

      let filtered = products.filter(p => {
        if (search) {
          const matchName = (p.name || '').toLowerCase().includes(search);
          const matchPart = (p.part_number || '').toLowerCase().includes(search);
          const matchModel = (p.model || '').toLowerCase().includes(search);
          const matchBarcode = (p.barcode || '').toLowerCase().includes(search);
          if (!matchName && !matchPart && !matchModel && !matchBarcode) return false;
        }
        if (category_id && String(p.category_id) !== String(category_id)) return false;
        if (stock_status === 'in_stock' && !(p.quantity > p.min_stock)) return false;
        if (stock_status === 'low_stock' && !(p.quantity > 0 && p.quantity <= p.min_stock)) return false;
        if (stock_status === 'out_of_stock' && p.quantity !== 0) return false;
        return true;
      });

      const total = filtered.length;
      const offset = (page - 1) * limit;
      const paginated = filtered.slice(offset, offset + limit);

      return {
        success: true,
        data: paginated,
        pagination: { total, page, limit, totalPages: Math.ceil(total / limit) }
      };
    }

    if (method === 'POST') {
      const cat = categories.find(c => String(c.id) === String(data.category_id));
      const newProduct = {
        id: Date.now(),
        ...data,
        category_name: cat ? cat.name : 'گشتی'
      };
      products.unshift(newProduct);
      setLocalData('products', products);
      return { success: true, message: 'بەرهەم زیادکرا', data: newProduct };
    }
  }

  // Single Product operations: /products/:id
  const productMatch = path.match(/^\/products\/(\d+)$/);
  if (productMatch) {
    const id = parseInt(productMatch[1]);
    const index = products.findIndex(p => p.id === id);

    if (method === 'GET') {
      return { success: true, data: products[index] || {} };
    }
    if (method === 'PUT') {
      if (index !== -1) {
        const cat = categories.find(c => String(c.id) === String(data.category_id));
        products[index] = { ...products[index], ...data, category_name: cat ? cat.name : products[index].category_name };
        setLocalData('products', products);
      }
      return { success: true, message: 'بەرهەم نوێکرایەوە', data: products[index] };
    }
    if (method === 'DELETE') {
      products = products.filter(p => p.id !== id);
      setLocalData('products', products);
      return { success: true, message: 'بەرهەم سڕایەوە' };
    }
  }

  // 4. Categories: /categories
  if (path === '/categories') {
    if (method === 'GET') {
      const enriched = categories.map(c => ({
        ...c,
        product_count: products.filter(p => String(p.category_id) === String(c.id)).length
      }));
      return { success: true, data: enriched };
    }
    if (method === 'POST') {
      const newCat = { id: Date.now(), ...data, product_count: 0 };
      categories.push(newCat);
      setLocalData('categories', categories);
      return { success: true, message: 'جۆر زیادکرا', data: newCat };
    }
  }

  const categoryMatch = path.match(/^\/categories\/(\d+)$/);
  if (categoryMatch) {
    const id = parseInt(categoryMatch[1]);
    if (method === 'PUT') {
      const idx = categories.findIndex(c => c.id === id);
      if (idx !== -1) {
        categories[idx] = { ...categories[idx], ...data };
        setLocalData('categories', categories);
      }
      return { success: true, message: 'جۆر نوێکرایەوە' };
    }
    if (method === 'DELETE') {
      categories = categories.filter(c => c.id !== id);
      setLocalData('categories', categories);
      return { success: true, message: 'جۆر سڕایەوە' };
    }
  }

  // 5. Companies / Suppliers: /suppliers
  if (path === '/suppliers') {
    if (method === 'GET') {
      return { success: true, data: companies };
    }
    if (method === 'POST') {
      const newCompany = { id: Date.now(), ...data };
      companies.push(newCompany);
      setLocalData('companies', companies);
      return { success: true, message: 'کۆمپانیا زیادکرا', data: newCompany };
    }
  }

  const companyMatch = path.match(/^\/suppliers\/(\d+)$/);
  if (companyMatch) {
    const id = parseInt(companyMatch[1]);
    if (method === 'PUT') {
      const idx = companies.findIndex(c => c.id === id);
      if (idx !== -1) {
        companies[idx] = { ...companies[idx], ...data };
        setLocalData('companies', companies);
      }
      return { success: true, message: 'کۆمپانیا نوێکرایەوە' };
    }
    if (method === 'DELETE') {
      companies = companies.filter(c => c.id !== id);
      setLocalData('companies', companies);
      return { success: true, message: 'کۆمپانیا سڕایەوە' };
    }
  }

  // 6. POS Purchases & Supplier Balances (Offline / Static Fallback)
  if (path === '/pos/purchases') {
    let posPurchases = getLocalData('pos_purchases', []);
    if (method === 'GET') {
      return { success: true, data: posPurchases };
    }
    if (method === 'POST') {
      const items = Array.isArray(data && data.items) ? data.items : [];
      const supplierId = data && data.supplier_id ? Number(data.supplier_id) : null;
      const paidAmount = Number((data && data.paid_amount) || 0);
      const supplier = supplierId ? companies.find(c => Number(c.id) === supplierId) : null;
      const totalAmount = items.reduce((sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unit_cost) || 0), 0);
      if (!items.length || totalAmount <= 0 || paidAmount > totalAmount) {
        return { success: false, message: 'کۆی کڕین دروست نییە یان پارەدان لە کۆی کڕین زیاترە' };
      }

      // Update product stock & buy_price_iqd
      items.forEach(it => {
        const prod = products.find(p => Number(p.id) === Number(it.product_id));
        if (prod) {
          prod.quantity = (Number(prod.quantity) || 0) + (Number(it.quantity) || 0);
          prod.buy_price_iqd = Number(it.unit_cost) || prod.buy_price_iqd || 0;
        }
      });
      setLocalData('products', products);

      const nextId = posPurchases.length ? Math.max(...posPurchases.map(p => Number(p.id) || 0)) + 1 : 1;
      const newPurchase = {
        id: nextId,
        supplier_id: supplierId,
        supplier_name: supplier ? supplier.name : 'بێ کۆمپانیا',
        item_count: items.length,
        items,
        total_amount: totalAmount,
        paid_amount: paidAmount,
        notes: (data && data.notes) || '',
        purchased_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      };
      posPurchases.unshift(newPurchase);
      setLocalData('pos_purchases', posPurchases);
      if (supplier) {
        supplier.last_activity = newPurchase.purchased_at;
        setLocalData('companies', companies);
      }
      return { success: true, data: newPurchase };
    }
  }

  if ((path === '/pos/suppliers/balances' || path === '/pos/suppliers') && method === 'GET') {
    const posPurchases = getLocalData('pos_purchases', []);
    const supPayments = getLocalData('supplier_payments', []);
    const balances = companies.map(c => {
      const cid = Number(c.id);
      const pur = posPurchases.filter(p => Number(p.supplier_id) === cid);
      const pay = supPayments.filter(p => Number(p.supplier_id) === cid);
      const totalPurchased = pur.reduce((s, p) => s + (Number(p.total_amount) || 0), 0);
      const totalPaid = pur.reduce((s, p) => s + (Number(p.paid_amount) || 0), 0) +
        pay.reduce((s, p) => s + (Number(p.amount) || 0), 0);
      const opening = Number(c.opening_balance_iqd || 0);
      const dates = [
        c.last_activity,
        c.created_at,
        ...pur.map(p => p.purchased_at || p.created_at),
        ...pay.map(p => p.paid_at || p.created_at)
      ].filter(Boolean).map(d => new Date(d).getTime()).filter(t => !Number.isNaN(t));
      const lastActivity = dates.length ? new Date(Math.max(...dates)).toISOString() : new Date().toISOString();
      return {
        id: c.id,
        name: c.name,
        phone: c.phone || '',
        total_purchased: totalPurchased,
        total_paid: totalPaid,
        balance: opening + totalPurchased - totalPaid,
        last_activity: lastActivity
      };
    });
    return { success: true, data: balances };
  }

  const supPayMatch = path.match(/^\/pos\/suppliers\/(\d+)\/payments$/);
  if (supPayMatch && method === 'POST') {
    const sid = Number(supPayMatch[1]);
    const nowIso = new Date().toISOString();
    const supPayments = getLocalData('supplier_payments', []);
    supPayments.unshift({
      id: Date.now(),
      supplier_id: sid,
      amount: Number((data && data.amount) || 0),
      notes: (data && data.notes) || '',
      paid_at: nowIso,
      created_at: nowIso
    });
    setLocalData('supplier_payments', supPayments);
    const sup = companies.find(c => Number(c.id) === sid);
    if (sup) {
      sup.last_activity = nowIso;
      setLocalData('companies', companies);
    }
    return { success: true, message: 'پارەدانی کۆمپانیا تۆمارکرا' };
  }

  return { success: true, data: [] };
}

// ---- Initialize ----
document.addEventListener('DOMContentLoaded', () => {
  updateDate();
  const isAuthenticated = checkAuthState();
  if (isAuthenticated) {
    initExchangeRate();
    loadDashboard();
    loadCategoriesDropdown();
    if (typeof loadPosSettings === 'function') loadPosSettings();
  }
});

// ---- Date Display ----
function updateDate() {
  const el = document.getElementById('currentDate');
  if (!el) return;
  const now = new Date();
  const lang = typeof window.getAppLanguage === 'function'
    ? window.getAppLanguage()
    : (localStorage.getItem('autopart-lang') || 'ku');

  if (lang === 'ku') {
    const kuDays = ['یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی', 'شەممە'];
    const kuMonths = [
      'کانوونی دووەم', 'شوبات', 'ئازار', 'نیسان', 'ئایار', 'حوزەیران',
      'تەمموز', 'ئاب', 'ئەیلوول', 'تشرینی یەکەم', 'تشرینی دووەم', 'کانوونی یەکەم'
    ];
    const h24 = now.getHours();
    const h12 = h24 % 12 || 12;
    const min = String(now.getMinutes()).padStart(2, '0');
    const period = h24 < 12 ? 'پ.ن' : 'د.ن';
    el.textContent = `${kuDays[now.getDay()]}، ${now.getDate()} ${kuMonths[now.getMonth()]} ${now.getFullYear()} - ${String(h12).padStart(2, '0')}:${min} ${period}`;
    return;
  }

  const options = {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  };
  const locale = lang === 'en' ? 'en-US' : 'ar-IQ';
  el.textContent = now.toLocaleDateString(locale, options);
}
setInterval(updateDate, 60000);

// ---- Page Navigation ----
function switchPage(page) {
  if (page !== 'product-create') restoreProductModalToBody();
  document.querySelectorAll('.page-section').forEach(el => el.style.display = 'none');
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) {
    pageEl.style.display = 'block';
    pageEl.classList.remove('page-smooth-enter');
    void pageEl.offsetWidth;
    pageEl.classList.add('page-smooth-enter');
  }
  const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');

  const titles = {
    dashboard:            '📊 داشبۆرد',
    products:             '📋 لیستی کاڵاکان',
    'product-create':     '📦 ناساندنی کاڵای نوێ',
    expiry:               '⏳ بەرهەمە بەسەرچووەکان',
    categories:           '📁 جۆرەکان',
    suppliers:            '🏢 کۆمپانیاکان',
    sales:                '💰 کاڵا فرۆشتن',
    'pos-sell':           'کاڵا فرۆشتن',
    customers:            '👥 کڕیار و قەرز',
    purchases:            '📥 کڕینی کاڵا',
    expenses:             '💸 پارە سەرفکردن',
    returns:              '↩️ گەڕاندنەوە',
    cash:                 '🧾 ڕاپۆرتی کاش',
    settings:             '⚙️ ڕێکخستنەکان',
    'sales-invoices':     '🧾 وەسڵە فرۆشراوەکان',
    'cashier-handover':   '🪙 پارەوەرگرتن لە کاشێر',
    'damaged':            '❌ بەهەدەردراوەکان',
    'shelf-tags':         '🏷️ نرخ بۆ سەر ڕەفە',
    'barcode':            '📊 دروستکردنی بارکۆد',
    'purchase-invoices':  '📑 وەسڵەکڕدراوەکان',
    'company-debts':      '💵 قەرزی کۆمپانیاکان',
    'debtors-list':       '👥 لیستی قەرزدارەکان',
    'debt-collection':    '💳 وەرگرتنەوەی قەرز',
    'installment-alerts': '⚠️ ئاگاداری قیست',
    'installment-dash':   '📒 داشبۆردی قیست',
    'installment-report': '📈 ڕاپۆرتی قیست',
    'safe':               '🏦 قاسە',
    'profits':            '📊 قازانجەکان',
    'low-stock':          '📉 کاڵا کەمبووەکان',
    'sales-audit':        '🥧 جۆردی فرۆشراوەکان',
    'cash-statement':     '🏛️ کەشف حساب پارە',
    'customer-statement': '👤 کەشف حساب کریار',
    'purchase-statement': '🛒 کەشف حساب کرین',
    'purchase-audit':     '📊 جەردی کڕدراوەکان',
    'money-report':       '💰 ڕاپۆرتی پارە',
    'stocktaking':        '📋 جەردکردن',
    'system-users':       '⚙️ بەکارهێنەری سیستم',
    'backup':             '💾 پاشەکەوتی داتاکان'
  };

  // Sync SAFE POS top tabs
  document.querySelectorAll('.safe-pos-tab').forEach(tab => {
    tab.classList.toggle('active', tab.getAttribute('data-tab') === page);
  });
  if (page === 'dashboard') {
    const mainTab = document.querySelector('.safe-pos-tab[data-tab="main"]');
    if (mainTab) mainTab.classList.add('active');
  }

  const titleEl = document.getElementById('pageTitle');
  if (titleEl) {
    const rawTitle = titles[page] || page;
    titleEl.textContent = typeof window.t === 'function' ? window.t(rawTitle) : rawTitle;
  }

  if (typeof triggerSectionLoader === 'function') {
    triggerSectionLoader(page);
  }

  if (page === 'dashboard') loadDashboard();
  else if (page === 'products') loadProducts();
  else if (page === 'categories') loadCategories();
  else if (page === 'suppliers') loadSuppliers();
  else if (page === 'sales' && typeof initSalesPage === 'function') initSalesPage();
  else if (page === 'pos-sell') {
    setTimeout(() => { document.getElementById('posSellSearchInput')?.focus(); }, 60);
  }
  else if (page === 'expiry' && typeof loadExpiringProducts === 'function') loadExpiringProducts();
  else if (typeof loadPosPageData === 'function') loadPosPageData(page);
}

function openReportsPage() {
  switchPage('dashboard');
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.querySelector('.nav-item[data-page="reports"]').classList.add('active');
  document.getElementById('pageTitle').textContent = '📑 ڕاپۆرتەکان';
  openDashboardReport('products');
}

// ---- API Helper with transparent Mock Fallback ----
async function apiCall(endpoint, method = 'GET', data = null) {
  try {
    const headers = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('autopart_auth_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const options = {
      method,
      headers
    };
    if (data) options.body = JSON.stringify(data);
    
    const response = await fetch(`${API_BASE}${endpoint}`, options);
    if (!response.ok) {
      if (response.status === 401 && !endpoint.startsWith('/auth/')) {
        handleLogout(false);
      }
      if (endpoint.startsWith('/auth/')) {
        const result = await response.json().catch(() => ({}));
        return { success: false, message: result.message || 'هەڵەیەک ڕوویدا!' };
      }
      return handleMockApi(endpoint, method, data);
    }
    const json = await response.json();
    if (!json.success && !endpoint.startsWith('/auth/')) {
      return handleMockApi(endpoint, method, data);
    }
    return json;
  } catch (err) {
    return handleMockApi(endpoint, method, data);
  }
}

// ---- Format Numbers ----
function formatNumber(num) {
  return Number(num || 0).toLocaleString('en-US');
}

function formatPrice(num) {
  return Number(num || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function formatPriceUSD(num) {
  return '$' + Number(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ---- Toast Notifications ----
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${icons[type] || ''}</span><span>${message}</span>`;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-30px)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ---- Modal Controls ----
function openModal(id) {
  document.getElementById(id).classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (id === 'productModal' && modal.classList.contains('product-inline-form')) {
    stopProductPhotoCamera();
    openProductListPage();
    return;
  }
  if (id === 'barcodeScannerModal' && typeof stopBarcodeScanner === 'function') stopBarcodeScanner();
  if (id === 'productModal') stopProductPhotoCamera();
  modal.classList.remove('active');
  document.body.style.overflow = '';
}

// Close modals on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal(overlay.id);
  });
});

document.addEventListener('click', (event) => {
  const topbarUser = document.getElementById('topbarUser');
  if (topbarUser && !topbarUser.contains(event.target)) closeAccountMenu();
});

// Close modals on Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeAccountMenu();
    document.querySelectorAll('.modal-overlay.active').forEach(m => closeModal(m.id));
  }
});

// ===========================
// DASHBOARD
// ===========================
async function loadDashboard() {
  try {
    const [result, alertsResult, categoriesResult] = await Promise.all([
      apiCall('/dashboard/stats'),
      apiCall('/dashboard/stock-alerts'),
      apiCall('/categories')
    ]);
    const d = result.data;
    const totalAlerts = d.totalAlerts || ((d.lowStock || 0) + (d.outOfStock || 0));
    const statUpdates = {
      statTotalProducts: formatNumber(d.totalProducts),
      statTotalCategories: formatNumber(d.totalCategories),
      statStockAlerts: formatNumber(totalAlerts),
      statLowStock: formatNumber(d.lowStock),
      statOutOfStock: formatNumber(d.outOfStock),
      statTotalQuantity: formatNumber(d.totalQuantity),
      statTotalValueIQD: formatPrice(d.totalValueIQD) + ' IQD',
      statTotalValueUSD: formatPriceUSD(d.totalValueUSD)
    };
    Object.entries(statUpdates).forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    });

    cachedStockAlerts = alertsResult.data || [];
    renderCategoryOverview(categoriesResult.data || []);
    renderDashboardAlertPreview(cachedStockAlerts);
  } catch (err) {
    console.error('Dashboard load error:', err);
  }
}

function renderCategoryOverview(categories) {
  const container = document.getElementById('categoryBars');
  if (!container) return;
  if (!categories.length) {
    container.innerHTML = '<div class="dashboard-empty">هیچ جۆرێک نییە</div>';
    return;
  }

  const maxCount = Math.max(...categories.map(c => Number(c.product_count) || 0), 1);
  container.innerHTML = categories.map(c => {
    const count = Number(c.product_count) || 0;
    const width = Math.max((count / maxCount) * 100, count ? 8 : 0);
    return `
      <div class="category-bar-item">
        <div class="category-bar-label"><span>${escapeHtml(c.name)}</span><strong>${formatNumber(count)}</strong></div>
        <div class="category-bar-track"><div class="category-bar-fill" style="width:${width}%"></div></div>
      </div>`;
  }).join('');
}

function renderDashboardAlertPreview(items) {
  const tbody = document.getElementById('dashboardAlertPreviewBody');
  if (!tbody) return;
  if (!items.length) {
    tbody.innerHTML = `<tr><td colspan="5">${typeof dsStateHtml === 'function' ? dsStateHtml({ type: 'success', icon: 'check-circle-2', title: 'هەموو کاڵاکان تەواون', message: 'هیچ ئاگاداریەکی ستۆک نییە' }) : '🎉 هیچ ئاگاداریەکی ستۆک نییە'}</td></tr>`;
    return;
  }

  tbody.innerHTML = items.slice(0, 5).map(p => {
    const isOut = Number(p.quantity) === 0;
    const status = isOut
      ? '<span class="badge badge-danger"><i data-lucide="x-circle"></i> نەماوە</span>'
      : '<span class="badge badge-warning"><i data-lucide="alert-triangle"></i> لە کەمی دایە</span>';
    return `
      <tr>
        <td><strong>${escapeHtml(p.name)}</strong></td>
        <td>${escapeHtml(p.category_name || '-')}</td>
        <td class="tabular-nums">${formatNumber(p.quantity)} دانە</td>
        <td class="tabular-nums">${formatNumber(p.min_stock)} دانە</td>
        <td>${status}</td>
      </tr>`;
  }).join('');
}

async function openInlineStockAlertReport() {
  await openDashboardReport('stock');
}

let currentDashboardReport = 'stock';

async function openDashboardReport(type = 'stock') {
  currentDashboardReport = type;
  document.querySelectorAll('.dashboard-report-btn').forEach(btn => btn.classList.remove('active'));
  const reportButton = document.getElementById(`reportBtn${type.charAt(0).toUpperCase() + type.slice(1)}`);
  if (reportButton) reportButton.classList.add('active');

  try {
    document.getElementById('dashboardStockReport').style.display = 'block';

    if (type === 'stock') {
      const result = await apiCall('/dashboard/stock-alerts');
      cachedStockAlerts = result.data || [];
      const outCount = cachedStockAlerts.filter(p => Number(p.quantity) === 0).length;
      const lowCount = cachedStockAlerts.filter(p => Number(p.quantity) > 0 && Number(p.quantity) <= Number(p.min_stock)).length;
      document.getElementById('dashboardReportTitle').textContent = '📑 ئاگاداری کەمی و نەماوی ستۆک';
      document.getElementById('dashboardReportBanner').style.display = 'flex';
      document.getElementById('dashboardStockFilters').style.display = 'flex';
      document.getElementById('inlineAlertCountAll').textContent = cachedStockAlerts.length;
      document.getElementById('inlineAlertCountOut').textContent = outCount;
      document.getElementById('inlineAlertCountLow').textContent = lowCount;
      filterInlineAlertReport('all');
    } else if (type === 'products') {
      const result = await apiCall('/products?limit=1000');
      document.getElementById('dashboardReportTitle').textContent = '📦 راپۆرتی هەموو بەرهەمەکان';
      document.getElementById('dashboardReportBanner').style.display = 'none';
      document.getElementById('dashboardStockFilters').style.display = 'none';
      renderProductsReport(result.data || []);
    } else if (type === 'quantity') {
      const result = await apiCall('/products?limit=1000');
      document.getElementById('dashboardReportTitle').textContent = '🔢 راپۆرتی کۆی دانەی بەرهەمەکان';
      document.getElementById('dashboardReportBanner').style.display = 'none';
      document.getElementById('dashboardStockFilters').style.display = 'none';
      renderQuantityReport(result.data || []);
    } else if (type === 'categories') {
      const result = await apiCall('/categories');
      document.getElementById('dashboardReportTitle').textContent = '📁 راپۆرتی هەموو جۆرەکان';
      document.getElementById('dashboardReportBanner').style.display = 'none';
      document.getElementById('dashboardStockFilters').style.display = 'none';
      renderCategoriesReport(result.data || []);
    } else if (type === 'suppliers') {
      const result = await apiCall('/suppliers');
      document.getElementById('dashboardReportTitle').textContent = '🏢 راپۆرتی هەموو کۆمپانیاکان';
      document.getElementById('dashboardReportBanner').style.display = 'none';
      document.getElementById('dashboardStockFilters').style.display = 'none';
      renderSuppliersReport(result.data || []);
    }

    setTimeout(() => document.getElementById('dashboardStockReport').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  } catch (err) {
    showToast('هەڵە لە بارکردنی ڕاپۆرت', 'error');
  }
}

function closeInlineStockAlertReport() {
  document.getElementById('dashboardStockReport').style.display = 'none';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function filterInlineAlertReport(type) {
  document.querySelectorAll('.dashboard-inline-report .alert-filter-btn').forEach(btn => btn.classList.remove('active'));
  const activeId = type === 'out' ? 'inlineBtnAlertOut' : type === 'low' ? 'inlineBtnAlertLow' : 'inlineBtnAlertAll';
  document.getElementById(activeId).classList.add('active');

  let list = cachedStockAlerts;
  if (type === 'out') list = cachedStockAlerts.filter(p => Number(p.quantity) === 0);
  if (type === 'low') list = cachedStockAlerts.filter(p => Number(p.quantity) > 0 && Number(p.quantity) <= Number(p.min_stock));
  renderInlineStockAlertTable(list);
}

function renderInlineStockAlertTable(items) {
  const tbody = document.getElementById('inlineStockAlertTableBody');
  document.querySelector('#inlineStockAlertTable thead').innerHTML = `
    <tr>
      <th>#</th><th>بەرهەم</th><th>ژمارەی پارچە</th><th>جۆر</th>
      <th>ماوە لە ستۆک</th><th>کەمترین ستۆک</th><th>دۆخ</th>
      <th>نرخی کڕین</th><th>شوێن</th><th>کردار</th>
    </tr>`;
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="10" class="dashboard-empty">🎉 هیچ بەرهەمێک لەم دۆخەدا نییە</td></tr>';
    return;
  }

  tbody.innerHTML = items.map((p, index) => {
    const isOut = Number(p.quantity) === 0;
    const status = isOut
      ? '<span class="badge badge-danger">🚫 نەماوە</span>'
      : '<span class="badge badge-warning">⚠️ لە کەمی دایە</span>';
    return `
      <tr>
        <td>${index + 1}</td>
        <td><strong>${escapeHtml(p.name)}</strong><br><small>${escapeHtml(p.model || '')}</small></td>
        <td style="direction:ltr;text-align:right">${escapeHtml(p.part_number || p.barcode || '-')}</td>
        <td>${escapeHtml(p.category_name || '-')}</td>
        <td><strong style="color:${isOut ? 'var(--danger)' : 'var(--warning-dark)'}">${formatNumber(p.quantity)} دانە</strong></td>
        <td>${formatNumber(p.min_stock)} دانە</td>
        <td>${status}</td>
        <td>${formatPrice(p.buy_price_iqd)} IQD</td>
        <td>${escapeHtml(p.location || '-')}</td>
        <td><button class="btn btn-primary btn-sm" onclick="editProduct(${p.id})">✏️ نوێکردنەوە</button></td>
      </tr>`;
  }).join('');
}

function renderProductsReport(items) {
  document.querySelector('#inlineStockAlertTable thead').innerHTML = `
    <tr>
      <th>#</th><th>بەرهەم</th><th>جۆر</th><th>مۆدێل</th><th>ژمارەی پارچە</th>
      <th>دانە</th><th>نرخی کڕین (IQD)</th><th>نرخی فرۆشتن (IQD)</th>
      <th>نرخی کڕین ($)</th><th>نرخی فرۆشتن ($)</th><th>شوێن</th>
    </tr>`;
  const tbody = document.getElementById('inlineStockAlertTableBody');
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="11" class="dashboard-empty">هیچ بەرهەمێک نەدۆزرایەوە</td></tr>';
    return;
  }
  tbody.innerHTML = items.map((p, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><strong>${escapeHtml(p.name)}</strong></td>
      <td>${escapeHtml(p.category_name || '-')}</td>
      <td>${escapeHtml(p.model || '-')}</td>
      <td style="direction:ltr;text-align:right">${escapeHtml(p.part_number || p.barcode || '-')}</td>
      <td><strong>${formatNumber(p.quantity)} دانە</strong></td>
      <td>${formatPrice(p.buy_price_iqd)} IQD</td>
      <td>${formatPrice(p.sell_price_iqd)} IQD</td>
      <td>${formatPriceUSD(p.buy_price_usd)}</td>
      <td>${formatPriceUSD(p.sell_price_usd)}</td>
      <td>${escapeHtml(p.location || '-')}</td>
    </tr>`).join('');
}

function renderQuantityReport(items) {
  document.querySelector('#inlineStockAlertTable thead').innerHTML = `
    <tr>
      <th>#</th><th>بەرهەم</th><th>جۆر</th><th>مۆدێل</th>
      <th>کۆی دانە</th><th>کەمترین ستۆک</th><th>دۆخ</th>
    </tr>`;
  const tbody = document.getElementById('inlineStockAlertTableBody');
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="dashboard-empty">هیچ بەرهەمێک نەدۆزرایەوە</td></tr>';
    return;
  }

  const sortedItems = [...items].sort((a, b) => Number(b.quantity) - Number(a.quantity));
  tbody.innerHTML = sortedItems.map((p, i) => {
    const quantity = Number(p.quantity) || 0;
    const minStock = Number(p.min_stock) || 0;
    const status = quantity === 0
      ? '<span class="badge badge-danger">🚫 نەماوە</span>'
      : quantity <= minStock
        ? '<span class="badge badge-warning">⚠️ لە کەمی دایە</span>'
        : '<span class="badge badge-success">✅ ستۆکی هەبەندە</span>';
    return `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${escapeHtml(p.name)}</strong></td>
        <td>${escapeHtml(p.category_name || '-')}</td>
        <td>${escapeHtml(p.model || '-')}</td>
        <td><strong>${formatNumber(quantity)} دانە</strong></td>
        <td>${formatNumber(minStock)} دانە</td>
        <td>${status}</td>
      </tr>`;
  }).join('');
}

function renderCategoriesReport(items) {
  document.querySelector('#inlineStockAlertTable thead').innerHTML = `
    <tr><th>#</th><th>ناوی جۆر</th><th>وەسف</th><th>ژمارەی بەرهەم</th></tr>`;
  const tbody = document.getElementById('inlineStockAlertTableBody');
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="dashboard-empty">هیچ جۆرێک نەدۆزرایەوە</td></tr>';
    return;
  }
  tbody.innerHTML = items.map((c, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><strong>${escapeHtml(c.name)}</strong></td>
      <td>${escapeHtml(c.description || '-')}</td>
      <td>${formatNumber(c.product_count)} بەرهەم</td>
    </tr>`).join('');
}

function renderSuppliersReport(items) {
  document.querySelector('#inlineStockAlertTable thead').innerHTML = `
    <tr><th>#</th><th>ناوی کۆمپانیا</th><th>مۆبایل</th><th>ناونیشان</th></tr>`;
  const tbody = document.getElementById('inlineStockAlertTableBody');
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="dashboard-empty">هیچ کۆمپانیایەک نەدۆزرایەوە</td></tr>';
    return;
  }
  tbody.innerHTML = items.map((c, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><strong>${escapeHtml(c.name)}</strong></td>
      <td style="direction:ltr;text-align:right">${escapeHtml(c.phone || '-')}</td>
      <td>${escapeHtml(c.address || '-')}</td>
    </tr>`).join('');
}

function printDashboardReport() {
  const printTitle = document.getElementById('dashboardReportTitle');
  const printReportTitle = document.getElementById('printReportTitle');
  const printReportDate = document.getElementById('printReportDate');
  if (printReportTitle) printReportTitle.textContent = printTitle ? printTitle.textContent : 'ڕاپۆرت';
  if (printReportDate) {
    printReportDate.textContent = 'بەروار: ' + new Intl.DateTimeFormat('ku', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date());
  }
  document.body.classList.add('printing-dashboard-report');
  window.print();
  setTimeout(() => document.body.classList.remove('printing-dashboard-report'), 500);
}

// ===========================
// STOCK ALERT REPORT
// ===========================
async function openStockAlertReportModal(filter = 'all') {
  try {
    const result = await apiCall('/dashboard/stock-alerts');
    cachedStockAlerts = result.data || [];
    
    const outCount = cachedStockAlerts.filter(p => Number(p.quantity) === 0).length;
    const lowCount = cachedStockAlerts.filter(p => Number(p.quantity) > 0 && Number(p.quantity) <= Number(p.min_stock)).length;
    
    document.getElementById('alertCountAll').textContent = cachedStockAlerts.length;
    document.getElementById('alertCountOut').textContent = outCount;
    document.getElementById('alertCountLow').textContent = lowCount;
    
    filterAlertReport(filter);
    openModal('stockAlertModal');
  } catch (err) {
    showToast('هەڵە لە بارکردنی ڕاپۆرتی ئاگادارییەکان', 'error');
  }
}

function filterAlertReport(type) {
  currentAlertFilter = type;
  
  document.querySelectorAll('.alert-filter-btn').forEach(btn => btn.classList.remove('active'));
  if (type === 'all') document.getElementById('btnAlertAll').classList.add('active');
  else if (type === 'out') document.getElementById('btnAlertOut').classList.add('active');
  else if (type === 'low') document.getElementById('btnAlertLow').classList.add('active');
  
  let list = cachedStockAlerts;
  if (type === 'out') {
    list = cachedStockAlerts.filter(p => Number(p.quantity) === 0);
  } else if (type === 'low') {
    list = cachedStockAlerts.filter(p => Number(p.quantity) > 0 && Number(p.quantity) <= Number(p.min_stock));
  }
  
  renderStockAlertTable(list);
}

function renderStockAlertTable(items) {
  const tbody = document.getElementById('stockAlertTableBody');
  
  if (!items || items.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" style="text-align:center;padding:36px">
          <div style="font-size:36px;margin-bottom:8px">🎉</div>
          <h4 style="color:var(--secondary);font-size:16px">مەخزەن لە دۆخێکی زۆر باشدایە!</h4>
          <p style="color:var(--text-light);font-size:13px">هیچ بەرهەمێک لەم بەشەدا نییە کە پێویستی بە ئاگاداری بێت.</p>
        </td>
      </tr>`;
    return;
  }
  
  tbody.innerHTML = items.map((p, i) => {
    const isOut = Number(p.quantity) === 0;
    const badge = isOut
      ? '<span class="badge badge-danger">🚫 نەماوە (ستۆک سفرە)</span>'
      : `<span class="badge badge-warning">⚠️ لە کەمی دایە (${p.quantity} ماوە)</span>`;
      
    const quantityStyle = isOut 
      ? 'color:var(--danger);font-weight:800;font-size:15px'
      : 'color:var(--warning-dark);font-weight:800;font-size:15px';
      
    return `
      <tr style="${isOut ? 'background:rgba(234,67,53,0.05)' : ''}">
        <td style="font-weight:600;color:var(--text-lighter)">${i + 1}</td>
        <td>
          <div class="product-name-cell">
            <div class="product-thumb" style="${isOut ? 'background:#fce8e6;color:var(--danger)' : ''}">
              ${isOut ? '🚫' : '⚠️'}
            </div>
            <div class="product-info">
              <div class="product-name" style="font-weight:700">${escapeHtml(p.name)}</div>
              <div class="product-part-num">${escapeHtml(p.model || '')}</div>
            </div>
          </div>
        </td>
        <td style="font-family:Consolas,monospace;direction:ltr;text-align:right">${escapeHtml(p.part_number || p.barcode || '-')}</td>
        <td><span class="badge badge-info">${escapeHtml(p.category_name || '-')}</span></td>
        <td><span style="${quantityStyle}">${formatNumber(p.quantity)} دانە</span></td>
        <td style="font-weight:600">${formatNumber(p.min_stock)} دانە</td>
        <td>${badge}</td>
        <td><div class="price price-iqd">${formatPrice(p.buy_price_iqd)} IQD</div></td>
        <td style="font-family:Consolas,monospace">${escapeHtml(p.location || '-')}</td>
        <td>
          <button class="btn btn-primary btn-sm" onclick="closeModal('stockAlertModal'); editProduct(${p.id})" title="نوێکردنەوەی ستۆک">
            ✏️ زیادکردنی ستۆک
          </button>
        </td>
      </tr>`;
  }).join('');
}

function printStockAlertReport() {
  window.print();
}

// ===========================
// EXPORT FUNCTIONS (بەشی جاپکردن)
// ===========================

function exportToCSV(data, filename, columns) {
  if (!data || !data.length) {
    showToast('هیچ داتاکانی نەماوە بۆ جاپکردن', 'warning');
    return;
  }

  const headers = columns.map(c => c.label);
  const rows = data.map(item => columns.map(c => {
    let val = item[c.key] !== undefined && item[c.key] !== null ? String(item[c.key]) : '';
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      val = '"' + val.replace(/"/g, '""') + '"';
    }
    return val;
  }));

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast(`داتاکانی ${filename} جاپکران و دانەدرا`, 'success');
}

async function exportProducts() {
  try {
    const result = await apiCall('/products?limit=10000');
    const products = result.data || [];
    const columns = [
      { key: 'name', label: 'بەرهەم' },
      { key: 'category_name', label: 'جۆر' },
      { key: 'model', label: 'مۆدێل' },
      { key: 'part_number', label: 'ژمارەی پارچە' },
      { key: 'barcode', label: 'بارکۆد' },
      { key: 'quantity', label: 'دانە' },
      { key: 'min_stock', label: 'کەمترین ستۆک' },
      { key: 'buy_price_iqd', label: 'نرخی کڕین (IQD)' },
      { key: 'sell_price_iqd', label: 'نرخی فرۆشتن (IQD)' },
      { key: 'sell_price_usd', label: 'نرخی فرۆشتن ($)' },
      { key: 'location', label: 'شوێن' },
      { key: 'description', label: 'وەسف' }
    ];
    const date = new Date().toLocaleDateString('ku-IQ').replace(/\//g, '-');
    exportToCSV(products, `autopart_products_${date}.csv`, columns);
  } catch (err) {
    showToast('هەڵە لە جاپکردنی بەرهەمەکان', 'error');
  }
}

async function exportCategories() {
  try {
    const result = await apiCall('/categories');
    const categories = result.data || [];
    const columns = [
      { key: 'name', label: 'ناوی جۆر' },
      { key: 'description', label: 'وەسف' },
      { key: 'product_count', label: 'ژمارەی بەرهەم' }
    ];
    const date = new Date().toLocaleDateString('ku-IQ').replace(/\//g, '-');
    exportToCSV(categories, `autopart_categories_${date}.csv`, columns);
  } catch (err) {
    showToast('هەڵە لە جاپکردنی جۆرەکان', 'error');
  }
}

async function exportSuppliers() {
  try {
    const result = await apiCall('/suppliers');
    const suppliers = result.data || [];
    const columns = [
      { key: 'name', label: 'ناوی کۆمپانیا' },
      { key: 'phone', label: 'مۆبایل' },
      { key: 'address', label: 'ناونیشان' }
    ];
    const date = new Date().toLocaleDateString('ku-IQ').replace(/\//g, '-');
    exportToCSV(suppliers, `autopart_suppliers_${date}.csv`, columns);
  } catch (err) {
    showToast('هەڵە لە جاپکردنی کۆمپانیاکان', 'error');
  }
}

// ===========================
// PRODUCTS
// ===========================
async function loadProducts(page = 1) {
  currentPage = page;
  const search = document.getElementById('searchInput').value;
  const category_id = document.getElementById('filterCategory').value;
  const stock_status = document.getElementById('filterStock').value;
  const car_make = document.getElementById('filterCarMake')?.value?.trim() || '';
  const car_model = document.getElementById('filterCarModel')?.value?.trim() || '';
  const car_year = document.getElementById('filterCarYear')?.value?.trim() || '';

  const params = new URLSearchParams({
    search, category_id, stock_status,
    car_make, car_model, car_year,
    page, limit: 15,
    sort_by: 'created_at', sort_order: 'DESC'
  });

  try {
    const [result, allRes] = await Promise.all([
      apiCall(`/products?${params}`),
      apiCall('/products?limit=10000').catch(() => null)
    ]);
    if (allRes && Array.isArray(allRes.data)) {
      window._allProductsCache = allRes.data;
    } else if (Array.isArray(result.data)) {
      window._allProductsCache = result.data;
    }
    loadCarFitSuggestions();
    renderProductsTable(result.data, result.pagination);
  } catch (err) {
    showToast('هەڵە لە بارکردنی بەرهەمەکان', 'error');
  }
}

function renderProductsTable(products, pagination) {
  const tbody = document.getElementById('productsTableBody');
  
  if (!products || products.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="10">
        <div class="empty-state">
          <div class="empty-icon">📦</div>
          <h3>هیچ بەرهەمێک نەدۆزرایەوە</h3>
          <p>فلتەرەکان بگۆڕە یان بەرهەمی نوێ زیاد بکە</p>
        </div>
      </td></tr>`;
    document.getElementById('paginationContainer').innerHTML = '';
    return;
  }

  let html = '';
  const startNum = (pagination.page - 1) * pagination.limit;
  
  products.forEach((p, i) => {
    const isOut = Number(p.quantity) === 0;
    const isLow = Number(p.quantity) > 0 && Number(p.quantity) <= Number(p.min_stock);
    const catalog = window._allProductsCache || products;
    const alts = (isOut || isLow) ? findAlternativeProducts(p, catalog) : [];
    const altBtn = alts.length
      ? `<button type="button" class="alt-find-badge-btn" onclick="openAlternativePartsModal(${p.id})" title="پیشاندانی جێگرەوەی بەردەست">🔄 ${alts.length} جێگرەوە</button>`
      : '';
    const stockBadge = isOut
      ? `<span class="badge badge-danger">🚫 نەماوە</span>${altBtn}`
      : isLow
        ? `<span class="badge badge-warning">⚠️ ${formatNumber(p.quantity)} کەمە</span>${altBtn}`
        : `<span class="badge badge-success">✅ ${formatNumber(p.quantity)}</span>`;

    html += `
      <tr>
        <td style="color:var(--text-lighter);font-weight:600">${startNum + i + 1}</td>
        <td>
          <div class="product-name-cell">
            <div class="product-thumb">${p.photo ? `<img src="${escapeHtml(p.photo)}" alt="" onclick="openPhotoZoom('${escapeHtml(p.photo)}', '${escapeHtml(p.name).replace(/'/g, "\\'")}')" title="کلیک بکە بۆ گەورەکردن" style="width:100%;height:100%;object-fit:cover;border-radius:8px;cursor:zoom-in">` : '⚙️'}</div>
            <div class="product-info">
              <div class="product-name">${escapeHtml(p.name)}</div>
              <div class="product-part-num">${escapeHtml(p.part_number || '-')}</div>
            </div>
          </div>
        </td>
        <td><span class="badge badge-info">${escapeHtml(p.category_name || '-')}</span></td>
        <td>
          <div>${escapeHtml(p.model || '-')}</div>
          ${Array.isArray(p.cars) && p.cars.length ? `<div class="car-fit-badges">${p.cars.slice(0, 3).map(c => `<span class="car-fit-chip">🚗 ${escapeHtml(formatCarFitLabel(c))}</span>`).join('')}${p.cars.length > 3 ? `<span class="car-fit-chip">+${p.cars.length - 3}</span>` : ''}</div>` : ''}
        </td>
        <td>${stockBadge}</td>
        <td><div class="price-badge-iqd">${formatPrice(p.buy_price_iqd)} د.ع</div></td>
        <td><div class="price-badge-iqd" style="background:#ecfdf5;color:#047857;border-color:#a7f3d0">${formatPrice(p.sell_price_iqd)} د.ع</div></td>
        <td><div class="price-badge-usd">${formatPriceUSD(p.sell_price_usd)}</div></td>
        <td><span class="location-badge">📍 ${escapeHtml(p.location || '-')}</span></td>
        <td>
          <div class="btn-group">
            <button class="btn btn-primary btn-icon btn-sm" onclick="editProduct(${p.id})" title="دەستکاریکردن">✏️</button>
            <button class="btn btn-success btn-icon btn-sm" onclick="showQRCode(${p.id}, \`${escapeHtml(p.name)}\`, \`${escapeHtml(p.part_number || '')}\`)" title="QR کۆد">📱</button>
            <button class="btn btn-danger btn-icon btn-sm" onclick="deleteProduct(${p.id}, '${escapeHtml(p.name)}')" title="سڕینەوە">🗑️</button>
          </div>
        </td>
      </tr>`;
  });

  tbody.innerHTML = html;
  renderPagination(pagination);
}

function renderPagination(pagination) {
  const container = document.getElementById('paginationContainer');
  if (pagination.totalPages <= 1) {
    container.innerHTML = `<span class="pagination-info">کۆی ${formatNumber(pagination.total)} بەرهەم</span>`;
    return;
  }

  let html = '';
  html += `<button class="pagination-btn" onclick="loadProducts(${pagination.page - 1})" ${pagination.page <= 1 ? 'disabled' : ''}>◀</button>`;
  
  for (let i = 1; i <= pagination.totalPages; i++) {
    if (i === 1 || i === pagination.totalPages || Math.abs(i - pagination.page) <= 2) {
      html += `<button class="pagination-btn ${i === pagination.page ? 'active' : ''}" onclick="loadProducts(${i})">${i}</button>`;
    } else if (Math.abs(i - pagination.page) === 3) {
      html += `<span class="pagination-info">...</span>`;
    }
  }
  
  html += `<button class="pagination-btn" onclick="loadProducts(${pagination.page + 1})" ${pagination.page >= pagination.totalPages ? 'disabled' : ''}>▶</button>`;
  html += `<span class="pagination-info">کۆی ${formatNumber(pagination.total)} بەرهەم</span>`;
  
  container.innerHTML = html;
}

// Search Debounce
function debounceSearch() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => loadProducts(1), 300);
}

// Reset Filters
function resetFilters() {
  document.getElementById('searchInput').value = '';
  document.getElementById('filterCategory').value = '';
  document.getElementById('filterStock').value = '';
  if (document.getElementById('filterCarMake')) document.getElementById('filterCarMake').value = '';
  if (document.getElementById('filterCarModel')) document.getElementById('filterCarModel').value = '';
  if (document.getElementById('filterCarYear')) document.getElementById('filterCarYear').value = '';
  loadProducts(1);
}

// =============================================
// CURRENCY & EXCHANGE RATE CONVERTER
// =============================================
function getExchangeRate() {
  const saved = Number(localStorage.getItem('autopart_rate'));
  return Number.isFinite(saved) && saved > 0 ? saved : 150000;
}

function initExchangeRate() {
  const rate = getExchangeRate();
  const topInput = document.getElementById('globalExchangeRate');
  if (topInput) topInput.value = rate;
  updateRateDisplays(rate);

  // گەڕان و وەرگرتنی خۆکاری نرخی دۆلار لە بۆرسەوە (AlanChand)
  setTimeout(() => syncExchangeRateFromBourse(), 500);

  // نوێکردنەوەی خۆکارانە لە پاشبنەما هەموو ٣٠ چرکەیەک جارێک
  if (!window._exchangeRateInterval) {
    window._exchangeRateInterval = setInterval(() => {
      syncExchangeRateFromBourse();
    }, 30000);
  }
}

// وەرگرتنی ڕاستەوخۆی نرخی دۆلار لە ماڵپەڕی ئالان چەند (alanchand.com)
async function manualRefreshExchangeRate() {
  const btn = document.getElementById('refreshExchangeRateBtn');
  if (btn) {
    btn.disabled = true;
    btn.classList.add('is-spinning');
  }
  try {
    const ok = await syncExchangeRateFromBourse(true);
    const rate = getExchangeRate();
    if (ok) {
      showToast(`نرخی بۆرسە نوێکرایەوە: ١٠٠$ = ${Number(rate).toLocaleString()} دینار`, 'success');
    } else {
      showToast('نەتوانرا نرخی بۆرسە بهێنرێت، تکایە دووبارە هەوڵبدە', 'warning');
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.classList.remove('is-spinning');
    }
  }
}

async function syncExchangeRateFromBourse(forceToast = false) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const rateUrls = ['/api/exchange/rate'];
    const isLocalHost = ['localhost', '127.0.0.1'].includes(location.hostname);
    // Static local servers do not provide the API, so also try the app server.
    if (location.protocol === 'file:' || (isLocalHost && location.port !== '3000')) {
      rateUrls.push(`http://${location.hostname || 'localhost'}:3000/api/exchange/rate`);
    }

    let result = null;
    let requestError = null;
    try {
      for (const url of rateUrls) {
        try {
          const apiRes = await fetch(url, { signal: controller.signal });
          const responseData = await apiRes.json().catch(() => ({}));
          if (!apiRes.ok) {
            throw new Error(responseData.error || `Exchange rate request failed (${apiRes.status})`);
          }

          const rate = Number(responseData && responseData.rate);
          if (!responseData || !responseData.success || !Number.isFinite(rate) || rate <= 0) {
            throw new Error('AlanChand returned an invalid exchange rate');
          }

          result = responseData;
          break;
        } catch (error) {
          requestError = error;
          if (controller.signal.aborted) break;
        }
      }
    } finally {
      clearTimeout(timeoutId);
    }
    if (!result) throw requestError || new Error('Could not fetch the exchange rate');
    const fetchedRate = Number(result && result.rate);

    localStorage.setItem('autopart_rate', fetchedRate);
    const topInput = document.getElementById('globalExchangeRate');
    if (topInput) topInput.value = fetchedRate;
    updateRateDisplays(fetchedRate);
    return true;
  } catch (err) {
    console.error('Exchange rate sync failed:', err);
    return false;
  }
}

function updateRateDisplays(rate) {
  const modalDisp = document.getElementById('modalRateDisplay');
  if (modalDisp) modalDisp.textContent = formatPrice(rate);
  
  const quickDisp = document.getElementById('quickRateDisplay');
  if (quickDisp) quickDisp.textContent = `${formatPrice(rate)} دینار`;

  const calcUSD = document.getElementById('calcInputUSD');
  if (calcUSD && calcUSD.value !== '') runQuickConverter('usd');
}

function onGlobalRateChange(val) {
  const rate = parseFloat(val);
  if (!Number.isFinite(rate) || rate <= 0) return;
  localStorage.setItem('autopart_rate', rate);
  updateRateDisplays(rate);
  
  // If product modal is open, recalculate IQD from USD
  ['buy', 'sell', 'wholesale', 'special'].forEach(type => {
    const usdInput = document.getElementById(`product${type[0].toUpperCase()}${type.slice(1)}PriceUSD`);
    if (Number(usdInput?.value) > 0) convertPrice(type, 'usd');
  });
}

function convertPrice(type, fromCurrency) {
  const rate = getExchangeRate();
  const ratePerDollar = rate / 100;
  const suffix = type[0].toUpperCase() + type.slice(1);
  const usdInput = document.getElementById(`product${suffix}PriceUSD`);
  const iqdInput = document.getElementById(`product${suffix}PriceIQD`);
  
  if (!usdInput || !iqdInput) return;
  
  if (fromCurrency === 'usd') {
    const usd = parseFloat(usdInput.value) || 0;
    const iqd = Math.round(usd * ratePerDollar);
    iqdInput.value = iqd || 0;
  } else if (fromCurrency === 'iqd') {
    const iqd = parseFloat(iqdInput.value) || 0;
    const usd = +(iqd / ratePerDollar).toFixed(2);
    usdInput.value = usd || 0;
  }
  
  updateProfitPreview();
}

function updateProfitPreview() {
  const buyIQD = parseFloat(document.getElementById('productBuyPriceIQD')?.value) || 0;
  const sellIQD = parseFloat(document.getElementById('productSellPriceIQD')?.value) || 0;
  const buyUSD = parseFloat(document.getElementById('productBuyPriceUSD')?.value) || 0;
  const sellUSD = parseFloat(document.getElementById('productSellPriceUSD')?.value) || 0;
  
  const profitIQD = sellIQD - buyIQD;
  const profitUSD = +(sellUSD - buyUSD).toFixed(2);
  
  const profitIQDEl = document.getElementById('profitPreviewIQD');
  const profitUSDEl = document.getElementById('profitPreviewUSD');
  
  if (profitIQDEl && profitUSDEl) {
    profitIQDEl.textContent = `${formatPrice(profitIQD)} IQD`;
    profitUSDEl.textContent = formatPriceUSD(profitUSD);
    
    if (profitIQD >= 0) {
      profitIQDEl.style.color = 'var(--secondary)';
    } else {
      profitIQDEl.style.color = 'var(--danger)';
    }
  }
}

function runQuickConverter(fromCurrency) {
  const ratePerDollar = getExchangeRate() / 100;
  const usdInput = document.getElementById('calcInputUSD');
  const iqdInput = document.getElementById('calcInputIQD');
  if (!usdInput || !iqdInput) return;
  
  if (fromCurrency === 'usd') {
    if (usdInput.value === '') {
      iqdInput.value = '';
      return;
    }
    const usd = Number(usdInput.value);
    if (!Number.isFinite(usd) || usd < 0) {
      iqdInput.value = '';
      return;
    }
    iqdInput.value = Math.round(usd * ratePerDollar);
  } else if (fromCurrency === 'iqd') {
    if (iqdInput.value === '') {
      usdInput.value = '';
      return;
    }
    const iqd = Number(iqdInput.value);
    if (!Number.isFinite(iqd) || iqd < 0) {
      usdInput.value = '';
      return;
    }
    usdInput.value = +(iqd / ratePerDollar).toFixed(2);
  }
}

function restoreProductModalToBody() {
  const modal = document.getElementById('productModal');
  if (!modal.classList.contains('product-inline-form')) return;
  document.body.appendChild(modal);
  modal.classList.remove('product-inline-form', 'active');
  document.body.style.overflow = '';
}

function openProductRegistrationPage() {
  if (typeof openPosTab === 'function') {
    openPosTab('product-create', 'ناساندنی کاڵای نوێ', 'product-create');
  } else {
    switchPage('product-create');
  }
  const host = document.getElementById('productCreateFormHost');
  const modal = document.getElementById('productModal');
  host.appendChild(modal);
  modal.classList.add('product-inline-form');
  openAddProductModal();
}

function openProductListPage() {
  if (typeof openPosTab === 'function') {
    openPosTab('products', 'لیستی کاڵاکان', 'products');
  } else {
    switchPage('products');
  }
}

function createRandomBarcodeValue() {
  return '893' + Math.floor(1000000 + Math.random() * 9000000);
}

function generateProductBarcode() {
  const barcodeInput = document.getElementById('productBarcode');
  if (barcodeInput) barcodeInput.value = createRandomBarcodeValue();
}

function onProductUnitChange() {
  const unit = document.getElementById('productUnit')?.value || 'دانە';
  const cGroup = document.getElementById('productCartonsGroup');
  const pGroup = document.getElementById('productPiecesPerCartonGroup');
  const cLabel = document.getElementById('productCartonsLabel');
  const pLabel = document.getElementById('productPiecesPerCartonLabel');
  const setBarcodeGroup = document.getElementById('productSetBarcodeGroup');
  const setBarcodeLabel = document.getElementById('productSetBarcodeLabel');
  const setPricingCard = document.getElementById('productSetPricingCard');
  const setPricingTitle = document.getElementById('productSetPricingTitle');
  const setBuyTitle = document.getElementById('productSetBuyTitle');
  const setSellTitle = document.getElementById('productSetSellTitle');
  if (!cGroup || !pGroup) return;

  const isCarton = /کارتۆن|سندوق/.test(unit);
  const isPacket = !isCarton && /پاکەت/.test(unit);
  const isSet = !isCarton && !isPacket && /سێت|طخم|دەرزەن/.test(unit);

  if (isCarton || isPacket || isSet) {
    cGroup.style.display = '';
    pGroup.style.display = '';
    if (setBarcodeGroup) setBarcodeGroup.style.display = '';
    if (setPricingCard) setPricingCard.style.display = '';
    const unitWord = isPacket ? 'پاکەت' : (isSet ? 'سێت' : 'کارتۆن');
    if (cLabel) cLabel.textContent = `کۆی ژمارەی ${unitWord}`;
    if (pLabel) pLabel.textContent = `دانە ناو ${unitWord}`;
    if (setBarcodeLabel) setBarcodeLabel.textContent = `بارکۆدی ${unitWord}`;
    if (setPricingTitle) setPricingTitle.textContent = `📦 نرخی ${unitWord} (حسابی سێت)`;
    if (setBuyTitle) setBuyTitle.textContent = `📥 نرخی کڕین بە ${unitWord}`;
    if (setSellTitle) setSellTitle.textContent = `📤 نرخی فرۆشتن بە ${unitWord}`;
  } else {
    cGroup.style.display = 'none';
    pGroup.style.display = 'none';
    if (setBarcodeGroup) setBarcodeGroup.style.display = 'none';
    if (setPricingCard) setPricingCard.style.display = 'none';
  }
}

function generateProductSetBarcode() {
  const el = document.getElementById('productSetBarcode');
  if (el) el.value = createRandomBarcodeValue();
}

function convertSetPrice(type, fromCurrency) {
  if (type === 'buy') {
    const rate = getExchangeRate();
    const usdEl = document.getElementById('productSetBuyUSD');
    const iqdEl = document.getElementById('productSetBuyIQD');
    if (fromCurrency === 'usd' && usdEl && iqdEl) {
      const usd = parseFloat(usdEl.value) || 0;
      iqdEl.value = Math.round((usd / 100) * rate);
    } else if (fromCurrency === 'iqd' && usdEl && iqdEl) {
      const iqd = parseFloat(iqdEl.value) || 0;
      usdEl.value = rate > 0 ? ((iqd / rate) * 100).toFixed(2) : '0';
    }
  }
  recalcSetToUnitPrices();
}

function recalcSetToUnitPrices() {
  const shouldConvert = document.getElementById('productConvertSetToUnit')?.checked;
  const perCarton = parseInt(document.getElementById('productPiecesPerCarton')?.value) || 0;
  if (!shouldConvert || perCarton <= 0) return;

  const rate = getExchangeRate();
  const setBuyUSD = parseFloat(document.getElementById('productSetBuyUSD')?.value) || 0;
  const setBuyIQD = parseFloat(document.getElementById('productSetBuyIQD')?.value) || 0;
  const setSellIQD = parseFloat(document.getElementById('productSetSellIQD')?.value) || 0;
  const setWhlIQD = parseFloat(document.getElementById('productSetWholesaleIQD')?.value) || 0;
  const setSpcIQD = parseFloat(document.getElementById('productSetSpecialIQD')?.value) || 0;

  if (setBuyUSD > 0) {
    document.getElementById('productBuyPriceUSD').value = (setBuyUSD / perCarton).toFixed(2);
    document.getElementById('productBuyPriceIQD').value = Math.round(((setBuyUSD / perCarton) / 100) * rate);
  } else if (setBuyIQD > 0) {
    const unitIqd = Math.round(setBuyIQD / perCarton);
    document.getElementById('productBuyPriceIQD').value = unitIqd;
    document.getElementById('productBuyPriceUSD').value = rate > 0 ? ((unitIqd / rate) * 100).toFixed(2) : '0';
  }

  if (setSellIQD > 0) {
    const unitSell = Math.round(setSellIQD / perCarton);
    document.getElementById('productSellPriceIQD').value = unitSell;
    document.getElementById('productSellPriceUSD').value = rate > 0 ? ((unitSell / rate) * 100).toFixed(2) : '0';
  }
  if (setWhlIQD > 0) {
    const unitWhl = Math.round(setWhlIQD / perCarton);
    document.getElementById('productWholesalePriceIQD').value = unitWhl;
    document.getElementById('productWholesalePriceUSD').value = rate > 0 ? ((unitWhl / rate) * 100).toFixed(2) : '0';
  }
  if (setSpcIQD > 0) {
    const unitSpc = Math.round(setSpcIQD / perCarton);
    document.getElementById('productSpecialPriceIQD').value = unitSpc;
    document.getElementById('productSpecialPriceUSD').value = rate > 0 ? ((unitSpc / rate) * 100).toFixed(2) : '0';
  }
  updateProfitPreview();
}

function recalcCartonPieces() {
  const cartons = parseInt(document.getElementById('productCartons')?.value) || 0;
  const perCarton = parseInt(document.getElementById('productPiecesPerCarton')?.value) || 0;
  const qtyEl = document.getElementById('productQuantity');
  if (qtyEl && cartons > 0 && perCarton > 0) {
    qtyEl.value = cartons * perCarton;
  }
  recalcSetToUnitPrices();
}

// Open Add Product Form
function openAddProductModal() {
  document.getElementById('productId').value = '';
  document.getElementById('productForm').reset();
  if (document.getElementById('productCartons')) document.getElementById('productCartons').value = '0';
  if (document.getElementById('productPiecesPerCarton')) document.getElementById('productPiecesPerCarton').value = '0';
  const unitEl = document.getElementById('productUnit');
  if (unitEl) unitEl.value = 'دانە';
  onProductUnitChange();
  const specEl = document.getElementById('productSpecialList');
  if (specEl) specEl.checked = false;
  const clearEl = document.getElementById('productClearOnSave');
  if (clearEl) clearEl.checked = true;
  if (document.getElementById('productAltPartNumbers')) document.getElementById('productAltPartNumbers').value = '';
  if (document.getElementById('productBrand')) document.getElementById('productBrand').value = '';
  renderProductCarsEditor([]);
  document.getElementById('productQuantity').value = '0';
  document.getElementById('productBuyPriceIQD').value = '0';
  document.getElementById('productSellPriceIQD').value = '0';
  document.getElementById('productBuyPriceUSD').value = '0';
  document.getElementById('productSellPriceUSD').value = '0';
  document.getElementById('productWholesalePriceIQD').value = '0';
  document.getElementById('productWholesalePriceUSD').value = '0';
  document.getElementById('productSpecialPriceIQD').value = '0';
  document.getElementById('productSpecialPriceUSD').value = '0';
  document.getElementById('productMinStock').value = '5';
  document.getElementById('productModalTitle').textContent = '➕ زیادکردنی بەرهەمی نوێ';
  clearProductPhoto();
  updateRateDisplays(getExchangeRate());
  updateProfitPreview();
  loadCategoriesDropdown('productCategory');
  loadBrandsDropdown('productBrand');
  loadSuppliersDropdown('productSupplier');
  openModal('productModal');
  if (document.getElementById('productModal').classList.contains('product-inline-form')) {
    document.body.style.overflow = '';
  }
}

// ===== Quick Add/Delete helpers =====
let _quickAddConfig = null;

function openQuickAddModal({ title, label, placeholder, selectId, onSave }) {
  _quickAddConfig = { selectId, onSave };
  const titleEl = document.getElementById('quickAddModalTitle');
  const labelEl = document.getElementById('quickAddLabel');
  const inputEl = document.getElementById('quickAddInput');
  const errEl = document.getElementById('quickAddError');

  if (titleEl) titleEl.textContent = title || '➕ زیادکردنی نوێ';
  if (labelEl) labelEl.textContent = label || 'ناوی نوێ بنووسە:';
  if (inputEl) {
    inputEl.value = '';
    inputEl.placeholder = placeholder || 'لێرە بنووسە...';
  }
  if (errEl) {
    errEl.textContent = '';
    errEl.style.display = 'none';
  }

  if (typeof openModal === 'function') openModal('quickAddModal');
  setTimeout(() => { if (inputEl) inputEl.focus(); }, 60);
}

function closeQuickAddModal() {
  _quickAddConfig = null;
  if (typeof closeModal === 'function') closeModal('quickAddModal');
}

function showQuickAddError(msg) {
  const errEl = document.getElementById('quickAddError');
  const inputEl = document.getElementById('quickAddInput');
  if (errEl) {
    errEl.textContent = msg;
    errEl.style.display = 'block';
  }
  if (inputEl) inputEl.focus();
}

function selectDropdownOptionByName(selectId, name, createdId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const target = name.trim().toLowerCase();
  const match = [...sel.options].find(o => {
    if (createdId !== undefined && createdId !== null && String(o.value) === String(createdId)) return true;
    return o.value !== '' && (o.textContent.trim().toLowerCase() === target || o.value.trim().toLowerCase() === target);
  });
  if (match) sel.value = match.value;
}

async function submitQuickAddModal(event) {
  if (event) event.preventDefault();
  if (!_quickAddConfig) return;

  const inputEl = document.getElementById('quickAddInput');
  const saveBtn = document.getElementById('quickAddSaveBtn');
  const val = (inputEl ? inputEl.value : '').trim();

  if (!val) {
    showQuickAddError('⚠️ تکایە ناوێک بنووسە، نابێت بەتاڵ بێت!');
    return;
  }

  const { selectId, onSave } = _quickAddConfig;
  const sel = selectId ? document.getElementById(selectId) : null;
  if (sel) {
    const lower = val.toLowerCase();
    const isDup = [...sel.options].some(o =>
      o.value !== '' && (o.textContent.trim().toLowerCase() === lower || o.value.trim().toLowerCase() === lower)
    );
    if (isDup) {
      showQuickAddError('⚠️ ئەم ناوە پێشتر هەیە، تکایە ناوێکی تر بنووسە!');
      return;
    }
  }

  if (saveBtn) saveBtn.disabled = true;
  try {
    await onSave(val);
    closeQuickAddModal();
  } finally {
    if (saveBtn) saveBtn.disabled = false;
  }
}

function quickAddCategory() {
  openQuickAddModal({
    title: '➕ زیادکردنی جۆری نوێ',
    label: 'ناوی جۆری نوێ بنووسە:',
    placeholder: 'نموونە: فیلتەر، بریک، ڕۆن...',
    selectId: 'productCategory',
    onSave: async (val) => {
      let createdId = null;
      try {
        const res = await apiCall('/categories', 'POST', { name: val });
        createdId = res && res.data && res.data.id ? res.data.id : null;
        showToast('✅ جۆر زیادکرا');
      } catch (e) {
        const cats = JSON.parse(localStorage.getItem('local_categories') || '[]');
        createdId = 'local_' + Date.now();
        cats.push({ id: createdId, name: val });
        localStorage.setItem('local_categories', JSON.stringify(cats));
        showToast('✅ جۆر زیادکرا (ئۆفلاین)');
      }
      await loadCategoriesDropdown('productCategory');
      selectDropdownOptionByName('productCategory', val, createdId);
    }
  });
}

async function quickDeleteCategory() {
  const sel = document.getElementById('productCategory');
  const id = sel.value;
  const name = sel.options[sel.selectedIndex] && sel.options[sel.selectedIndex].text;
  if (!id) { showToast('تکایە جۆرێک هەڵبژێرە', 'error'); return; }
  if (!confirm('دڵنیای لە سڕینەوەی "' + name + '"؟')) return;
  try {
    await apiCall('/categories/' + id, 'DELETE');
    showToast('جۆر سڕایەوە');
  } catch(e) {
    // remove from localStorage
    let cats = JSON.parse(localStorage.getItem('local_categories') || '[]');
    cats = cats.filter(c => String(c.id) !== String(id));
    localStorage.setItem('local_categories', JSON.stringify(cats));
    showToast('جۆر سڕایەوە');
  }
  await loadCategoriesDropdown('productCategory');
}

// ===== Brand Dropdown =====
let _brandsCache = [];

function quickAddUnit() {
  openQuickAddModal({
    title: '➕ زیادکردنی یەکەی نوێ',
    label: 'ناوی یەکەی نوێ بنووسە:',
    placeholder: 'نموونە: دانە، کارتۆن، دەرزەن...',
    selectId: 'productUnit',
    onSave: (val) => {
      const sel = document.getElementById('productUnit');
      if (!sel) return;
      if (![...sel.options].some(o => o.value.trim().toLowerCase() === val.toLowerCase())) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = val;
        sel.appendChild(opt);
      }
      sel.value = val;
      showToast('✅ یەکەی نوێ زیادکرا');
    }
  });
}

let _quickSupplierTargetSelectId = null;
let _quickSuppliersCache = [];

function resetQuickSupplierForm() {
  document.getElementById('quickSupplierForm')?.reset();
  if (document.getElementById('quickSupId')) document.getElementById('quickSupId').value = '';
  if (document.getElementById('quickSupDebtIQD')) document.getElementById('quickSupDebtIQD').value = '0';
  if (document.getElementById('quickSupDebtUSD')) document.getElementById('quickSupDebtUSD').value = '0';
  if (document.getElementById('quickSupOpeningRate')) {
    document.getElementById('quickSupOpeningRate').value = typeof getExchangeRate === 'function' ? getExchangeRate() : 150000;
  }
  if (document.getElementById('quickSupOpeningDate')) document.getElementById('quickSupOpeningDate').value = new Date().toISOString().slice(0, 10);
  if (document.getElementById('quickSupOpeningNote')) document.getElementById('quickSupOpeningNote').value = '';
  const cancelBtn = document.getElementById('quickSupCancelEditBtn');
  if (cancelBtn) cancelBtn.style.display = 'none';
}

function getQuickSupFormRate() {
  const r = parseFloat(document.getElementById('quickSupOpeningRate')?.value);
  if (Number.isFinite(r) && r > 0) return r;
  return typeof getExchangeRate === 'function' ? getExchangeRate() : 150000;
}

function onQuickSupOpeningIqdChange() {
  const iqd = parseFloat(document.getElementById('quickSupDebtIQD')?.value) || 0;
  const usdEl = document.getElementById('quickSupDebtUSD');
  const rate = getQuickSupFormRate();
  if (usdEl && rate > 0) usdEl.value = ((iqd / rate) * 100).toFixed(2);
}

function onQuickSupOpeningUsdChange() {
  const usd = parseFloat(document.getElementById('quickSupDebtUSD')?.value) || 0;
  const iqdEl = document.getElementById('quickSupDebtIQD');
  const rate = getQuickSupFormRate();
  if (iqdEl && rate > 0) iqdEl.value = Math.round((usd / 100) * rate);
}

function editQuickSupplier(id) {
  const s = _quickSuppliersCache.find(x => Number(x.id) === Number(id));
  if (!s) return;
  if (document.getElementById('quickSupId')) document.getElementById('quickSupId').value = s.id;
  if (document.getElementById('quickSupName')) document.getElementById('quickSupName').value = s.name || '';
  if (document.getElementById('quickSupPhone')) document.getElementById('quickSupPhone').value = s.phone || '';
  if (document.getElementById('quickSupAddress')) document.getElementById('quickSupAddress').value = s.address || '';
  if (document.getElementById('quickSupNotes')) document.getElementById('quickSupNotes').value = s.notes || '';
  if (document.getElementById('quickSupOpeningRate')) {
    document.getElementById('quickSupOpeningRate').value = Number(s.opening_balance_rate) > 0 ? Number(s.opening_balance_rate) : (typeof getExchangeRate === 'function' ? getExchangeRate() : 150000);
  }
  if (document.getElementById('quickSupDebtIQD')) document.getElementById('quickSupDebtIQD').value = Number(s.opening_balance_iqd) || 0;
  if (document.getElementById('quickSupDebtUSD')) document.getElementById('quickSupDebtUSD').value = Number(s.opening_balance_usd) || 0;
  if (document.getElementById('quickSupOpeningDate')) {
    document.getElementById('quickSupOpeningDate').value = s.opening_balance_date_str || (s.opening_balance_date ? String(s.opening_balance_date).slice(0, 10) : new Date().toISOString().slice(0, 10));
  }
  if (document.getElementById('quickSupOpeningNote')) document.getElementById('quickSupOpeningNote').value = s.opening_balance_note || '';
  const cancelBtn = document.getElementById('quickSupCancelEditBtn');
  if (cancelBtn) cancelBtn.style.display = 'inline-flex';
  setTimeout(() => document.getElementById('quickSupName')?.focus(), 60);
}

async function openQuickSupplierManager(targetSelectId = null, editId = null) {
  _quickSupplierTargetSelectId = targetSelectId;
  resetQuickSupplierForm();
  if (document.getElementById('quickSupSearch')) document.getElementById('quickSupSearch').value = '';
  openModal('quickSupplierManagerModal');
  await refreshQuickSuppliersList();
  if (editId) {
    editQuickSupplier(editId);
  } else {
    setTimeout(() => document.getElementById('quickSupName')?.focus(), 120);
  }
}

async function refreshQuickSuppliersList() {
  try {
    const res = await apiCall('/suppliers');
    _quickSuppliersCache = (res && res.data) ? res.data : [];
  } catch (e) {
    _quickSuppliersCache = [];
  }
  renderQuickSuppliersTable();
}

function renderQuickSuppliersTable() {
  const tbody = document.getElementById('quickSupTableBody');
  if (!tbody) return;
  const q = (document.getElementById('quickSupSearch')?.value || '').trim().toLowerCase();
  const list = q
    ? _quickSuppliersCache.filter(s =>
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.phone || '').toLowerCase().includes(q) ||
        String(s.address || '').toLowerCase().includes(q)
      )
    : _quickSuppliersCache;

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:20px;color:var(--text-light)">هیچ کۆمپانیایەک نەدۆزرایەوە</td></tr>';
    return;
  }

  tbody.innerHTML = list.map((s, idx) => {
    const debtIqd = Number(s.opening_balance_iqd ?? s.debt_iqd ?? 0);
    const debtUsd = Number(s.opening_balance_usd ?? s.debt_usd ?? (debtIqd && getExchangeRate() ? (debtIqd / getExchangeRate()) * 100 : 0));
    return `
      <tr onclick="selectQuickSupplier(${s.id})" style="cursor:pointer" title="کلیک بکە بۆ هەڵبژاردن">
        <td class="tabular-nums">${list.length - idx}</td>
        <td><strong>${escapeHtml(s.name || '')}</strong></td>
        <td>${escapeHtml(s.address || '')}</td>
        <td style="direction:ltr;text-align:right">${escapeHtml(s.phone || '')}</td>
        <td>${escapeHtml(s.opening_balance_note || s.notes || '')}</td>
        <td class="tabular-nums">${debtIqd.toLocaleString()}</td>
        <td class="tabular-nums">${Number(debtUsd).toFixed(2)}</td>
        <td>
          <div class="btn-group">
            <button type="button" class="btn btn-secondary btn-sm" onclick="event.stopPropagation();editQuickSupplier(${s.id})">دەستکاری</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="event.stopPropagation();deleteQuickSupplier(${s.id}, '${escapeAttr(s.name || '')}')">سڕینەوە</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function selectQuickSupplier(id) {
  if (_quickSupplierTargetSelectId) {
    const sel = document.getElementById(_quickSupplierTargetSelectId);
    if (sel) sel.value = String(id);
    closeModal('quickSupplierManagerModal');
  }
}

async function saveQuickSupplier(e) {
  if (e) e.preventDefault();
  const supId = (document.getElementById('quickSupId')?.value || '').trim();
  const name = (document.getElementById('quickSupName')?.value || '').trim();
  if (!name) return;
  const phone = (document.getElementById('quickSupPhone')?.value || '').trim();
  const address = (document.getElementById('quickSupAddress')?.value || '').trim();
  const notes = (document.getElementById('quickSupNotes')?.value || '').trim();
  const debtIqd = parseFloat(document.getElementById('quickSupDebtIQD')?.value) || 0;
  const debtUsd = parseFloat(document.getElementById('quickSupDebtUSD')?.value) || 0;
  const rate = getQuickSupFormRate();
  const openingIqd = debtIqd > 0 ? debtIqd : Math.round((debtUsd / 100) * rate);
  const openingDate = document.getElementById('quickSupOpeningDate')?.value || null;
  const openingNote = (document.getElementById('quickSupOpeningNote')?.value || '').trim();

  try {
    const payload = {
      name,
      phone,
      address,
      notes,
      opening_balance_iqd: openingIqd,
      opening_balance_usd: debtUsd,
      opening_balance_date: (openingIqd > 0 || debtUsd > 0) ? openingDate : null,
      opening_balance_note: openingNote,
      opening_balance_rate: rate
    };
    const res = supId
      ? await apiCall(`/suppliers/${supId}`, 'PUT', payload)
      : await apiCall('/suppliers', 'POST', payload);
    showToast(supId ? '✅ زانیاری کۆمپانیا نوێکرایەوە' : '✅ کۆمپانیا زیادکرا');
    resetQuickSupplierForm();

    await refreshQuickSuppliersList();
    await loadSuppliersDropdown('productSupplier');
    await loadSuppliersDropdown('purchaseSupplier');
    if (typeof loadSuppliers === 'function') loadSuppliers();
    if (typeof loadCompanyDebts === 'function') loadCompanyDebts();

    if (!supId && _quickSupplierTargetSelectId && res && res.data && res.data.id) {
      const sel = document.getElementById(_quickSupplierTargetSelectId);
      if (sel) sel.value = String(res.data.id);
    }
  } catch (err) {
    showToast(err.message || 'هەڵە لە پاشەکەوتکردنی کۆمپانیا', 'error');
  }
}

async function deleteQuickSupplier(id, name) {
  if (!confirm(`دڵنیای لە سڕینەوەی کۆمپانیای "${name}"؟`)) return;
  try {
    const res = await fetch(`/api/suppliers/${id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (res.status === 409 && json.has_activity) {
      if (confirm(`${json.message}\n\nئایا دەتەوێت "${name}" ناچالاک (Deactivate) بکەیت؟`)) {
        const deactRes = await fetch(`/api/suppliers/${id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ is_active: 0 })
        });
        const deactJson = await deactRes.json().catch(() => ({}));
        if (!deactRes.ok || !deactJson.success) throw new Error(deactJson.message || 'هەڵە لە ناچالاککردن');
        showToast('کۆمپانیا ناچالاککرا', 'info');
      } else {
        return;
      }
    } else if (!res.ok || !json.success) {
      throw new Error(json.message || 'هەڵە لە سڕینەوە');
    } else {
      showToast('کۆمپانیا سڕایەوە');
    }

    await refreshQuickSuppliersList();
    await loadSuppliersDropdown('productSupplier');
    await loadSuppliersDropdown('purchaseSupplier');
    if (typeof loadSuppliers === 'function') loadSuppliers();
    if (typeof loadCompanyDebts === 'function') loadCompanyDebts();
  } catch (err) {
    showToast(err.message || 'هەڵە لە سڕینەوە', 'error');
  }
}

async function loadSuppliersDropdown(selectId) {
  const select = document.getElementById(selectId);
  if (!select) return;
  try {
    const res = await apiCall('/suppliers');
    const items = (res && res.data) ? res.data : [];
    select.innerHTML = '<option value="">هەڵبژێرە...</option>' +
      items.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
  } catch (e) {
    select.innerHTML = '<option value="">هەڵبژێرە...</option>';
  }
}

async function loadBrandsDropdown(selectId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const prev = sel.value;
  try {
    const res = await apiCall('/brands');
    _brandsCache = res.data || [];
  } catch(e) {
    _brandsCache = JSON.parse(localStorage.getItem('local_brands') || '[]');
  }
  sel.innerHTML = '<option value="">-- بەرهەمی هەڵبژێرە --</option>' +
    _brandsCache.map(b => `<option value="${b.id}">${escHtml ? escHtml(b.name) : b.name}</option>`).join('');
  if (prev) sel.value = prev;
}

function quickAddBrand() {
  openQuickAddModal({
    title: '➕ زیادکردنی براندی نوێ',
    label: 'ناوی براندی نوێ بنووسە:',
    placeholder: 'نموونە: Toyota، Denso، Bosch...',
    selectId: 'productBrand',
    onSave: async (val) => {
      let createdId = null;
      try {
        const res = await apiCall('/brands', 'POST', { name: val });
        createdId = res && res.data && res.data.id ? res.data.id : null;
        showToast('✅ براند زیادکرا');
      } catch (e) {
        const brands = JSON.parse(localStorage.getItem('local_brands') || '[]');
        createdId = 'local_' + Date.now();
        brands.push({ id: createdId, name: val });
        localStorage.setItem('local_brands', JSON.stringify(brands));
        showToast('✅ براند زیادکرا (ئۆفلاین)');
      }
      await loadBrandsDropdown('productBrand');
      selectDropdownOptionByName('productBrand', val, createdId);
    }
  });
}

async function quickDeleteBrand() {
  const sel = document.getElementById('productBrand');
  const id = sel.value;
  const name = sel.options[sel.selectedIndex] && sel.options[sel.selectedIndex].text;
  if (!id) { showToast('تکایە براندێک هەڵبژێرە', 'error'); return; }
  if (!confirm('دڵنیای لە سڕینەوەی "' + name + '"؟')) return;
  try {
    await apiCall('/brands/' + id, 'DELETE');
    showToast('براند سڕایەوە');
  } catch(e) {
    let brands = JSON.parse(localStorage.getItem('local_brands') || '[]');
    brands = brands.filter(b => String(b.id) !== String(id));
    localStorage.setItem('local_brands', JSON.stringify(brands));
    showToast('براند سڕایەوە');
  }
  await loadBrandsDropdown('productBrand');
}

// ===== Country quick-add =====
function quickAddCountry() {
  openQuickAddModal({
    title: '➕ زیادکردنی وڵاتی نوێ',
    label: 'ناوی وڵاتی نوێ بنووسە (بە ئینگلیزی):',
    placeholder: 'نموونە: Japan، Germany، Korea...',
    selectId: 'productCountry',
    onSave: (val) => {
      const sel = document.getElementById('productCountry');
      if (!sel) return;
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = val;
      sel.appendChild(opt);
      sel.value = val;
      showToast('✅ وڵاتی نوێ زیادکرا');
    }
  });
}

// ===== Product Photo Handlers =====
window._productPhotoBase64 = null;
let productPhotoStream = null;

function openPhotoZoom(src, title = '') {
  if (!src) return;
  const img = document.getElementById('photoZoomImg');
  const caption = document.getElementById('photoZoomTitle');
  if (img) img.src = src;
  if (caption) caption.textContent = title || '';
  if (typeof openModal === 'function') openModal('photoZoomModal');
}

function setProductPhotoPreview(dataUrl) {
  window._productPhotoBase64 = dataUrl;
  const prev = document.getElementById('productPhotoPreview');
  const wrap = document.getElementById('productPhotoPreviewWrap');
  const placeholder = document.getElementById('productPhotoPlaceholder');
  if (prev) prev.src = dataUrl;
  if (wrap) wrap.style.display = 'block';
  if (placeholder) placeholder.style.display = 'none';
}

function processProductPhotoFile(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    showToast('وێنەکە زۆر گەورەیە (بەرزترین 5MB)', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onerror = () => showToast('نەتوانرا وێنەکە بخوێندرێتەوە', 'error');
  reader.onload = function(ev) {
    const img = new Image();
    img.onload = function() {
      try {
        const canvas = document.createElement('canvas');
        const MAX = 800;
        let w = img.width, h = img.height;
        if (w > MAX || h > MAX) {
          if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
          else { w = Math.round(w * MAX / h); h = MAX; }
        }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        setProductPhotoPreview(canvas.toDataURL('image/jpeg', 0.8));
      } catch (err) {
        setProductPhotoPreview(ev.target.result);
      }
    };
    img.onerror = function() {
      setProductPhotoPreview(ev.target.result);
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

async function startProductPhotoCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast('کامێرا لەم وێبگەڕەدا بەردەست نییە', 'error');
    return;
  }

  stopProductPhotoCamera();
  try {
    productPhotoStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    const video = document.getElementById('productPhotoCameraVideo');
    const cameraWrap = document.getElementById('productPhotoCameraWrap');
    if (!video || !cameraWrap) {
      stopProductPhotoCamera();
      showToast('خانەی پێشبینینی کامێرا نەدۆزرایەوە', 'error');
      return;
    }
    video.srcObject = productPhotoStream;
    cameraWrap.hidden = false;
    await video.play();
  } catch (err) {
    stopProductPhotoCamera();
    showToast(err.message || 'نەتوانرا کامێرا بکرێتەوە', 'error');
  }
}

function captureProductPhoto() {
  const video = document.getElementById('productPhotoCameraVideo');
  if (!video || !video.videoWidth || !video.videoHeight) {
    showToast('کامێرا ئامادە نییە بۆ گرتنی وێنە', 'error');
    return;
  }

  const scale = Math.min(1, 800 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const context = canvas.getContext('2d');
  if (!context) {
    showToast('نەتوانرا وێنەکە ئامادە بکرێت', 'error');
    return;
  }

  try {
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    setProductPhotoPreview(canvas.toDataURL('image/jpeg', 0.8));
    stopProductPhotoCamera();
  } catch (err) {
    showToast(err.message || 'نەتوانرا وێنەکە لە کامێراوە تۆمار بکرێت', 'error');
  }
}

function stopProductPhotoCamera() {
  if (productPhotoStream) {
    productPhotoStream.getTracks().forEach(track => track.stop());
    productPhotoStream = null;
  }
  const video = document.getElementById('productPhotoCameraVideo');
  if (video) video.srcObject = null;
  const cameraWrap = document.getElementById('productPhotoCameraWrap');
  if (cameraWrap) cameraWrap.hidden = true;
}

function handleProductPhotoChange(e) {
  const file = e?.target?.files?.[0];
  if (file) processProductPhotoFile(file);
  if (e?.target) e.target.value = '';
}

function handleProductPhotoDrop(e) {
  e.preventDefault();
  const area = document.getElementById('productPhotoArea');
  if (area) area.style.borderColor = '#cbd5e0';
  const file = e?.dataTransfer?.files?.[0];
  if (file) processProductPhotoFile(file);
}

function clearProductPhoto(e) {
  if (e) e.stopPropagation();
  stopProductPhotoCamera();
  window._productPhotoBase64 = null;
  const inp = document.getElementById('productPhotoInput');
  if (inp) inp.value = '';
  const prev = document.getElementById('productPhotoPreview');
  if (prev) prev.src = '';
  const wrap = document.getElementById('productPhotoPreviewWrap');
  if (wrap) wrap.style.display = 'none';
  const ph = document.getElementById('productPhotoPlaceholder');
  if (ph) ph.style.display = 'block';
}

// Edit Product
async function editProduct(id) {
  try {
    const result = await apiCall(`/products/${id}`);
    const p = result.data;

    document.getElementById('productId').value = p.id;
    document.getElementById('productName').value = p.name;
    document.getElementById('productModel').value = p.model || '';
    document.getElementById('productPartNumber').value = p.part_number || '';
    if (document.getElementById('productAltPartNumbers')) {
      document.getElementById('productAltPartNumbers').value = p.alt_part_numbers || '';
    }
    renderProductCarsEditor(Array.isArray(p.cars) ? p.cars : []);
    if (document.getElementById('productBrand')) {
      await loadBrandsDropdown('productBrand');
      document.getElementById('productBrand').value = p.brand || '';
    }
    document.getElementById('productBarcode').value = p.barcode || '';
    if (document.getElementById('productSetBarcode')) document.getElementById('productSetBarcode').value = p.set_barcode || '';
    if (document.getElementById('productCartons')) document.getElementById('productCartons').value = p.cartons || 0;
    if (document.getElementById('productPiecesPerCarton')) document.getElementById('productPiecesPerCarton').value = p.pieces_per_carton || 0;
    document.getElementById('productQuantity').value = p.quantity;
    document.getElementById('productBuyPriceIQD').value = p.buy_price_iqd;
    document.getElementById('productSellPriceIQD').value = p.sell_price_iqd;
    document.getElementById('productBuyPriceUSD').value = p.buy_price_usd;
    document.getElementById('productSellPriceUSD').value = p.sell_price_usd;
    document.getElementById('productWholesalePriceIQD').value = p.sell_price_wholesale_iqd || 0;
    document.getElementById('productWholesalePriceUSD').value = p.sell_price_wholesale_usd || 0;
    document.getElementById('productSpecialPriceIQD').value = p.sell_price_special_iqd || 0;
    document.getElementById('productSpecialPriceUSD').value = p.sell_price_special_usd || 0;
    document.getElementById('productMinStock').value = p.min_stock;
    document.getElementById('productLocation').value = p.location || '';
    const expEl = document.getElementById('productExpiryDate');
    if (expEl) expEl.value = p.expiry_date ? String(p.expiry_date).slice(0, 10) : '';
    document.getElementById('productDescription').value = p.description || '';
    document.getElementById('productModalTitle').textContent = '✏️ دەستکاریکردنی بەرهەم';

    // Load existing photo if any
    if (p.photo) {
      window._productPhotoBase64 = p.photo;
      document.getElementById('productPhotoPreview').src = p.photo;
      document.getElementById('productPhotoPreviewWrap').style.display = 'block';
      document.getElementById('productPhotoPlaceholder').style.display = 'none';
    } else {
      clearProductPhoto();
    }

    updateRateDisplays(getExchangeRate());
    updateProfitPreview();

    await loadCategoriesDropdown('productCategory');
    document.getElementById('productCategory').value = p.category_id || '';
    await loadSuppliersDropdown('productSupplier');
    const supEl = document.getElementById('productSupplier');
    if (supEl) supEl.value = p.supplier_id || '';
    const unitEl = document.getElementById('productUnit');
    if (unitEl) unitEl.value = p.unit || 'دانە';
    onProductUnitChange();
    const specEl = document.getElementById('productSpecialList');
    if (specEl) specEl.checked = Boolean(p.special_list);
    
    openModal('productModal');
  } catch (err) {
    showToast('هەڵە لە بارکردنی بەرهەم', 'error');
  }
}

// Save Product
async function saveProduct(e) {
  e.preventDefault();
  
  const id = document.getElementById('productId').value;
  const data = {
    name: document.getElementById('productName').value,
    unit: document.getElementById('productUnit')?.value || 'دانە',
    supplier_id: document.getElementById('productSupplier')?.value || null,
    category_id: document.getElementById('productCategory').value || null,
    model: document.getElementById('productModel').value,
    part_number: document.getElementById('productPartNumber').value,
    alt_part_numbers: document.getElementById('productAltPartNumbers')?.value || '',
    brand: document.getElementById('productBrand')?.value || '',
    barcode: document.getElementById('productBarcode').value,
    set_barcode: document.getElementById('productSetBarcode')?.value || '',
    cartons: parseInt(document.getElementById('productCartons')?.value) || 0,
    pieces_per_carton: parseInt(document.getElementById('productPiecesPerCarton')?.value) || 0,
    quantity: parseInt(document.getElementById('productQuantity').value) || 0,
    buy_price_iqd: parseFloat(document.getElementById('productBuyPriceIQD').value) || 0,
    sell_price_iqd: parseFloat(document.getElementById('productSellPriceIQD').value) || 0,
    buy_price_usd: parseFloat(document.getElementById('productBuyPriceUSD').value) || 0,
    sell_price_usd: parseFloat(document.getElementById('productSellPriceUSD').value) || 0,
    sell_price_wholesale_iqd: parseFloat(document.getElementById('productWholesalePriceIQD').value) || 0,
    sell_price_wholesale_usd: parseFloat(document.getElementById('productWholesalePriceUSD').value) || 0,
    sell_price_special_iqd: parseFloat(document.getElementById('productSpecialPriceIQD').value) || 0,
    sell_price_special_usd: parseFloat(document.getElementById('productSpecialPriceUSD').value) || 0,
    min_stock: parseInt(document.getElementById('productMinStock').value) || 5,
    location: document.getElementById('productLocation').value,
    expiry_date: document.getElementById('productExpiryDate')?.value || null,
    special_list: Boolean(document.getElementById('productSpecialList')?.checked),
    description: document.getElementById('productDescription').value,
    photo: window._productPhotoBase64 || null,
    cars: readProductCarsFromEditor()
  };

  if (!id && !data.barcode.trim()) {
    data.barcode = createRandomBarcodeValue();
    document.getElementById('productBarcode').value = data.barcode;
  }

  try {
    if (id) {
      await apiCall(`/products/${id}`, 'PUT', data);
      showToast('بەرهەم نوێکرایەوە بە سەرکەوتوویی');
      closeModal('productModal');
    } else {
      await apiCall('/products', 'POST', data);
      const shouldClear = document.getElementById('productClearOnSave')?.checked !== false;
      if (shouldClear) {
        showToast('✅ بەرهەم پاشەکەوت کرا - دەتوانیت بەرهەمی دواتر بنووسیت');
        document.getElementById('productId').value = '';
        document.getElementById('productName').value = '';
        if (document.getElementById('productUnit')) document.getElementById('productUnit').value = 'دانە';
        if (document.getElementById('productSupplier')) document.getElementById('productSupplier').value = '';
        if (document.getElementById('productSpecialList')) document.getElementById('productSpecialList').checked = false;
        document.getElementById('productModel').value = '';
        document.getElementById('productPartNumber').value = '';
        if (document.getElementById('productAltPartNumbers')) document.getElementById('productAltPartNumbers').value = '';
        document.getElementById('productBarcode').value = '';
        if (document.getElementById('productCartons')) document.getElementById('productCartons').value = '0';
        if (document.getElementById('productPiecesPerCarton')) document.getElementById('productPiecesPerCarton').value = '0';
        if (document.getElementById('productAltPartNumbers')) document.getElementById('productAltPartNumbers').value = '';
        if (document.getElementById('productBrand')) document.getElementById('productBrand').value = '';
        renderProductCarsEditor([]);
  document.getElementById('productQuantity').value = '0';
        document.getElementById('productBuyPriceIQD').value = '0';
        document.getElementById('productSellPriceIQD').value = '0';
        document.getElementById('productBuyPriceUSD').value = '0';
        document.getElementById('productSellPriceUSD').value = '0';
        document.getElementById('productWholesalePriceIQD').value = '0';
        document.getElementById('productWholesalePriceUSD').value = '0';
        document.getElementById('productSpecialPriceIQD').value = '0';
        document.getElementById('productSpecialPriceUSD').value = '0';
        document.getElementById('productMinStock').value = '5';
        document.getElementById('productLocation').value = '';
        if (document.getElementById('productExpiryDate')) document.getElementById('productExpiryDate').value = '';
        document.getElementById('productDescription').value = '';
        clearProductPhoto();
        updateProfitPreview();
      } else {
        showToast('✅ بەرهەم پاشەکەوت کرا');
        closeModal('productModal');
      }
      
      // ڕاستەوخۆ فوکەس بخەرەوە سەر ناوی بەرهەم بۆ نووسینی خێرا
      setTimeout(() => {
        const nameInput = document.getElementById('productName');
        if (nameInput) nameInput.focus();
      }, 50);
    }
    loadProducts(currentPage);
    loadDashboard();
  } catch (err) {
    showToast(err.message || 'هەڵەیەک ڕوویدا', 'error');
  }
}

// Delete Product
function deleteProduct(id, name) {
  document.getElementById('deleteMessage').textContent = `ئایا دڵنیای لە سڕینەوەی "${name}"؟`;
  document.getElementById('confirmDeleteBtn').onclick = async () => {
    try {
      await apiCall(`/products/${id}`, 'DELETE');
      showToast('بەرهەم سڕایەوە بە سەرکەوتوویی');
      closeModal('deleteModal');
      loadProducts(currentPage);
      loadDashboard();
    } catch (err) {
      showToast('هەڵە لە سڕینەوە', 'error');
    }
  };
  openModal('deleteModal');
}

// ===========================
// CATEGORIES
// ===========================
async function loadCategories() {
  try {
    const result = await apiCall('/categories');
    renderCategoriesTable(result.data);
  } catch (err) {
    showToast('هەڵە لە بارکردنی جۆرەکان', 'error');
  }
}

function renderCategoriesTable(categories) {
  const tbody = document.getElementById('categoriesTableBody');
  if (!categories || categories.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="empty-icon">📁</div><h3>هیچ جۆرێک نییە</h3></div></td></tr>`;
    return;
  }

  tbody.innerHTML = categories.map((c, i) => `
    <tr>
      <td style="font-weight:600;color:var(--text-lighter)">${i + 1}</td>
      <td style="font-weight:600;font-size:15px">${escapeHtml(c.name)}</td>
      <td style="color:var(--text-light)">${escapeHtml(c.description || '-')}</td>
      <td><span class="badge badge-info">${formatNumber(c.product_count)} بەرهەم</span></td>
      <td>
        <div class="btn-group">
          <button class="btn btn-primary btn-icon btn-sm" onclick="editCategory(${c.id}, '${escapeJs(c.name)}', '${escapeJs(c.description || '')}')" title="دەستکاریکردن">✏️</button>
          <button class="btn btn-danger btn-icon btn-sm" onclick="deleteCategory(${c.id}, '${escapeJs(c.name)}')" title="سڕینەوە">🗑️</button>
        </div>
      </td>
    </tr>`).join('');
}

function openAddCategoryModal() {
  document.getElementById('categoryId').value = '';
  document.getElementById('categoryForm').reset();
  document.getElementById('categoryModalTitle').textContent = '➕ زیادکردنی جۆری نوێ';
  openModal('categoryModal');
}

function editCategory(id, name, desc) {
  document.getElementById('categoryId').value = id;
  document.getElementById('categoryName').value = name;
  document.getElementById('categoryDescription').value = desc;
  document.getElementById('categoryModalTitle').textContent = '✏️ دەستکاریکردنی جۆر';
  openModal('categoryModal');
}

async function saveCategory(e) {
  e.preventDefault();
  const id = document.getElementById('categoryId').value;
  const data = {
    name: document.getElementById('categoryName').value,
    description: document.getElementById('categoryDescription').value
  };

  try {
    if (id) {
      await apiCall(`/categories/${id}`, 'PUT', data);
      showToast('جۆر نوێکرایەوە');
    } else {
      await apiCall('/categories', 'POST', data);
      showToast('جۆر زیادکرا');
    }
    closeModal('categoryModal');
    loadCategories();
    loadCategoriesDropdown();
  } catch (err) {
    showToast(err.message || 'هەڵەیەک ڕوویدا', 'error');
  }
}

function deleteCategory(id, name) {
  document.getElementById('deleteMessage').textContent = `ئایا دڵنیای لە سڕینەوەی جۆری "${name}"؟`;
  document.getElementById('confirmDeleteBtn').onclick = async () => {
    try {
      await apiCall(`/categories/${id}`, 'DELETE');
      showToast('جۆر سڕایەوە');
      closeModal('deleteModal');
      loadCategories();
      loadCategoriesDropdown();
    } catch (err) {
      showToast('هەڵە لە سڕینەوە', 'error');
    }
  };
  openModal('deleteModal');
}

// ===========================
// COMPANIES (Formerly Suppliers)
// ===========================
async function loadSuppliers() {
  try {
    const result = await apiCall('/suppliers');
    renderSuppliersTable(result.data);
  } catch (err) {
    showToast('هەڵە لە بارکردنی کۆمپانیاکان', 'error');
  }
}

function renderSuppliersTable(suppliers) {
  const tbody = document.getElementById('suppliersTableBody');
  if (!suppliers || suppliers.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="empty-icon">🏢</div><h3>هیچ کۆمپانیایەک نییە</h3></div></td></tr>`;
    return;
  }

  tbody.innerHTML = suppliers.map((s, i) => `
    <tr>
      <td style="font-weight:600;color:var(--text-lighter)">${i + 1}</td>
      <td style="font-weight:600">${escapeHtml(s.name)}</td>
      <td style="font-family:Consolas,monospace;direction:ltr;text-align:right">${escapeHtml(s.phone || '-')}</td>
      <td>${escapeHtml(s.address || '-')}</td>
      <td>
        <div class="btn-group">
          <button class="btn btn-primary btn-icon btn-sm" onclick="editSupplier(${s.id}, '${escapeJs(s.name)}', '${escapeJs(s.phone || '')}', '${escapeJs(s.address || '')}', ${Number(s.opening_balance_iqd) || 0})" title="دەستکاریکردن">✏️</button>
          <button class="btn btn-danger btn-icon btn-sm" onclick="deleteSupplier(${s.id}, '${escapeJs(s.name)}')" title="سڕینەوە">🗑️</button>
        </div>
      </td>
    </tr>`).join('');
}

function openAddSupplierModal() {
  document.getElementById('supplierId').value = '';
  document.getElementById('supplierForm').reset();
  document.getElementById('supplierModalTitle').textContent = '➕ زیادکردنی کۆمپانیای نوێ';
  openModal('supplierModal');
}

function editSupplier(id, name, phone, address, openingBalanceIqd = 0) {
  document.getElementById('supplierId').value = id;
  document.getElementById('supplierName').value = name;
  document.getElementById('supplierPhone').value = phone;
  document.getElementById('supplierAddress').value = address;
  document.getElementById('supplierOpeningBalanceIQD').value = openingBalanceIqd;
  convertSupplierDebt('iqd');
  document.getElementById('supplierModalTitle').textContent = '✏️ دەستکاریکردنی کۆمپانیا';
  openModal('supplierModal');
}

function convertSupplierDebt(fromCurrency) {
  const ratePerDollar = getExchangeRate() / 100;
  const iqdInput = document.getElementById('supplierOpeningBalanceIQD');
  const usdInput = document.getElementById('supplierOpeningBalanceUSD');
  if (!iqdInput || !usdInput || ratePerDollar <= 0) return;

  if (fromCurrency === 'iqd') {
    const iqd = parseFloat(iqdInput.value) || 0;
    usdInput.value = iqd > 0 ? (iqd / ratePerDollar).toFixed(2) : '0';
  } else {
    const usd = parseFloat(usdInput.value) || 0;
    iqdInput.value = usd > 0 ? String(Math.round(usd * ratePerDollar)) : '0';
  }
}

async function saveSupplier(e) {
  e.preventDefault();
  const id = document.getElementById('supplierId').value;
  const data = {
    name: document.getElementById('supplierName').value,
    phone: document.getElementById('supplierPhone').value,
    address: document.getElementById('supplierAddress').value,
    opening_balance_iqd: parseFloat(document.getElementById('supplierOpeningBalanceIQD').value) || 0
  };

  try {
    if (id) {
      await apiCall(`/suppliers/${id}`, 'PUT', data);
      showToast('کۆمپانیا نوێکرایەوە');
    } else {
      await apiCall('/suppliers', 'POST', data);
      showToast('کۆمپانیا زیادکرا');
    }
    closeModal('supplierModal');
    loadSuppliers();
  } catch (err) {
    showToast(err.message || 'هەڵەیەک ڕوویدا', 'error');
  }
}

function deleteSupplier(id, name) {
  document.getElementById('deleteMessage').textContent = `ئایا دڵنیای لە سڕینەوەی کۆمپانیای "${name}"؟`;
  document.getElementById('confirmDeleteBtn').onclick = async () => {
    try {
      await apiCall(`/suppliers/${id}`, 'DELETE');
      showToast('کۆمپانیا سڕایەوە');
      closeModal('deleteModal');
      loadSuppliers();
    } catch (err) {
      showToast('هەڵە لە سڕینەوە', 'error');
    }
  };
  openModal('deleteModal');
}

// ===========================
// DROPDOWNS
// ===========================
async function loadCategoriesDropdown(targetId = null) {
  try {
    const result = await apiCall('/categories');
    const categories = result.data;
    
    const filterSelect = document.getElementById('filterCategory');
    if (filterSelect) {
      const currentFilterVal = filterSelect.value;
      filterSelect.innerHTML = '<option value="">هەمووی</option>' +
        categories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
      filterSelect.value = currentFilterVal;
    }

    if (targetId) {
      const productSelect = document.getElementById(targetId);
      if (productSelect) {
        productSelect.innerHTML = '<option value="">هەڵبژێرە...</option>' +
          categories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
      }
    } else {
      const productSelect = document.getElementById('productCategory');
      if (productSelect) {
        const currentVal = productSelect.value;
        productSelect.innerHTML = '<option value="">هەڵبژێرە...</option>' +
          categories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
        productSelect.value = currentVal;
      }
    }
  } catch (err) {
    console.error('Error loading categories:', err);
  }
}

// ===========================
// UTILITIES
// ===========================
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function escapeJs(str) {
  if (!str) return '';
  return str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

// =============================================
// 🔐 AUTHENTICATION & SESSION MANAGEMENT
// =============================================

function checkAuthState() {
  const token = localStorage.getItem('autopart_auth_token');
  const userStr = localStorage.getItem('autopart_auth_user');
  const overlay = document.getElementById('loginOverlay');

  if (token && userStr) {
    try {
      const user = JSON.parse(userStr);
      updateUserUI(user);
      if (overlay) overlay.classList.add('hidden');
      return true;
    } catch (e) {
      localStorage.removeItem('autopart_auth_token');
      localStorage.removeItem('autopart_auth_user');
    }
  }

  if (overlay) {
    overlay.classList.remove('hidden');
    const userInput = document.getElementById('loginUsername');
    if (userInput && !userInput.value) userInput.value = 'admin';
    const passInput = document.getElementById('loginPassword');
    if (passInput) passInput.focus();
  }
  return false;
}

function updateUserUI(user) {
  if (!user) return;
  const nameEl = document.getElementById('currentUserName');
  const roleEl = document.getElementById('currentUserRole');
  const avatarEl = document.getElementById('currentUserAvatar');

  if (nameEl) nameEl.textContent = user.fullName || user.username || 'ئەدمین';
  if (roleEl) roleEl.textContent = user.role === 'admin' ? 'بەڕێوەبەری سەرەکی' : 'کارمەند';
  if (avatarEl) {
    const firstChar = (user.username || 'A').charAt(0).toUpperCase();
    avatarEl.textContent = firstChar;
  }
  if (typeof applyDashboardLayout === 'function') {
    applyDashboardLayout();
  }
}

async function submitLogin(e) {
  if (e) e.preventDefault();

  const usernameInput = document.getElementById('loginUsername');
  const passwordInput = document.getElementById('loginPassword');
  const submitBtn = document.getElementById('loginSubmitBtn');

  const username = usernameInput ? usernameInput.value.trim() : '';
  const password = passwordInput ? passwordInput.value.trim() : '';

  if (!username || !password) {
    showLoginAlert('تکایە ناوی بەکارهێنەر و وشەی نهێنی بنووسە', 'error');
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>کەمێک چاوەڕوانبە... ⏳</span>';
  }

  try {
    const res = await apiCall('/auth/login', 'POST', { username, password });

    if (res && res.success && res.token) {
      localStorage.setItem('autopart_auth_token', res.token);
      localStorage.setItem('autopart_auth_user', JSON.stringify(res.user));

      updateUserUI(res.user);
      if (passwordInput) passwordInput.value = '';
      showLoginAlert(res.message || 'چوونەژوورەوە سەرکەوتوو بوو', 'success');

      setTimeout(() => {
        const overlay = document.getElementById('loginOverlay');
        if (overlay) overlay.classList.add('hidden');
        showToast('بەخێربێیت بۆ سیستەمی Auto Part! 👋', 'success');
        initExchangeRate();
        loadDashboard();
        loadCategoriesDropdown();
      }, 500);

    } else {
      showLoginAlert((res && res.message) ? res.message : 'ناوی بەکارهێنەر یان وشەی نهێنی هەڵەیە!', 'error');
    }
  } catch (err) {
    showLoginAlert(err.message || 'هەڵەیەک ڕوویدا لە کاتی پەیوەندی کردن', 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>چوونەژوورەوە 🔓</span>';
    }
  }
}

function showLoginAlert(msg, type = 'error') {
  const alertEl = document.getElementById('loginAlert');
  if (!alertEl) return;
  alertEl.textContent = (type === 'error' ? '⚠️ ' : '✅ ') + msg;
  alertEl.className = `login-alert ${type}`;
  alertEl.style.display = 'flex';
}

function togglePasswordVisibility() {
  const passInput = document.getElementById('loginPassword');
  if (!passInput) return;
  if (passInput.type === 'password') {
    passInput.type = 'text';
  } else {
    passInput.type = 'password';
  }
}

function toggleAccountMenu(event) {
  if (event) event.stopPropagation();

  const menu = document.getElementById('accountMenu');
  const toggle = document.getElementById('accountMenuToggle');
  if (!menu || !toggle) return;

  const isOpen = menu.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(isOpen));
}

function closeAccountMenu() {
  const menu = document.getElementById('accountMenu');
  const toggle = document.getElementById('accountMenuToggle');
  if (!menu || !toggle) return;

  menu.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
}

function handleLogout(showNotification = true) {
  closeAccountMenu();
  localStorage.removeItem('autopart_auth_token');
  localStorage.removeItem('autopart_auth_user');

  const overlay = document.getElementById('loginOverlay');
  if (overlay) overlay.classList.remove('hidden');

  const alertEl = document.getElementById('loginAlert');
  if (alertEl) alertEl.style.display = 'none';

  const passInput = document.getElementById('loginPassword');
  if (passInput) {
    passInput.value = '';
    passInput.type = 'password';
  }

  const userInput = document.getElementById('loginUsername');
  if (userInput) userInput.value = 'admin';

  if (showNotification) {
    showToast('دەرچوون سەرکەوتوو بوو. سەردانێکی خۆش! 👋', 'info');
  }
}



// =============================================
// DARK MODE
// =============================================
function toggleDarkMode() {
  const html = document.documentElement;
  const isDark = html.getAttribute('data-theme') === 'dark';
  if (isDark) {
    html.removeAttribute('data-theme');
    localStorage.setItem('autopart-theme', 'light');
    updateDarkModeButton(false);
  } else {
    html.setAttribute('data-theme', 'dark');
    localStorage.setItem('autopart-theme', 'dark');
    updateDarkModeButton(true);
  }
}

function updateDarkModeButton(isDark) {
  const btn = document.querySelector('.dark-mode-toggle');
  if (!btn) return;
  const icon = btn.querySelector('.toggle-icon');
  const label = btn.querySelector('.toggle-label');
  if (icon) icon.textContent = isDark ? '☀️' : '🌙';
  if (label) label.textContent = isDark ? 'ڕووناکی' : 'تاریکی';
}

// Apply saved theme on load
(function initDarkMode() {
  const saved = localStorage.getItem('autopart-theme');
  if (saved === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    // Update button after DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function() {
        updateDarkModeButton(true);
      });
    } else {
      updateDarkModeButton(true);
    }
  }
})();


// =============================================
// ADVANCED ALTERNATIVE / REPLACEMENT PARTS FINDER
// =============================================
function normalizePartToken(str) {
  return String(str || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function getProductPartTokens(p) {
  const rawList = [p.part_number || ''];
  if (p.alt_part_numbers) {
    String(p.alt_part_numbers).split(/[,;\n/|]+/).forEach(x => rawList.push(x));
  }
  return [...new Set(rawList.map(normalizePartToken).filter(t => t.length >= 3))];
}

function getModelTokens(modelStr) {
  const stop = new Set(['the', 'and', 'for', 'all', 'universal', 'گشتی', 'suv', '2015', '2016', '2017', '2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026']);
  return String(modelStr || '')
    .toLowerCase()
    .split(/[^a-z0-9\u0600-\u06FF]+/)
    .filter(w => w.length >= 3 && !stop.has(w));
}

function findAlternativeProducts(target, catalog) {
  const list = Array.isArray(catalog) ? catalog : (window._allProductsCache || getLocalData('products', []));
  if (!target || !list.length) return [];

  const targetId = target.id != null ? String(target.id) : '';
  const targetTokens = getProductPartTokens(target);
  const targetModels = getModelTokens(target.model);
  const targetCat = target.category_id != null ? String(target.category_id) : '';
  const targetBrand = String(target.brand || '').trim().toLowerCase();

  const matches = [];

  for (const cand of list) {
    if (targetId && String(cand.id) === targetId) continue;
    if (Number(cand.quantity || 0) <= 0) continue;

    let score = 0;
    let reason = '';

    const candTokens = getProductPartTokens(cand);
    const exactShared = targetTokens.filter(t => candTokens.includes(t));

    if (exactShared.length > 0) {
      score = 100;
      reason = `هاوتای OEM (${exactShared[0]})`;
    } else if (targetTokens.length && candTokens.length) {
      // Check numeric core match (e.g. AF-TY-17801 vs 17801)
      const targetNums = targetTokens.map(t => t.replace(/[^0-9]/g, '')).filter(n => n.length >= 4);
      const candNums = candTokens.map(t => t.replace(/[^0-9]/g, '')).filter(n => n.length >= 4);
      const sharedNum = targetNums.find(n => candNums.includes(n));
      if (sharedNum && (!targetCat || String(cand.category_id) === targetCat)) {
        score = 80;
        reason = `هەمان کۆدی پارچە (${sharedNum})`;
      }
    }

    if (score === 0 && targetCat && String(cand.category_id) === targetCat && targetModels.length) {
      const candModels = getModelTokens(cand.model);
      const sharedModel = targetModels.find(m => candModels.includes(m));
      if (sharedModel) {
        const candBrand = String(cand.brand || '').trim().toLowerCase();
        score = (candBrand && targetBrand && candBrand !== targetBrand) ? 65 : 55;
        reason = `هەمان مۆدێل و جۆر (${sharedModel})`;
      }
    }

    if (score > 0) {
      matches.push({ product: cand, score, reason });
    }
  }

  matches.sort((a, b) => b.score - a.score || Number(b.product.quantity) - Number(a.product.quantity));
  return matches.slice(0, 8);
}

let _altPartsSelectCallback = null;

async function openAlternativePartsModal(productId, onSelectCallback = null) {
  _altPartsSelectCallback = typeof onSelectCallback === 'function' ? onSelectCallback : null;

  let catalog = (typeof posSellState !== 'undefined' && Array.isArray(posSellState.products) && posSellState.products.length)
    ? posSellState.products
    : (window._allProductsCache || []);

  if (!catalog.length) {
    try {
      const res = await apiCall('/products?limit=10000');
      catalog = (res && res.data) ? res.data : [];
      window._allProductsCache = catalog;
    } catch (_) {
      catalog = getLocalData('products', []);
    }
  }

  const target = catalog.find(p => String(p.id) === String(productId));
  if (!target) {
    showToast('بەرهەم نەدۆزرایەوە', 'error');
    return;
  }

  const alts = findAlternativeProducts(target, catalog);
  const banner = document.getElementById('altPartsSourceBanner');
  const listEl = document.getElementById('altPartsListContainer');

  if (banner) {
    banner.innerHTML = `
      <div>
        <div style="font-size:12px;color:var(--text-light)">کاڵای داواکراو:</div>
        <strong>${escapeHtml(target.name)}</strong>
        <span class="alt-part-chip">${escapeHtml(target.part_number || '-')}</span>
        ${target.brand ? `<span class="alt-brand-chip">${escapeHtml(target.brand)}</span>` : ''}
      </div>
      <span class="badge ${Number(target.quantity) <= 0 ? 'badge-danger' : 'badge-warning'}">مەخزەن: ${Number(target.quantity || 0)}</span>
    `;
  }

  if (listEl) {
    if (!alts.length) {
      listEl.innerHTML = `
        <div style="text-align:center;padding:28px;color:var(--text-light)">
          <div style="font-size:32px;margin-bottom:6px">🔍</div>
          <div>هیچ جێگرەوەیەکی بەردەست لە مەخزەندا نەدۆزرایەوە.</div>
          <small>بۆ بەستنەوە، دەتوانیت ژمارەی OEM / جێگرەوە لە دەستکاریکردنی بەرهەم بنووسیت.</small>
        </div>
      `;
    } else {
      window._lastAltMatches = alts.map(a => a.product);
      listEl.innerHTML = alts.map((item, idx) => {
        const p = item.product;
        const thumb = p.photo || p.image_url || '';
        const actionLabel = _altPartsSelectCallback ? '➕ زیادکردن بۆ وەسڵ' : '🛒 فرۆشتن لە POS';
        return `
          <div class="alt-part-card">
            <div class="alt-part-thumb">
              ${thumb ? `<img src="${escapeHtml(thumb)}" alt="">` : '⚙️'}
            </div>
            <div class="alt-part-info">
              <div class="alt-part-title">${escapeHtml(p.name)}</div>
              <div class="alt-part-meta">
                <span class="alt-part-chip">${escapeHtml(p.part_number || '-')}</span>
                ${p.brand ? `<span class="alt-brand-chip">${escapeHtml(p.brand)}</span>` : ''}
                <span class="alt-reason-chip">✨ ${escapeHtml(item.reason)}</span>
              </div>
              <div class="alt-part-sub">مۆدێل: ${escapeHtml(p.model || '-')} &bull; شوێن: ${escapeHtml(p.location || '-')}</div>
            </div>
            <div class="alt-part-right">
              <div class="alt-part-price">${Number(p.sell_price_iqd || 0).toLocaleString()} د.ع</div>
              <div class="badge badge-success">مەخزەن: ${Number(p.quantity || 0)}</div>
              <button type="button" class="btn btn-primary btn-sm" onclick="pickAlternativeProduct(${idx})">${actionLabel}</button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  openModal('altPartsModal');
}

function pickAlternativeProduct(idx) {
  const prod = (window._lastAltMatches || [])[idx];
  if (!prod) return;
  closeModal('altPartsModal');
  if (_altPartsSelectCallback) {
    _altPartsSelectCallback(prod);
    return;
  }
  if (typeof handlePosModule === 'function') {
    handlePosModule('pos-sell');
    setTimeout(() => {
      if (typeof addProductToPosSellCart === 'function') {
        addProductToPosSellCart(prod.id);
        showToast(`✅ جێگرەوە زیادکرا: ${prod.name}`, 'success');
      }
    }, 180);
  }
}

// =============================================================================
// CAR-FITMENT EDITOR & SEARCH HELPERS (ئۆتۆمبێلە گونجاوەکان)
// =============================================================================
function formatCarFitLabel(car) {
  if (!car) return '';
  const makeModel = [car.make, car.model].filter(Boolean).join(' ');
  const yf = car.year_from ? String(car.year_from) : '';
  const yt = car.year_to ? String(car.year_to) : '';
  let years = '';
  if (yf && yt) years = yf === yt ? yf : `${yf}–${yt}`;
  else if (yf) years = `${yf}+`;
  else if (yt) years = `تا ${yt}`;
  return years ? `${makeModel} (${years})` : makeModel;
}

function addProductCarRow(car = {}) {
  const list = document.getElementById('productCarsList');
  if (!list) return;
  const row = document.createElement('div');
  row.className = 'product-car-row';
  row.innerHTML = `
    <input type="text" class="car-make-input" list="carMakeSuggestions" placeholder="کۆمپانیا (Toyota)" value="${escapeHtml(car.make || '')}">
    <input type="text" class="car-model-input" list="carModelSuggestions" placeholder="مۆدێل (Corolla)" value="${escapeHtml(car.model || '')}">
    <input type="number" class="car-yfrom-input" placeholder="لە ساڵی" min="1950" max="2035" value="${car.year_from ? escapeHtml(String(car.year_from)) : ''}">
    <input type="number" class="car-yto-input" placeholder="تا ساڵی" min="1950" max="2035" value="${car.year_to ? escapeHtml(String(car.year_to)) : ''}">
    <button type="button" class="btn btn-danger btn-icon btn-sm" onclick="this.parentElement.remove()" title="سڕینەوە">🗑️</button>
  `;
  list.appendChild(row);
}

function renderProductCarsEditor(cars) {
  const list = document.getElementById('productCarsList');
  if (!list) return;
  list.innerHTML = '';
  if (Array.isArray(cars) && cars.length > 0) {
    cars.forEach(c => addProductCarRow(c));
  } else {
    addProductCarRow({});
  }
}

function readProductCarsFromEditor() {
  const list = document.getElementById('productCarsList');
  if (!list) return [];
  const rows = [...list.querySelectorAll('.product-car-row')];
  return rows.map(row => {
    const make = (row.querySelector('.car-make-input')?.value || '').trim();
    const model = (row.querySelector('.car-model-input')?.value || '').trim();
    const yfRaw = (row.querySelector('.car-yfrom-input')?.value || '').trim();
    const ytRaw = (row.querySelector('.car-yto-input')?.value || '').trim();
    const yf = yfRaw ? parseInt(yfRaw, 10) : null;
    const yt = ytRaw ? parseInt(ytRaw, 10) : null;
    return {
      make,
      model,
      year_from: Number.isInteger(yf) ? yf : null,
      year_to: Number.isInteger(yt) ? yt : null
    };
  }).filter(c => c.make.length > 0 || c.model.length > 0);
}

function matchesCarFitFilter(product, makeFilter, modelFilter, yearFilter) {
  const m = String(makeFilter || '').toLowerCase().trim();
  const mod = String(modelFilter || '').toLowerCase().trim();
  const yr = parseInt(yearFilter, 10);
  const hasYr = Number.isInteger(yr) && yr >= 1950 && yr <= 2100;
  if (!m && !mod && !hasYr) return true;

  const cars = Array.isArray(product?.cars) ? product.cars : [];
  return cars.some(c => {
    const cMake = String(c.make || '').toLowerCase();
    const cModel = String(c.model || '').toLowerCase();
    if (m && !cMake.includes(m)) return false;
    if (mod && !cModel.includes(mod)) return false;
    if (hasYr) {
      if (c.year_from !== null && c.year_from !== undefined && Number(c.year_from) > yr) return false;
      if (c.year_to !== null && c.year_to !== undefined && Number(c.year_to) < yr) return false;
    }
    return true;
  });
}

async function loadCarFitSuggestions() {
  try {
    const res = await apiCall('/products/meta/cars');
    if (!res || !res.success || !res.data) return;
    const makeList = document.getElementById('carMakeSuggestions');
    const modelList = document.getElementById('carModelSuggestions');
    if (makeList && Array.isArray(res.data.makes)) {
      makeList.innerHTML = res.data.makes.map(m => `<option value="${escapeHtml(m)}">`).join('');
    }
    if (modelList && Array.isArray(res.data.models)) {
      modelList.innerHTML = res.data.models.map(m => `<option value="${escapeHtml(m)}">`).join('');
    }
  } catch (err) {
    // Ignore when offline
  }
}
