// =============================================
// Auto Part - Multi-Language Support (KU / AR / EN)
// =============================================

(function () {
  const STORAGE_KEY = 'autopart-lang';
  let currentLang = localStorage.getItem(STORAGE_KEY) || 'ku';
  if (!['ku', 'ar', 'en'].includes(currentLang)) currentLang = 'ku';

  // Exact phrase dictionary: Kurdish -> { ar, en }
  const DICT = {
    // App & Login
    'Auto Part - سیستەمی بەڕێوەبردنی مەخزەن': { ar: 'Auto Part - نظام إدارة المخزن', en: 'Auto Part - Inventory Management System' },
    'سیستەمی بەڕێوەبردنی مەخزەن': { ar: 'نظام إدارة المخزن', en: 'Inventory Management System' },
    '🔐 چوونەژوورەوە بۆ سیستەم': { ar: '🔐 تسجيل الدخول إلى النظام', en: '🔐 System Login' },
    'ناوی بەکارهێنەر (Username)': { ar: 'اسم المستخدم (Username)', en: 'Username' },
    'ناوی بەکارهێنەر': { ar: 'اسم المستخدم', en: 'Username' },
    'وشەی نهێنی (Password)': { ar: 'كلمة المرور (Password)', en: 'Password' },
    'ئیمەیڵ (Email)': { ar: 'البريد الإلكتروني (Email)', en: 'Email' },
    'ناردنی کۆدی پشتڕاستکردنەوە 📧': { ar: 'إرسال رمز التحقق 📧', en: 'Send Verification Code 📧' },
    '📩 کۆدی پشتڕاستکردنەوە نێردرا بۆ:': { ar: '📩 تم إرسال رمز التحقق إلى:', en: '📩 Verification code sent to:' },
    '🔑 کۆدی پشتڕاستکردنەوە:': { ar: '🔑 رمز التحقق:', en: '🔑 Verification Code:' },
    'کۆدی ٦ ژمارەیی (Verification Code)': { ar: 'رمز التحقق (6 أرقام)', en: '6-Digit Verification Code' },
    'پشتڕاستکردنەوە و چوونەژوورەوە ✅': { ar: 'تحقق وتسجيل الدخول ✅', en: 'Verify & Login ✅' },
    '🔄 ناردنەوەی کۆد': { ar: '🔄 إعادة إرسال الرمز', en: '🔄 Resend Code' },
    '↩️ گەڕانەوە': { ar: '↩️ رجوع', en: '↩️ Back' },
    'چوونەژوورەوە 🔓': { ar: 'تسجيل الدخول 🔓', en: 'Login 🔓' },
    'سیستەمی کۆگای Auto Part • پارێزراوە': { ar: 'نظام مخزن Auto Part • محمي', en: 'Auto Part Inventory System • Protected' },

    // Topbar & Navigation
    'داشبۆرد': { ar: 'لوحة التحكم', en: 'Dashboard' },
    '📊 داشبۆرد': { ar: '📊 لوحة التحكم', en: '📊 Dashboard' },
    'بەرهەمەکان': { ar: 'المنتجات', en: 'Products' },
    'بەسەرچوون': { ar: 'تاريخ الانتهاء', en: 'Expiry' },
    'جۆرەکان': { ar: 'الفئات', en: 'Categories' },
    'کۆمپانیاکان': { ar: 'الشركات', en: 'Suppliers' },
    'فرۆشتن': { ar: 'المبيعات', en: 'Sales' },
    'کڕیار و قەرز': { ar: 'العملاء والديون', en: 'Customers & Debt' },
    'کڕینی کاڵا': { ar: 'شراء البضائع', en: 'Purchases' },
    'پارە سەرفکردن': { ar: 'المصروفات', en: 'Expenses' },
    'گەڕاندنەوە': { ar: 'المرتجعات', en: 'Returns' },
    'ڕاپۆرتی کاش': { ar: 'تقرير الصندوق', en: 'Cash Report' },
    'ڕێکخستنەکان': { ar: 'الإعدادات', en: 'Settings' },
    'شێوازی ڕووکار': { ar: 'المظهر', en: 'Theme' },
    'زمان': { ar: 'اللغة', en: 'Language' },
    'ڕێبەری سیستەم': { ar: 'دليل النظام', en: 'System Guide' },
    'تاریکی': { ar: 'الوضع الداكن', en: 'Dark' },
    'ڕووناکی': { ar: 'الوضع الفاتح', en: 'Light' },
    'تاریکی / ڕووناکی': { ar: 'داكن / فاتح', en: 'Dark / Light' },
    '١٠٠$ =': { ar: '$100 =', en: '$100 =' },
    'دینار': { ar: 'دينار', en: 'IQD' },
    'دۆلار': { ar: 'دولار', en: 'USD' },
    '🧮 حاسیبە': { ar: '🧮 حاسبة', en: '🧮 Calculator' },
    'حاسیبەی خێرای دۆلار بۆ دینار': { ar: 'حاسبة سريعة من الدولار إلى الدينار', en: 'Quick USD to IQD Converter' },
    'ئەدمین': { ar: 'المدير', en: 'Admin' },
    'بەڕێوەبەر': { ar: 'المشرف', en: 'Administrator' },
    '🚪 دەرچوون': { ar: '🚪 تسجيل الخروج', en: '🚪 Logout' },
    'سەرەکی': { ar: 'الرئيسية', en: 'Main' },

    // 30-Module Launcher
    '🖥️ بەشەکانی سیستەمی کۆگا و کاشێر': { ar: '🖥️ أقسام نظام المخزن والكاشير', en: '🖥️ Inventory & POS Modules' },
    '٣٠ بەشی سەرەکی': { ar: '٣٠ قسماً رئيسياً', en: '30 Core Modules' },
    'کاڵا فرۆشتن': { ar: 'بيع المواد', en: 'POS Sell' },
    'وەسڵە فرۆشراوەکان': { ar: 'فواتير المبيعات', en: 'Sales Invoices' },
    'پارەوەرگرتن لە کاشێر': { ar: 'استلام النقد من الكاشير', en: 'Cashier Handover' },
    'بەهەدەرکراوەکان': { ar: 'التوالف والمفقودات', en: 'Damaged / Waste' },
    'نرخ بۆ سەر ڕەفە': { ar: 'تسعيرة الرفوف', en: 'Shelf Price Tags' },
    'دروستکردنی بارکۆد': { ar: 'إنشاء الباركود', en: 'Barcode Generator' },
    'ناساندنی کاڵای نوێ': { ar: 'تعريف مادة جديدة', en: 'Add New Item' },
    'لیستی کاڵاکان': { ar: 'قائمة المواد', en: 'Items List' },
    'وەسڵەکڕدراوەکان': { ar: 'فواتير المشتريات', en: 'Purchase Invoices' },
    'قەرزی کۆمپانیاکان': { ar: 'ديون الشركات', en: 'Company Debts' },
    'لیستی قەرزدارەکان': { ar: 'قائمة المدينين', en: 'Debtors List' },
    'وەرگرتنەوەی قەرز': { ar: 'تحصيل الديون', en: 'Debt Collection' },
    'ئاگاداری قیست': { ar: 'تنبيهات الأقساط', en: 'Installment Alerts' },
    'داشبۆردی قیست': { ar: 'لوحة الأقساط', en: 'Installment Dashboard' },
    'ڕاپۆرتی قیست': { ar: 'تقرير الأقساط', en: 'Installment Report' },
    'قاسە': { ar: 'الخزينة', en: 'Safe / Cashbox' },
    'قازانجەکان': { ar: 'الأرباح', en: 'Profits' },
    'بەسەرچووەکان': { ar: 'المنتهية الصلاحية', en: 'Expired Items' },
    'کاڵا کەمبووەکان': { ar: 'النواقص والمواد القليلة', en: 'Low Stock Items' },
    'جەردی فرۆشراوەکان': { ar: 'جرد المبيعات', en: 'Sales Audit' },
    'کشف حساب پارە': { ar: 'كشف حساب النقد', en: 'Cash Statement' },
    'کشف حساب کریار': { ar: 'كشف حساب العميل', en: 'Customer Statement' },
    'کشف حساب کرین': { ar: 'كشف حساب المشتريات', en: 'Purchase Statement' },
    'جەردی کڕدراوەکان': { ar: 'جرد المشتريات', en: 'Purchase Audit' },
    'ڕاپۆرتی پارە': { ar: 'التقرير المالي', en: 'Financial Report' },
    'جەردکردن': { ar: 'الجرد الفعلي', en: 'Stocktaking' },
    'بەکارهێنەری سیستەم': { ar: 'مستخدمو النظام', en: 'System Users' },
    'پاشەکەوتی داتاکان': { ar: 'النسخ الاحتياطي', en: 'Data Backup' },

    // Dashboard Alerts & Reports
    'پێویستی بە پێکردنەوەی ستۆک': { ar: 'بحاجة إلى إعادة تعبئة المخزون', en: 'Needs Stock Replenishment' },
    'گرنگترین ئاگادارییەکان': { ar: 'أهم التنبيهات', en: 'Top Alerts' },
    '📋 هەموو ئاگادارییەکان': { ar: '📋 جميع التنبيهات', en: '📋 All Alerts' },
    'بەرهەم': { ar: 'المنتج', en: 'Product' },
    'جۆر': { ar: 'الفئة', en: 'Category' },
    'ماوە': { ar: 'المتبقي', en: 'Remaining' },
    'کەمترین ستۆک': { ar: 'الحد الأدنى للمخزون', en: 'Min Stock' },
    'دۆخ': { ar: 'الحالة', en: 'Status' },
    'داتاکان باردەکرێن...': { ar: 'جارٍ تحميل البيانات...', en: 'Loading data...' },
    'کۆمپانیای Auto Part': { ar: 'شركة Auto Part', en: 'Auto Part Company' },
    'کارمەند: ئەدمین': { ar: 'الموظف: المدير', en: 'Staff: Admin' },
    'راپۆرتی ستۆک': { ar: 'تقرير المخزون', en: 'Stock Report' },
    'ڕاپۆرتی تەواو': { ar: 'التقرير الكامل', en: 'Full Report' },
    '📑 ئاگاداری کەمی و نەماوی ستۆک': { ar: '📑 تنبيه نقص ونفاد المخزون', en: '📑 Low & Out-of-Stock Alert' },
    '🖨️ چاپکردن': { ar: '🖨️ طباعة', en: '🖨️ Print' },
    '✖️ داخستن': { ar: '✖️ إغلاق', en: '✖️ Close' },
    '⚠️ راپۆرتی ستۆک': { ar: '⚠️ تقرير المخزون', en: '⚠️ Stock Report' },
    '📦 راپۆرتی کۆی بەرهەمەکان': { ar: '📦 تقرير إجمالي المنتجات', en: '📦 Total Products Report' },
    '🔢 راپۆرتی کۆی دانە': { ar: '🔢 تقرير إجمالي القطع', en: '🔢 Total Quantity Report' },
    '📁 هەموو جۆرەکان': { ar: '📁 جميع الفئات', en: '📁 All Categories' },
    '🏢 هەموو کۆمپانیاکان': { ar: '🏢 جميع الشركات', en: '🏢 All Suppliers' },
    'ئاگاداری بۆ بەڕێوەبەر:': { ar: 'تنبيه للإدارة:', en: 'Manager Alert:' },
    'ژمارەی پارچە': { ar: 'رقم القطعة', en: 'Part No.' },
    'ماوە لە ستۆک': { ar: 'المتبقي في المخزون', en: 'In Stock' },
    'نرخی کڕین': { ar: 'سعر الشراء', en: 'Buy Price' },
    'شوێن': { ar: 'الموقع', en: 'Location' },
    'کردار': { ar: 'إجراء', en: 'Action' },
    'کردارەکان': { ar: 'الإجراءات', en: 'Actions' },

    // Products / Categories / Suppliers / Sales
    '⚙️ لیستی بەرهەمەکان': { ar: '⚙️ قائمة المنتجات', en: '⚙️ Products List' },
    '➕ زیادکردنی بەرهەم': { ar: '➕ إضافة منتج', en: '➕ Add Product' },
    '📊 هەناردە بۆ Excel': { ar: '📊 تصدير إلى Excel', en: '📊 Export to Excel' },
    '📥 هاوردەکردن لە Excel': { ar: '📥 استيراد من Excel', en: '📥 Import from Excel' },
    '📄 نموونەی Excel': { ar: '📄 نموذج Excel', en: '📄 Excel Template' },
    'جۆر:': { ar: 'الفئة:', en: 'Category:' },
    'هەمووی': { ar: 'الكل', en: 'All' },
    'بارودۆخی ستۆک:': { ar: 'حالة المخزون:', en: 'Stock Status:' },
    'هەیە': { ar: 'متوفر', en: 'In Stock' },
    'کەمە': { ar: 'منخفض', en: 'Low' },
    'نەماوە': { ar: 'نفد', en: 'Out of Stock' },
    '🔄 ڕیسێت': { ar: '🔄 إعادة تعيين', en: '🔄 Reset' },
    'مۆدێل': { ar: 'الموديل', en: 'Model' },
    'دانە': { ar: 'قطعة', en: 'pcs' },
    'نرخی کڕین (IQD)': { ar: 'سعر الشراء (IQD)', en: 'Buy Price (IQD)' },
    'نرخی فرۆشتن (IQD)': { ar: 'سعر البيع (IQD)', en: 'Sell Price (IQD)' },
    'نرخی فرۆشتن ($)': { ar: 'سعر البيع ($)', en: 'Sell Price ($)' },
    'هیچ بەرهەمێک نەدۆزرایەوە': { ar: 'لم يتم العثور على منتجات', en: 'No products found' },
    'بەرهەمی نوێ زیاد بکە': { ar: 'إضافة منتج جديد', en: 'Add a new product' },
    '📁 لیستی جۆرەکان': { ar: '📁 قائمة الفئات', en: '📁 Categories List' },
    '➕ زیادکردنی جۆر': { ar: '➕ إضافة فئة', en: '➕ Add Category' },
    'کۆی ژمارەی کارتۆن': { ar: 'عدد الكراتين', en: 'Total Cartons' },
    'دانە ناو کارتۆن': { ar: 'القطع داخل الكرتون', en: 'Pieces per Carton' },
    'کۆی ژمارەی دانە': { ar: 'إجمالي القطع', en: 'Total Pieces' },
    'یەکە (Unit)': { ar: 'الوحدة (Unit)', en: 'Unit' },
    'ناوی کۆمپانیا (Supplier)': { ar: 'اسم الشركة (المورد)', en: 'Supplier' },
    '⭐ بۆ لیستی تایبەت': { ar: '⭐ للقائمة الخاصة', en: '⭐ Add to Special List' },
    'وەسف / تێبینی لەسەر کاڵا': { ar: 'ملاحظات على المادة', en: 'Description / Product Notes' },
    'بەتاڵکردنەوەی خانەکان': { ar: 'تفريغ الحقول بعد الحفظ', en: 'Clear Fields on Save' },
    'گۆڕینی ئۆتۆماتیکی کیبۆرد': { ar: 'تبديل لوحة المفاتيح تلقائياً', en: 'Auto Keyboard Switch' },
    'گۆڕینی نرخی سێت بۆ دانە': { ar: 'تحويل سعر الطقم إلى مفرد', en: 'Convert Set Price to Unit' },
    '➕ زیادکردنی وەسڵ': { ar: '➕ إضافة فاتورة', en: '➕ Add Invoice' },
    'بە جۆری کڕین:': { ar: 'نوع الشراء:', en: 'Purchase Type:' },
    'گەڕان بە ناوی کۆمپانیا:': { ar: 'بحث باسم الشركة:', en: 'Search by Supplier:' },
    'گەڕان بە ناو و بارکۆد:': { ar: 'بحث بالاسم والباركود:', en: 'Search Name & Barcode:' },
    '🔍 گەڕان بە بەروار': { ar: '🔍 بحث بالتاريخ', en: '🔍 Search by Date' },
    'ژمارەی وەسڵ': { ar: 'رقم الفاتورة', en: 'Invoice #' },
    'وێنەی وەسڵ': { ar: 'صورة الفاتورة', en: 'Invoice Photo' },
    'جۆری وەسڵ': { ar: 'نوع الفاتورة', en: 'Invoice Type' },
    'مجموع وەسڵ دینار': { ar: 'إجمالي الفاتورة (IQD)', en: 'Total (IQD)' },
    'مجموع وەسڵ دۆلار': { ar: 'إجمالي الفاتورة (USD)', en: 'Total (USD)' },
    'کرێی زیادە': { ar: 'أجور إضافية', en: 'Extra Fee' },
    'بینین': { ar: 'عرض', en: 'View' },
    '👥 قەرزە نەهاتوەکان': { ar: '👥 الديون غير المسددة', en: '👥 Unpaid Debts' },
    'پیشاندانی هەمووی': { ar: 'عرض الكل', en: 'Show All' },
    'گەڕان بە ژمارەی مۆبایل:': { ar: 'بحث برقم الهاتف:', en: 'Search by Phone:' },
    'گەڕان بە ناو:': { ar: 'بحث بالاسم:', en: 'Search by Name:' },
    'گەڕان بە بەش:': { ar: 'بحث بالقسم:', en: 'Search by Section:' },
    'گەڕان بە کەفیل:': { ar: 'بحث بالكفيل:', en: 'Search by Guarantor:' },
    'لابردنی حساب سفرەکان': { ar: 'إخفاء الحسابات الصفرية', en: 'Hide Zero Balances' },
    'کۆی پارە لە قەرزدا': { ar: 'إجمالي الديون', en: 'Total in Debt' },
    'کەفیل': { ar: 'الكفيل', en: 'Guarantor' },
    'بەش': { ar: 'القسم', en: 'Section' },
    '📄 ڕاپۆرتی هەژمار': { ar: '📄 كشف حساب', en: '📄 Account Statement' },
    'ژمارەی جێگرەوە / OEM (Alternative #)': { ar: 'أرقام البديل / OEM', en: 'Alternative / OEM Part #' },
    '🔄 جێگرەوەی بەردەست (Alternative Parts Finder)': { ar: '🔄 البدائل المتوفرة (Alternative Parts)', en: '🔄 Available Alternatives' },
    '📊 داخستنی ڕۆژانە': { ar: '📊 الإغلاق اليومي', en: '📊 Daily Closing' },
    'داخستنی ڕۆژانە': { ar: 'الإغلاق اليومي', en: 'Daily Closing' },
    'فرۆشتن': { ar: 'المبيعات', en: 'Sales' },
    'مەخزەن و کڕین': { ar: 'المخزن والمشتريات', en: 'Stock & Purchasing' },
    'قەرز و قیست': { ar: 'الديون والأقساط', en: 'Debts & Installments' },
    'ڕاپۆرت و حسابات': { ar: 'التقارير والحسابات', en: 'Reports & Finance' },
    'سیستەم': { ar: 'النظام', en: 'System' },
    '📊 ڕاپۆرتی داخستنی ڕۆژانە (Daily Closing Report)': { ar: '📊 تقرير الإغلاق اليومي (Z-Report)', en: '📊 Daily Closing Report (Z-Report)' },
    'ناوی جۆر': { ar: 'اسم الفئة', en: 'Category Name' },
    'وەسف': { ar: 'الوصف', en: 'Description' },
    'ژمارەی بەرهەم': { ar: 'عدد المنتجات', en: 'Product Count' },
    '🏢 لیستی کۆمپانیاکان': { ar: '🏢 قائمة الشركات', en: '🏢 Suppliers List' },
    '➕ زیادکردنی کۆمپانیا': { ar: '➕ إضافة شركة', en: '➕ Add Supplier' },
    'ناوی کۆمپانیا': { ar: 'اسم الشركة', en: 'Company Name' },
    'مۆبایل': { ar: 'الهاتف', en: 'Phone' },
    'ناونیشان': { ar: 'العنوان', en: 'Address' },
    '💰 لیستی فرۆشتنەکان': { ar: '💰 قائمة المبيعات', en: '💰 Sales List' },
    '➕ فرۆشتنی نوێ': { ar: '➕ بيع جديد', en: '➕ New Sale' },
    'وێنە': { ar: 'صورة', en: 'Photo' },
    'بەرهەم / ناوی کاڵا': { ar: 'المنتج / اسم المادة', en: 'Product / Item Name' },
    'QR کۆد': { ar: 'رمز QR', en: 'QR Code' },
    'بڕ': { ar: 'الكمية', en: 'Qty' },
    'نرخی یەکە': { ar: 'سعر الوحدة', en: 'Unit Price' },
    'داشکاندن': { ar: 'الخصم', en: 'Discount' },
    'کۆی نرخ': { ar: 'الإجمالي', en: 'Total' },
    'پارەدراو': { ar: 'المدفوع', en: 'Paid' },
    'کڕیار': { ar: 'العميل', en: 'Customer' },
    'بەروار': { ar: 'التاريخ', en: 'Date' },

    // POS Sell Workspace
    'کاڵای بێ مەخزەن': { ar: 'مادة بدون مخزون', en: 'Non-Stock Item' },
    'جوملە': { ar: 'جملة', en: 'Wholesale' },
    'تاک': { ar: 'مفرد', en: 'Retail' },
    'تایبەت': { ar: 'خاص', en: 'Special' },
    'گەڕان بەناو / بارکۆد:': { ar: 'بحث بالاسم / الباركود:', en: 'Search Name / Barcode:' },
    'ناوی کڕیار': { ar: 'اسم العميل', en: 'Customer Name' },
    'کڕیاری گشتی (نەقد)': { ar: 'عميل عام (نقدي)', en: 'Walk-in Customer (Cash)' },
    'ژمارەی مۆبایل': { ar: 'رقم الهاتف', en: 'Mobile' },
    'ژمارەی پسوڵە': { ar: 'رقم الفاتورة', en: 'Invoice #' },
    'لیستی کاڵا': { ar: 'قائمة المواد', en: 'Items List' },
    'لیستی تایبەت': { ar: 'القائمة الخاصة', en: 'Special List' },
    'تێبینی': { ar: 'ملاحظات', en: 'Notes' },
    'کۆدی داشکاندن': { ar: 'كود الخصم', en: 'Discount Code' },
    'ناوی کاڵا': { ar: 'اسم المادة', en: 'Item Name' },
    'وێنەی کاڵا': { ar: 'صورة المادة', en: 'Photo' },
    'قەپان / نرخ': { ar: 'المخزون / السعر', en: 'Stock / Price' },
    'تێبینی وەسڵ:': { ar: 'ملاحظة الفاتورة:', en: 'Invoice Note:' },
    'بڕی داشکاندن (IQD):': { ar: 'مبلغ الخصم (IQD):', en: 'Discount Amount (IQD):' },
    'فرۆشتنی کاڵا': { ar: 'بيع المواد', en: 'POS Sell' },
    'ز': { ar: '#', en: '#' },
    'بڕگە بارە': { ar: 'الباركود', en: 'Barcode' },
    'یەکە': { ar: 'الوحدة', en: 'Unit' },
    'هیچ کاڵایەک لە وەسڵەکەدا نییە — لە لیستی کاڵاکان کلیک بکە': { ar: 'لا توجد مواد في الفاتورة — انقر على قائمة المواد', en: 'No items in cart — click from the items list' },
    '🖨️ وەسڵی کاشێری نەقد': { ar: '🖨️ فاتورة كاشير نقدي', en: '🖨️ Cash Receipt' },
    '💵 بێ وەسڵ نەقد': { ar: '💵 نقدي بدون فاتورة', en: '💵 Cash (No Receipt)' },
    '🖨️ وەسڵی A4 نەقد': { ar: '🖨️ فاتورة A4 نقدي', en: '🖨️ A4 Cash Invoice' },
    'وەسڵی نوێ': { ar: 'فاتورة جديدة', en: 'New Invoice' },
    'کاڵا دەرەکی': { ar: 'مادة خارجية', en: 'External Item' },
    '👥 کڕیاری نوێ': { ar: '👥 عميل جديد', en: '👥 New Customer' },
    'نەقد': { ar: 'نقدي', en: 'Cash' },
    'قەرز': { ar: 'آجل (دين)', en: 'Credit' },
    'ڕونکردنەوەی حیساب': { ar: 'كشف حساب', en: 'Account Statement' },
    'ڕاگرتنی وەسڵ': { ar: 'تعليق الفاتورة', en: 'Hold Invoice' },
    'وەسڵی A4': { ar: 'فاتورة A4', en: 'A4 Invoice' },
    'OPEN CASH': { ar: 'فتح الصندوق', en: 'OPEN CASH' },

    // POS Modules (Invoices, Handover, Damaged, Barcode, Debts, Safe, Reports, Backup)
    '🧾 وەسڵە فرۆشراوەکان (Sales Invoices)': { ar: '🧾 فواتير المبيعات (Sales Invoices)', en: '🧾 Sales Invoices' },
    '🔄 نوێکردنەوە': { ar: '🔄 تحديث', en: '🔄 Refresh' },
    'کۆی وەسڵەکان': { ar: 'إجمالي الفواتير', en: 'Total Invoices' },
    'کۆی فرۆشراو (دینار)': { ar: 'إجمالي المبيعات (IQD)', en: 'Total Sales (IQD)' },
    'کۆی فرۆشراو (دۆلار)': { ar: 'إجمالي المبيعات (USD)', en: 'Total Sales (USD)' },
    'پارەی وەرگیراو': { ar: 'المبلغ المستلم', en: 'Paid Amount' },
    'قەرزی ماوە': { ar: 'المتبقي (الدين)', en: 'Remaining Debt' },
    'گەڕان بەدوای کڕیار / پسوڵە:': { ar: 'بحث عن عميل / فاتورة:', en: 'Search Customer / Invoice:' },
    'ماوە:': { ar: 'الفترة:', en: 'Period:' },
    'دۆخی پارەدان:': { ar: 'حالة الدفع:', en: 'Payment Status:' },
    'هەموو دۆخەکان': { ar: 'جميع الحالات', en: 'All Statuses' },
    'ئەمڕۆ': { ar: 'اليوم', en: 'Today' },
    'ئەم هەفتەیە': { ar: 'هذا الأسبوع', en: 'This Week' },
    'ئەم مانگە': { ar: 'هذا الشهر', en: 'This Month' },
    'ژ.پسوڵە': { ar: 'رقم الفاتورة', en: 'Invoice #' },
    'بەروار و کات': { ar: 'التاريخ والوقت', en: 'Date & Time' },
    'کاڵا و بڕ': { ar: 'المادة والكمية', en: 'Item & Qty' },
    'کۆی نرخ (IQD)': { ar: 'الإجمالي (IQD)', en: 'Total (IQD)' },
    'پارەی دراو': { ar: 'المدفوع', en: 'Paid' },
    'تەواو دراوە': { ar: 'مدفوع بالكامل', en: 'Paid' },
    'بەشێک دراوە': { ar: 'مدفوع جزئياً', en: 'Partial' },
    'قەرزە': { ar: 'دين', en: 'Debt' },
    '👁️ بینین': { ar: '👁️ عرض', en: '👁️ View' },
    '🖨️ چاپ': { ar: '🖨️ طباعة', en: '🖨️ Print' },

    // Backup & Recovery
    '💾 پاشەکەوتی داتاکان (Database Backup & Restore)': { ar: '💾 النسخ الاحتياطي واستعادة البيانات', en: '💾 Database Backup & Restore' },
    'داگرتنی باکئەپی سەرجەم داتاکان': { ar: 'تحميل نسخة احتياطية لجميع البيانات', en: 'Download Full Backup' },
    '💾 داگرتنی باکئەپ (JSON Backup)': { ar: '💾 تحميل النسخة الاحتياطية (JSON)', en: '💾 Download Backup (JSON)' },
    'گەڕاندنەوەی داتاکان لە باکئەپ': { ar: 'استعادة البيانات من نسخة احتياطية', en: 'Restore Data from Backup' },
    '📂 هەڵبژاردنی فایلی باکئەپ (JSON / Excel)': { ar: '📂 اختيار ملف النسخة (JSON / Excel)', en: '📂 Choose Backup File (JSON / Excel)' },
    '📊 بەستنەوەی سیستەم بە Excel (Microsoft Excel)': { ar: '📊 ربط النظام ببرنامج Excel', en: '📊 Microsoft Excel Integration' },
    '📊 هەناردەکردنی هەموو سیستەم بۆ Excel (.xlsx)': { ar: '📊 تصدير كل النظام إلى Excel (.xlsx)', en: '📊 Export All Data to Excel (.xlsx)' },
    '♻️ سیستەمی گەڕاندنەوە و خاڵەکانی سەلامەتی (Recovery System)': { ar: '♻️ نظام الاستعادة ونقاط الأمان (Recovery)', en: '♻️ Recovery System & Restore Points' },
    '📸 دروستکردنی خاڵی گەڕاندنەوە': { ar: '📸 إنشاء نقطة استعادة', en: '📸 Create Restore Point' },
    '🔄 ڕیسێتی سەرەتایی': { ar: '🔄 إعادة ضبط المصنع', en: '🔄 Factory Reset' },

    // Common Modal Buttons & Labels
    'پاشەکەوتکردن': { ar: 'حفظ', en: 'Save' },
    '💾 پاشەکەوتکردن': { ar: '💾 حفظ', en: '💾 Save' },
    'پاشگەزبوونەوە': { ar: 'إلغاء', en: 'Cancel' },
    'داخستن': { ar: 'إغلاق', en: 'Close' },
    'سڕینەوە': { ar: 'حذف', en: 'Delete' },
    'دەستکاری': { ar: 'تعديل', en: 'Edit' },
    'زیادکردن': { ar: 'إضافة', en: 'Add' },
    'گەڕان': { ar: 'بحث', en: 'Search' },
    'ناو': { ar: 'الاسم', en: 'Name' },
    'نرخ': { ar: 'السعر', en: 'Price' },
    'کۆ': { ar: 'المجموع', en: 'Total' },
    'هیچ تۆمارێک نییە': { ar: 'لا توجد سجلات', en: 'No records' },
    'هەموو کاڵاکان': { ar: 'جميع المواد', en: 'All Items' },

    // Placeholders
    'ناوی بەکارهێنەر': { ar: 'اسم المستخدم', en: 'Username' },
    'ناوی کڕیار یان کۆد...': { ar: 'اسم العميل أو الكود...', en: 'Customer name or code...' },
    'گەڕان بە ناو، ژمارەی پارچە، مۆدێل، بارکۆد...': { ar: 'بحث بالاسم، رقم القطعة، الموديل، الباركود...', en: 'Search by name, part #, model, barcode...' },
    'تێبینی بنووسە...': { ar: 'اكتب ملاحظة...', en: 'Write a note...' },
    'ناوی کاڵا...': { ar: 'اسم المادة...', en: 'Item name...' }
  };

  // Prefix / pattern rules for dynamic strings (e.g. "مەخزەن: 18", "📋 هەموو (5)")
  const PREFIX_RULES = [
    { ku: 'مەخزەن: ', ar: 'المخزن: ', en: 'Stock: ' },
    { ku: 'بەروار: ', ar: 'التاريخ: ', en: 'Date: ' },
    { ku: 'کارمەند: ', ar: 'الموظف: ', en: 'Staff: ' },
    { ku: 'کڕیار: ', ar: 'العميل: ', en: 'Customer: ' },
    { ku: '📋 هەموو (', ar: '📋 الكل (', en: '📋 All (' },
    { ku: '🚫 نەماوە (', ar: '🚫 نفد (', en: '🚫 Out (' },
    { ku: '⚠️ لە کەمی دایە (', ar: '⚠️ منخفض (', en: '⚠️ Low (' }
  ];

  // Store original Kurdish text per node/element so we can always switch back cleanly
  const origTextMap = new WeakMap();
  const origAttrMap = new WeakMap();
  let isApplying = false;
  let observerTimer = null;

  function translateString(kuText, lang) {
    if (!kuText || typeof kuText !== 'string') return kuText;
    if (lang === 'ku') return kuText;

    const trimmed = kuText.trim();
    if (!trimmed) return kuText;

    if (DICT[trimmed] && DICT[trimmed][lang]) {
      return kuText.replace(trimmed, DICT[trimmed][lang]);
    }

    for (const rule of PREFIX_RULES) {
      if (trimmed.startsWith(rule.ku) && rule[lang]) {
        const replaced = rule[lang] + trimmed.slice(rule.ku.length);
        return kuText.replace(trimmed, replaced);
      }
    }

    return kuText;
  }

  function processTextNode(node, lang) {
    if (!node || node.nodeType !== 3) return;
    const parent = node.parentElement;
    if (!parent) return;
    const tag = parent.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return;

    let orig = origTextMap.get(node);
    if (orig === undefined) {
      orig = node.nodeValue;
      // Only track text nodes that contain Arabic/Kurdish characters or known English/symbolic keys in DICT
      const trimmed = orig.trim();
      if (!/[\u0600-\u06FF\u0660-\u0669]/.test(trimmed) && !DICT[trimmed]) return;
      origTextMap.set(node, orig);
    }

    const target = lang === 'ku' ? orig : translateString(orig, lang);
    if (node.nodeValue !== target) {
      node.nodeValue = target;
    }
  }

  function processAttributes(el, lang) {
    if (!el || el.nodeType !== 1) return;
    let stored = origAttrMap.get(el);
    for (const attr of ['placeholder', 'title']) {
      const val = el.getAttribute(attr);
      if (val === null) continue;
      if (!stored) {
        stored = {};
        origAttrMap.set(el, stored);
      }
      if (stored[attr] === undefined) {
        if (!/[\u0600-\u06FF\u0660-\u0669]/.test(val) && !DICT[val.trim()]) continue;
        stored[attr] = val;
      }
      const orig = stored[attr];
      const target = lang === 'ku' ? orig : translateString(orig, lang);
      if (val !== target) {
        el.setAttribute(attr, target);
      }
    }
  }

  function walkAndTranslate(root, lang) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === 3) {
        processTextNode(node, lang);
      } else if (node.nodeType === 1) {
        processAttributes(node, lang);
      }
    }
  }

  function updateLanguageButtons(lang) {
    document.querySelectorAll('.lang-switch-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });
    const code = lang.toUpperCase();
    document.getElementById('posSellLangKu')?.classList.toggle('active', code === 'KU');
    document.getElementById('posSellLangAr')?.classList.toggle('active', code === 'AR');
    document.getElementById('posSellLangEn')?.classList.toggle('active', code === 'EN');
  }

  function applyTranslations(lang) {
    isApplying = true;
    try {
      const targetLang = lang || currentLang;
      document.documentElement.lang = targetLang;
      document.documentElement.dir = targetLang === 'en' ? 'ltr' : 'rtl';
      if (document.body) {
        document.body.dir = targetLang === 'en' ? 'ltr' : 'rtl';
      }
      if (document.title) {
        const origTitle = origAttrMap.get(document.documentElement)?.docTitle || document.title;
        if (!origAttrMap.get(document.documentElement)) {
          origAttrMap.set(document.documentElement, { docTitle: document.title });
        }
        document.title = targetLang === 'ku' ? origTitle : translateString(origTitle, targetLang);
      }
      if (document.body) {
        walkAndTranslate(document.body, targetLang);
      }
      updateLanguageButtons(targetLang);
    } finally {
      isApplying = false;
    }
  }

  window.setAppLanguage = function (lang) {
    const normalized = String(lang || 'ku').toLowerCase();
    if (!['ku', 'ar', 'en'].includes(normalized)) return;
    currentLang = normalized;
    localStorage.setItem(STORAGE_KEY, normalized);
    applyTranslations(normalized);
    if (typeof updateDate === 'function') updateDate();
    if (typeof posSellState !== 'undefined') {
      posSellState.uiLang = normalized.toUpperCase();
    }
  };

  window.getAppLanguage = function () {
    return currentLang;
  };

  window.t = function (kuText) {
    return translateString(kuText, currentLang);
  };

  // Observe dynamic DOM updates so newly rendered tables/modals/tabs get translated too
  const observer = new MutationObserver(() => {
    if (isApplying || currentLang === 'ku') return;
    clearTimeout(observerTimer);
    observerTimer = setTimeout(() => {
      applyTranslations(currentLang);
    }, 30);
  });

  function init() {
    applyTranslations(currentLang);
    if (document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
