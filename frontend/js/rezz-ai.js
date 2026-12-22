// =============================================
// Rezz - Full System Help Guide & Fast Keyboard Shortcuts
// =============================================

function rezzEscape(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const REZZ_GUIDE_SECTIONS = [
  {
    id: 'pos',
    icon: '🛒',
    title: 'کاڵا فرۆشتن (POS Sell)',
    shortcut: 'F2',
    action: () => { if (typeof handlePosModule === 'function') handlePosModule('pos-sell'); },
    points: [
      'بە ناو، ژمارەی پارچە، یان بارکۆد بگەڕێ و کلیک لە کاڵاکە بکە بۆ زیادکردن بۆ وەسڵ.',
      'دەتوانیت جۆری نرخ هەڵبژێریت: **تاک**، **جوملە**، یان **تایبەت**، و دراوی **دینار** یان **دۆلار**.',
      'پارەدان: **نەقد** یان **قەرز** (کڕیار هەڵبژێرە). دەتوانیت داشکاندن و تێبینی بنووسیت.',
      '**ڕاگرتنی وەسڵ:** وەسڵێک هەڵبگرە بۆ دواتر، و **F9** دابگرە بۆ فرۆشتنی خێرای نەقد.',
      '**Ctrl+Z** دابگرە لە ناو فرۆشتن بۆ گەڕاندنەوەی دوایین کاڵای سڕاوە لە سەبەتە.'
    ]
  },
  {
    id: 'products',
    icon: '📦',
    title: 'ناساندنی کاڵای نوێ و لیستی کاڵاکان',
    shortcut: 'F4',
    action: () => { if (typeof openProductRegistrationPage === 'function') openProductRegistrationPage(); },
    points: [
      '**یەکە (Unit):** دەتوانیت `دانە`، `دانە و کارتۆن`، `دانە و پاکەت` یان هەر یەکەیەکی تر هەڵبژێریت و بە `+` یەکەی نوێ زیاد بکەیت.',
      '**حسابی کارتۆن و سێت:** کاتێک `دانە و کارتۆن` یان `دانە و پاکەت` هەڵدەبژێریت، ژمارەی کارتۆن × دانە ناو کارتۆن خۆکار کۆی دانە و نرخی تاک/جوملە/تایبەت حساب دەکات.',
      '**بارکۆد و وێنە:** بارکۆدی دانە و بارکۆدی کارتۆن بە `🔀` خۆکار دروست بکە، و وێنە هەڵبژێرە یان بە کامێرا بیگرە.',
      '**بەتاڵکردنەوەی خانەکان:** ئەگەر دیاری کرابێت، دوای سەیڤ شاشەکە داناخرێت و دەتوانیت بە خێرایی کاڵای دواتر بنووسیت.'
    ]
  },
  {
    id: 'purchases',
    icon: '📥',
    title: 'کڕینی کاڵا و وەسڵە کڕدراوەکان',
    shortcut: 'F8',
    action: () => { if (typeof openPosTab === 'function') openPosTab('purchases', 'کڕینی کاڵا', 'purchases'); },
    points: [
      'لە **کڕینی کاڵا** کۆمپانیا هەڵبژێرە (یان کلیک لە `+` بکە بۆ زیادکردنی کۆمپانیای نوێ)، کاڵاکان و نرخی کڕین بنووسە — ستۆک و نرخی کڕین خۆکار نوێ دەبنەوە.',
      'لە **وەسڵە کڕدراوەکان (`F7`)** دەتوانیت فلتەر بکەیت بەپێی: **نەقد/قەرز**، **ناوی کۆمپانیا**، **ناو و بارکۆد**، و **لە بەروار / بۆ بەروار**.',
      'هەر وەسڵێک دوگمەی **👁️ A4**، **🧾 80mm** و **🗑️ سڕینەوە**ی تێدایە.'
    ]
  },
  {
    id: 'debts',
    icon: '💵',
    title: 'قەرزی کۆمپانیاکان و کڕیارە قەرزدارەکان',
    shortcut: 'F6',
    action: () => { if (typeof handlePosModule === 'function') handlePosModule('pos-company-debts'); },
    points: [
      'هەموو کڕینێکی قەرز و پارەدانێک خۆکار **بەروار و کاتی دوایین مامەڵە**ی لەسەر تۆمار دەکرێت.',
      'دەتوانیت فلتەر بکەیت بەپێی **دۆخی قەرز**، **ناو/مۆبایل**، و **لە بەروار / بۆ بەروار**.',
      '**دانەوەی قەرز:** کلیک لە **💳 دانەوەی قەرز** بکە بۆ تۆمارکردنی پارەدان، یان **📄 کشف حساب** بۆ بینینی تەواوی مامەڵەکان.',
      '**سیستەمی چاپکردن:** کلیک لە **🖨️ چاپ** بکە لەسەر هەر کۆمپانیایەک بۆ چاپکردنی قەرز و کشف حسابی تەنها ئەو کۆمپانیایە، یان **🖨️ چاپکردنی قەرز** بۆ هەمووان.'
    ]
  },
  {
    id: 'finance',
    icon: '🏦',
    title: 'قاسە، مەسروفات، قیست و جەردکردن',
    shortcut: '',
    action: () => { if (typeof handlePosModule === 'function') handlePosModule('pos-safe'); },
    points: [
      '**پارە سەرفکردن:** خەرجییەکانی ڕۆژانە تۆمار بکە و بەروار/جۆر فلتەر بکە.',
      '**پارەوەرگرتن لە کاشێر:** داخستنی شیفت و بەراوردکردنی پارەی فیعلی لەگەڵ فرۆشتنی ئەمڕۆ.',
      '**قاسە و قازانجەکان:** بڕی دینار و دۆلاری ناو قاسە، قازانجی گشتی و سافی دەبینیت.',
      '**قیست و جەردکردن:** بەدواداچوونی گرێبەستەکانی قیست، و **جەردکردن** بۆ هاوتاکردنی ژمارەی فیعلی مەخزەن.'
    ]
  },
  {
    id: 'backup',
    icon: '♻️',
    title: 'Excel، باکئەپ و گەڕاندنەوە (Recovery)',
    shortcut: '',
    action: () => { if (typeof handlePosModule === 'function') handlePosModule('pos-backup'); },
    points: [
      'لە پەڕەکانی بەرهەم، فرۆشتن، کۆمپانیا و کڕیار دەتوانیت بە یەک کلیک هەناردە و هاوردەی **Excel (.xlsx)** بکەیت.',
      'لە **پاشەکەوتی داتاکان** هەموو سیستەمەکە بە یەک فایلی **JSON** یان **Excel (٦ شیت)** دابگرە.',
      'سیستەم هەموو ڕۆژێک خاڵی گەڕاندنەوەی خۆکار دروست دەکات بۆ پاراستنی داتاکانت.'
    ]
  },
  {
    id: 'settings',
    icon: '⚙️',
    title: 'ڕێکخستنەکان (Dark Mode، زمان، سەرفی دۆلار)',
    shortcut: '',
    action: () => { if (typeof toggleAccountMenu === 'function') toggleAccountMenu(); },
    points: [
      'لە مینیوی **⚙️ ڕێکخستنەکان** دەتوانیت شێوازی **تاریکی / ڕووناکی (Dark Mode)** بگۆڕیت.',
      'زمان بگۆڕە بۆ **کوردی (KU)**، **عەرەبی (AR)**، یان **ئینگلیزی (EN)**.',
      'نرخی سەرفی **١٠٠$** لە سەرەوەی شاشە دەتوانرێت بگۆڕدرێت و خۆکار هەموو نرخەکان نوێ دەکاتەوە.'
    ]
  }
];

const REZZ_SHORTCUTS = [
  { keys: 'Ctrl + Z', desc: 'گەڕاندنەوە (Undo) — گەڕاندنەوەی دوایین کاڵای سڕاوە لە سەبەتەی POS یان کردنەوەی دوایین تابی داخراو' },
  { keys: 'Ctrl + A', desc: 'دیاریکردنی هەموو دەق/خشتە (Select All)' },
  { keys: 'F1  /  Ctrl + /', desc: 'کردنەوە و داخستنی ڕێبەری سیستەم (Help)' },
  { keys: 'F2', desc: 'کردنەوەی خێرای کاڵا فرۆشتن (POS Sell)' },
  { keys: 'F3  /  Ctrl + F', desc: 'چوونە ناو خانەی گەڕان (Search) لە پەڕەی ئێستا' },
  { keys: 'F4', desc: 'کردنەوەی ناساندنی کاڵای نوێ (Add New Item)' },
  { keys: 'F6', desc: 'کردنەوەی قەرزی کۆمپانیاکان (Company Debts)' },
  { keys: 'F7', desc: 'کردنەوەی وەسڵە کڕدراوەکان (Purchase Invoices)' },
  { keys: 'F8', desc: 'کردنەوەی کڕینی کاڵا (Purchases)' },
  { keys: 'F9', desc: 'تەواوکردنی فرۆشتنی نەقد لە ناو POS Sell' },
  { keys: 'Ctrl + S', desc: 'پاشەکەوتکردن (Save) لە مۆداڵ یان فۆڕمی چالاکدا' },
  { keys: 'Ctrl + P', desc: 'چاپکردن (Print)ی ڕاپۆرت یان قەرزی کۆمپانیاکان' },
  { keys: 'Alt + 1..9', desc: 'گۆڕین لە نێوان تابە کراوەکانی سەرەوە' },
  { keys: 'Esc', desc: 'داخستنی مۆداڵ، ڕێبەری سیستەم، یان مینیوی ڕێکخستنەکان' }
];

let rezzActiveTab = 'guide';

function formatRezzMarkdown(text) {
  return rezzEscape(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="rezz-inline-code">$1</code>')
    .replace(/\n/g, '<br>');
}

function switchRezzTab(tab) {
  rezzActiveTab = tab === 'shortcuts' ? 'shortcuts' : 'guide';
  document.getElementById('rezzTabGuide')?.classList.toggle('active', rezzActiveTab === 'guide');
  document.getElementById('rezzTabShortcuts')?.classList.toggle('active', rezzActiveTab === 'shortcuts');
  const searchWrap = document.getElementById('rezzSearchWrap');
  if (searchWrap) searchWrap.style.display = rezzActiveTab === 'guide' ? 'block' : 'none';
  if (rezzActiveTab === 'guide') {
    renderRezzGuide(document.getElementById('rezzGuideSearch')?.value || '');
  } else {
    renderRezzShortcuts();
  }
}

function renderRezzGuide(query = '') {
  const box = document.getElementById('rezzChatMessages');
  if (!box) return;
  const q = String(query || '').trim().toLowerCase();
  const filtered = q
    ? REZZ_GUIDE_SECTIONS.filter(s =>
        s.title.toLowerCase().includes(q) ||
        s.points.some(p => p.toLowerCase().includes(q))
      )
    : REZZ_GUIDE_SECTIONS;

  if (!filtered.length) {
    box.innerHTML = `<div class="rezz-empty-state">هیچ بابەتێک بۆ "${rezzEscape(query)}" نەدۆزرایەوە</div>`;
    return;
  }

  box.innerHTML = filtered.map((sec, idx) => `
    <details class="rezz-guide-card" ${q || idx === 0 ? 'open' : ''}>
      <summary class="rezz-guide-summary">
        <span class="rezz-guide-title"><span>${sec.icon}</span><span>${rezzEscape(sec.title)}</span></span>
        <span class="rezz-guide-meta">
          ${sec.shortcut ? `<kbd class="rezz-kbd">${sec.shortcut}</kbd>` : ''}
          <span class="rezz-chevron">▾</span>
        </span>
      </summary>
      <div class="rezz-guide-body">
        <ul>
          ${sec.points.map(pt => `<li>${formatRezzMarkdown(pt)}</li>`).join('')}
        </ul>
        <button type="button" class="rezz-open-section-btn" onclick="openRezzSection('${sec.id}')">🚀 کردنەوەی ئەم بەشە</button>
      </div>
    </details>
  `).join('');
}

function openRezzSection(id) {
  const sec = REZZ_GUIDE_SECTIONS.find(s => s.id === id);
  if (sec && typeof sec.action === 'function') {
    toggleRezzPanel(false);
    sec.action();
  }
}

function renderRezzShortcuts() {
  const box = document.getElementById('rezzChatMessages');
  if (!box) return;
  box.innerHTML = `
    <div class="rezz-shortcuts-list">
      ${REZZ_SHORTCUTS.map(item => `
        <div class="rezz-shortcut-row">
          <span class="rezz-shortcut-desc">${rezzEscape(item.desc)}</span>
          <kbd class="rezz-kbd">${rezzEscape(item.keys)}</kbd>
        </div>
      `).join('')}
    </div>
  `;
}

function toggleRezzMaximize() {
  const panel = document.getElementById('rezzAiPanel');
  const btn = document.getElementById('rezzResizeBtn');
  if (!panel) return;
  const isMax = panel.classList.toggle('maximized');
  if (isMax) {
    panel.style.width = '';
    panel.style.height = '';
  }
  if (btn) btn.textContent = isMax ? '🗗' : '⛶';
}

function toggleRezzPanel(forceState) {
  const panel = document.getElementById('rezzAiPanel');
  if (!panel) return;
  const shouldOpen = typeof forceState === 'boolean' ? forceState : !panel.classList.contains('open');
  panel.classList.toggle('open', shouldOpen);
  if (shouldOpen) {
    switchRezzTab(rezzActiveTab);
    setTimeout(() => document.getElementById('rezzGuideSearch')?.focus(), 100);
  }
}

function isUserTypingInField(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function focusVisiblePageSearch() {
  const candidates = [
    '#posSellSearchInput',
    '#searchInput',
    '#purchSupplierSearch',
    '#compDebtSearchInput',
    '#quickSupSearch',
    '#rezzGuideSearch'
  ];
  for (const sel of candidates) {
    const el = document.querySelector(sel);
    if (el && el.offsetParent !== null) {
      el.focus();
      el.select?.();
      return true;
    }
  }
  const anyVisible = Array.from(document.querySelectorAll('input[type="search"], input[placeholder*="گەڕان"]'))
    .find(el => el.offsetParent !== null);
  if (anyVisible) {
    anyVisible.focus();
    anyVisible.select?.();
    return true;
  }
  return false;
}

function initSystemShortcuts() {
  if (window._autopartShortcutsBound) return;
  window._autopartShortcutsBound = true;

  document.addEventListener('keydown', (e) => {
    const key = (e.key || '').toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    const activeEl = document.activeElement;
    const typing = isUserTypingInField(activeEl);

    if (key === 'escape') {
      const helpPanel = document.getElementById('rezzAiPanel');
      if (helpPanel && helpPanel.classList.contains('open')) {
        toggleRezzPanel(false);
        return;
      }
      const openModals = Array.from(document.querySelectorAll('.modal-overlay.active'));
      if (openModals.length) {
        const topModal = openModals[openModals.length - 1];
        if (typeof closeModal === 'function') closeModal(topModal.id);
        else topModal.classList.remove('active');
        return;
      }
      if (typeof closeAccountMenu === 'function') closeAccountMenu();
      return;
    }

    if (e.key === 'F1' || (ctrl && key === '/')) {
      e.preventDefault();
      toggleRezzPanel();
      return;
    }

    if (e.key === 'F2') {
      e.preventDefault();
      if (typeof handlePosModule === 'function') handlePosModule('pos-sell');
      return;
    }

    if (e.key === 'F3' || (ctrl && key === 'f')) {
      if (focusVisiblePageSearch()) {
        e.preventDefault();
      }
      return;
    }

    if (e.key === 'F4') {
      e.preventDefault();
      if (typeof openProductRegistrationPage === 'function') openProductRegistrationPage();
      return;
    }

    if (e.key === 'F6') {
      e.preventDefault();
      if (typeof handlePosModule === 'function') handlePosModule('pos-company-debts');
      return;
    }

    if (e.key === 'F7') {
      e.preventDefault();
      if (typeof handlePosModule === 'function') handlePosModule('pos-purchase-invoices');
      return;
    }

    if (e.key === 'F8') {
      e.preventDefault();
      if (typeof openPosTab === 'function') openPosTab('purchases', 'کڕینی کاڵا', 'purchases');
      return;
    }

    if (e.key === 'F9') {
      const posSellPage = document.getElementById('page-pos-sell');
      if (posSellPage && posSellPage.style.display !== 'none' && typeof completePosSell === 'function') {
        e.preventDefault();
        completePosSell('cash');
      }
      return;
    }

    if (ctrl && key === 's') {
      e.preventDefault();
      const openModals = Array.from(document.querySelectorAll('.modal-overlay.active'));
      if (openModals.length) {
        const form = openModals[openModals.length - 1].querySelector('form');
        if (form) { form.requestSubmit(); return; }
      }
      const visibleForm = Array.from(document.querySelectorAll('.page-section'))
        .find(sec => sec.style.display !== 'none')
        ?.querySelector('form');
      if (visibleForm) visibleForm.requestSubmit();
      return;
    }

    if (ctrl && key === 'p') {
      const compDebts = document.getElementById('page-company-debts');
      if (compDebts && compDebts.style.display !== 'none' && typeof printCompanyDebtsReport === 'function') {
        e.preventDefault();
        printCompanyDebtsReport();
      }
      return;
    }

    if (ctrl && key === 'z' && !typing) {
      if (typeof undoPosSellCart === 'function' && undoPosSellCart()) {
        e.preventDefault();
        return;
      }
      if (window._closedPosTabsStack && window._closedPosTabsStack.length && typeof openPosTab === 'function') {
        e.preventDefault();
        const tab = window._closedPosTabsStack.pop();
        openPosTab(tab.id, tab.title, tab.pageId);
        if (typeof showToast === 'function') showToast(`↩️ تابی "${tab.title}" کرایەوە (Ctrl+Z)`, 'info');
      }
      return;
    }

    if (ctrl && key === 'a' && !typing) {
      const visibleSection = Array.from(document.querySelectorAll('.page-section'))
        .find(sec => sec.style.display !== 'none');
      const target = visibleSection?.querySelector('table') || visibleSection;
      if (target) {
        e.preventDefault();
        const range = document.createRange();
        range.selectNodeContents(target);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        if (typeof showToast === 'function') showToast('✅ هەموو خشتەکە دیاریکرا (Ctrl+A)', 'info');
      }
      return;
    }

    if (e.altKey && /^[1-9]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      const tabs = document.querySelectorAll('.safe-pos-tab');
      if (tabs[idx]) {
        e.preventDefault();
        tabs[idx].click();
      }
    }
  });
}

function initRezzDraggable() {
  const widget = document.getElementById('rezzAiWidget');
  const header = widget?.querySelector('.rezz-ai-header');
  if (!widget || !header || header.dataset.dragBound) return;
  header.dataset.dragBound = '1';

  let dragging = false;
  let startX = 0, startY = 0, origLeft = 0, origTop = 0;
  let curDx = 0, curDy = 0, rafId = 0;

  header.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    dragging = true;
    const rect = widget.getBoundingClientRect();
    widget.style.left = rect.left + 'px';
    widget.style.top = rect.top + 'px';
    widget.style.right = 'auto';
    widget.style.bottom = 'auto';
    widget.style.willChange = 'transform';
    startX = e.clientX;
    startY = e.clientY;
    origLeft = rect.left;
    origTop = rect.top;
    curDx = 0;
    curDy = 0;
    header.classList.add('dragging');
    header.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });

  header.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const rect = widget.getBoundingClientRect();
    const maxLeft = Math.max(0, window.innerWidth - rect.width);
    const maxTop = Math.max(0, window.innerHeight - 60);
    const clampedLeft = Math.min(maxLeft, Math.max(0, origLeft + (e.clientX - startX)));
    const clampedTop = Math.min(maxTop, Math.max(0, origTop + (e.clientY - startY)));
    curDx = clampedLeft - origLeft;
    curDy = clampedTop - origTop;
    if (!rafId) {
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        widget.style.transform = `translate3d(${curDx}px, ${curDy}px, 0)`;
      });
    }
  });

  const stopDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    widget.style.left = (origLeft + curDx) + 'px';
    widget.style.top = (origTop + curDy) + 'px';
    widget.style.transform = '';
    widget.style.willChange = '';
    header.classList.remove('dragging');
    header.releasePointerCapture?.(e.pointerId);
  };

  header.addEventListener('pointerup', stopDrag);
  header.addEventListener('pointercancel', stopDrag);
}

document.addEventListener('DOMContentLoaded', () => {
  renderRezzGuide('');
  initSystemShortcuts();
  initRezzDraggable();
});
