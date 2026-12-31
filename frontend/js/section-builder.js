/**
 * Flexible Room & Section Builder (دروستکەری بەش / ژوور)
 * Works with MySQL backend (/api/sections) AND automatic localStorage fallback.
 * Anything in a room (name, icon, color, shape/view, size, fields, records) can be changed in UI.
 */

const SB_ICONS = [
  'layers', 'folder', 'package', 'wrench', 'car', 'truck', 'users', 'building-2',
  'receipt', 'wallet', 'banknote', 'calendar', 'clipboard-list', 'file-text',
  'shield-check', 'tag', 'star', 'settings', 'archive', 'phone'
];

const SB_COLORS = [
  { key: 'blue', label: 'شین' },
  { key: 'green', label: 'سەوز' },
  { key: 'orange', label: 'پرتەقاڵی' },
  { key: 'purple', label: 'مۆر' },
  { key: 'red', label: 'سوور' }
];

const SB_FIELD_TYPES = [
  { key: 'text', label: 'دەق (Text)' },
  { key: 'number', label: 'ژمارە (Number)' },
  { key: 'date', label: 'بەروار (Date)' },
  { key: 'dropdown', label: 'لیست (Dropdown)' }
];

const SB_LOCAL_SECTIONS_KEY = 'autopart_sb_sections_v1';
const SB_LOCAL_RECORDS_KEY = 'autopart_sb_records_v1';

let _sbAdminState = { sections: [], fields: [] };
let _sbActiveSections = [];
let _sbModalFields = [];
let _sbCurrentCustom = { section: null, fields: [], records: [], viewMode: 'table', cardSize: 'medium' };

function readSbLocalSections() {
  try {
    const raw = localStorage.getItem(SB_LOCAL_SECTIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) { return []; }
}

function writeSbLocalSections(list) {
  try { localStorage.setItem(SB_LOCAL_SECTIONS_KEY, JSON.stringify(list || [])); } catch (e) {}
}

function readSbLocalRecords(sectionKey) {
  try {
    const raw = localStorage.getItem(SB_LOCAL_RECORDS_KEY);
    const all = raw ? JSON.parse(raw) : {};
    return Array.isArray(all[sectionKey]) ? all[sectionKey] : [];
  } catch (e) { return []; }
}

function writeSbLocalRecords(sectionKey, records) {
  try {
    const raw = localStorage.getItem(SB_LOCAL_RECORDS_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[sectionKey] = records || [];
    localStorage.setItem(SB_LOCAL_RECORDS_KEY, JSON.stringify(all));
  } catch (e) {}
}

function isCurrentUserAdmin() {
  try {
    const raw =
      localStorage.getItem('autopart_auth_user') ||
      localStorage.getItem('user') ||
      localStorage.getItem('currentUser') ||
      '';
    if (raw) {
      const u = JSON.parse(raw);
      if (u && u.role) return String(u.role).toLowerCase() === 'admin';
    }
    const token = localStorage.getItem('autopart_auth_token') || localStorage.getItem('token') || '';
    if (token && token.split('.').length === 3) {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (payload && payload.role) return String(payload.role).toLowerCase() === 'admin';
    }
  } catch (e) {}
  const roleEl = document.getElementById('currentUserRole');
  const txt = String(roleEl?.textContent || '').trim().toLowerCase();
  return txt.includes('admin') || txt.includes('بەڕێوەبەر') || txt.includes('ئەدمین');
}

function updateSectionBuilderSettingsVisibility() {
  const row = document.getElementById('settingsSectionBuilderRow');
  if (row) row.style.display = isCurrentUserAdmin() ? 'flex' : 'none';
}

async function applySectionBuilderToDashboard() {
  updateSectionBuilderSettingsVisibility();
  const token = localStorage.getItem('autopart_auth_token') || localStorage.getItem('token') || '';
  let loadedFromApi = false;
  if (token) {
    try {
      const res = await apiCall('/sections/active');
      if (res && res.success && Array.isArray(res.data)) {
        _sbActiveSections = res.data;
        loadedFromApi = true;
      }
    } catch (e) {}
  }
  if (!loadedFromApi) {
    _sbActiveSections = readSbLocalSections();
  }

  const customGrid = document.getElementById('customSectionsGrid');
  const customGroup = document.getElementById('customSectionsGroup');
  if (!customGrid) return;

  customGrid.innerHTML = '';
  const customSections = _sbActiveSections.filter(s => !s.is_builtin && !s.is_archived && s.is_visible !== 0 && s.can_view !== false);
  if (customGroup) customGroup.style.display = customSections.length ? '' : 'none';

  customSections.forEach(sec => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `safe-pos-card pos-color-${sec.color || 'blue'}`;
    btn.dataset.customSection = sec.section_key;
    btn.setAttribute('title', sec.name);
    btn.onclick = () => openCustomSectionPage(sec.section_key);
    btn.innerHTML = `
      <div class="card-icon"><i data-lucide="${escapeHtml(sec.icon || 'layers')}"></i></div>
      <div class="card-label">${escapeHtml(sec.name)}</div>
    `;
    customGrid.appendChild(btn);
  });

  if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
    lucide.createIcons();
  }
}

function openSectionBuilderFromSettings() {
  if (!isCurrentUserAdmin()) {
    showToast('تەنها ئەدمین دەسەڵاتی دروستکەری بەشی هەیە', 'error');
    return;
  }
  const menu = document.getElementById('accountMenu');
  if (menu) menu.classList.remove('open');
  openPosTab('section-builder', 'دروستکەری بەش', 'section-builder');
}

async function loadSectionBuilderPage() {
  if (!isCurrentUserAdmin()) {
    showToast('تەنها ئەدمین دەسەڵاتی ئەم بەشەی هەیە', 'error');
    return;
  }
  let loadedFromApi = false;
  try {
    const res = await apiCall('/sections/admin');
    if (res && res.success && res.data) {
      _sbAdminState = res.data;
      loadedFromApi = true;
    }
  } catch (e) {}

  if (!loadedFromApi) {
    const localSecs = readSbLocalSections();
    const flatFields = [];
    localSecs.forEach(s => {
      (s.fields || []).forEach(f => flatFields.push({ ...f, section_id: s.id }));
    });
    _sbAdminState = { sections: localSecs, fields: flatFields };
  }
  renderSectionBuilderSections();
}

function renderSectionBuilderSections() {
  const tbody = document.getElementById('sbSectionsTableBody');
  const archBody = document.getElementById('sbArchivedSectionsBody');
  if (!tbody) return;

  const customSections = (_sbAdminState.sections || []).filter(s => !s.is_builtin && !s.is_archived);
  if (!customSections.length) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:20px;color:#94a3b8">هیچ ژوورێکی تایبەت نییە؛ کلیک لە "➕ ژووری نوێ" بکە</td></tr>';
  } else {
    tbody.innerHTML = customSections.map(s => {
      const fCount = Array.isArray(s.fields)
        ? s.fields.length
        : (_sbAdminState.fields || []).filter(f => Number(f.section_id) === Number(s.id) && !f.is_archived).length;
      return `
        <tr>
          <td><i data-lucide="${escapeHtml(s.icon || 'layers')}"></i></td>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td class="tabular-nums">${fCount} خانە</td>
          <td style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary btn-sm" onclick="openCustomSectionPage('${escapeHtml(s.section_key)}')">📂 کردنەوە</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="openSbSectionModalById('${escapeHtml(s.id)}')">✏️ دەستکاری</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="archiveSbSection('${escapeHtml(s.id)}')">🗑️ سڕینەوە</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  const archived = (_sbAdminState.sections || []).filter(s => !s.is_builtin && s.is_archived);
  if (archBody) {
    archBody.innerHTML = archived.length
      ? archived.map(s => `
          <tr>
            <td><strong>${escapeHtml(s.name)}</strong></td>
            <td><button type="button" class="btn btn-success btn-sm" onclick="restoreSbSection('${escapeHtml(s.id)}')">♻️ گەڕاندنەوە</button></td>
          </tr>
        `).join('')
      : '<tr><td colspan="2" style="text-align:center;color:#94a3b8">هیچ ژوورێکی ئەرشیفکراو نییە</td></tr>';
  }

  if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') lucide.createIcons();
}

function openSbSectionModalById(sectionId) {
  const sec = (_sbAdminState.sections || []).find(s => String(s.id) === String(sectionId))
    || _sbActiveSections.find(s => String(s.id) === String(sectionId));
  openSbSectionModal(sec || null);
}

function openSbSectionModal(sec = null) {
  document.getElementById('sbSecModalTitle').textContent = sec ? '✏️ دەستکاریکردنی ژوور / بەش' : '➕ ژووری نوێ / بەشی نوێ';
  document.getElementById('sbSecId').value = sec?.id || '';
  document.getElementById('sbSecName').value = sec?.name || '';

  const colorSel = document.getElementById('sbSecColor');
  if (colorSel) {
    colorSel.innerHTML = SB_COLORS.map(c => `<option value="${c.key}">${c.label}</option>`).join('');
    colorSel.value = sec?.color || 'blue';
  }

  const selectedIcon = sec?.icon || 'layers';
  document.getElementById('sbSecIcon').value = selectedIcon;
  const picker = document.getElementById('sbIconPickerGrid');
  if (picker) {
    picker.innerHTML = SB_ICONS.map(ic => `
      <button type="button" class="btn btn-sm ${ic === selectedIcon ? 'btn-primary' : 'btn-outline'}" data-sb-icon="${ic}" onclick="selectSbIcon('${ic}')" title="${ic}">
        <i data-lucide="${ic}"></i>
      </button>
    `).join('');
  }

  if (sec && Array.isArray(sec.fields)) {
    _sbModalFields = sec.fields.map(f => ({
      id: f.id,
      field_key: f.field_key,
      label: f.label,
      field_type: f.field_type || 'text',
      options: Array.isArray(f.options) ? f.options : []
    }));
  } else if (sec && sec.id) {
    _sbModalFields = (_sbAdminState.fields || [])
      .filter(f => String(f.section_id) === String(sec.id) && !f.is_archived)
      .map(f => {
        let opts = [];
        if (Array.isArray(f.options)) opts = f.options;
        else if (f.options_json) {
          try { opts = JSON.parse(f.options_json); } catch (e) { opts = []; }
        }
        return { id: f.id, field_key: f.field_key, label: f.label, field_type: f.field_type || 'text', options: opts };
      });
  } else {
    _sbModalFields = [{ label: '', field_type: 'text', options: [] }];
  }

  renderSbModalFields();
  if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') lucide.createIcons();
  openModal('sbSectionModal');
}

function selectSbIcon(icon) {
  document.getElementById('sbSecIcon').value = icon;
  document.querySelectorAll('#sbIconPickerGrid [data-sb-icon]').forEach(btn => {
    const active = btn.dataset.sbIcon === icon;
    btn.classList.toggle('btn-primary', active);
    btn.classList.toggle('btn-outline', !active);
  });
}

function addSbModalFieldRow() {
  syncSbModalFieldsFromDom();
  _sbModalFields.push({ label: '', field_type: 'text', options: [] });
  renderSbModalFields();
}

function removeSbModalFieldRow(idx) {
  syncSbModalFieldsFromDom();
  _sbModalFields.splice(idx, 1);
  renderSbModalFields();
}

function syncSbModalFieldsFromDom() {
  document.querySelectorAll('#sbModalFieldsList .sb-inline-field').forEach((row, idx) => {
    if (!_sbModalFields[idx]) return;
    _sbModalFields[idx].label = row.querySelector('.sb-fld-label')?.value?.trim() || '';
    _sbModalFields[idx].field_type = row.querySelector('.sb-fld-type')?.value || 'text';
    const rawOpts = row.querySelector('.sb-fld-options')?.value || '';
    _sbModalFields[idx].options = rawOpts.split('\n').map(s => s.trim()).filter(Boolean);
  });
}

function onSbInlineFieldTypeChange(idx, val) {
  if (_sbModalFields[idx]) _sbModalFields[idx].field_type = val;
  const wrap = document.getElementById(`sbInlineOpts_${idx}`);
  if (wrap) wrap.style.display = val === 'dropdown' ? '' : 'none';
}

function renderSbModalFields() {
  const container = document.getElementById('sbModalFieldsList');
  if (!container) return;
  if (!_sbModalFields.length) {
    container.innerHTML = '<div style="color:#94a3b8;font-size:13px;padding:8px 0">هیچ خانەیەک نییە — کلیک لە "➕ زیادکردنی خانە" بکە</div>';
    return;
  }
  container.innerHTML = _sbModalFields.map((f, idx) => `
    <div class="sb-inline-field" style="padding:10px;border:1px solid var(--border, #2A3550);border-radius:8px;margin-bottom:8px;background:rgba(255,255,255,0.02)">
      <div style="display:grid;grid-template-columns:1fr 150px auto;gap:8px;align-items:center">
        <input type="text" class="pos-filter-input sb-fld-label" value="${escapeHtml(f.label || '')}" placeholder="ناوی خانە (بۆ نموونە: ناوی کڕیار)">
        <select class="pos-filter-input sb-fld-type" onchange="onSbInlineFieldTypeChange(${idx}, this.value)">
          ${SB_FIELD_TYPES.map(t => `<option value="${t.key}" ${f.field_type === t.key ? 'selected' : ''}>${t.label}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-danger btn-sm" onclick="removeSbModalFieldRow(${idx})" title="سڕینەوە">✕</button>
      </div>
      <div id="sbInlineOpts_${idx}" style="margin-top:8px;display:${f.field_type === 'dropdown' ? '' : 'none'}">
        <textarea class="pos-filter-input sb-fld-options" rows="3" style="width:100%" placeholder="هەر هەڵبژاردنێک لە دێڕێکدا بنووسە...">${escapeHtml((f.options || []).join('\n'))}</textarea>
      </div>
    </div>
  `).join('');
}

async function saveSbSection() {
  syncSbModalFieldsFromDom();
  const id = document.getElementById('sbSecId').value;
  const name = document.getElementById('sbSecName').value.trim();
  const icon = document.getElementById('sbSecIcon').value || 'layers';
  const color = document.getElementById('sbSecColor')?.value || 'blue';

  if (!name) {
    showToast('تکایە ناوی بەش بنووسە', 'error');
    return;
  }
  const fields = _sbModalFields.filter(f => f.label).map((f, i) => ({
    ...f,
    field_key: f.field_key || `fld_${Date.now().toString(36)}_${i}`
  }));
  if (!fields.length) {
    showToast('تکایە لانیکەم یەک خانە زیاد بکە', 'error');
    return;
  }

  let savedToApi = false;
  try {
    const payload = { name, icon, color, fields };
    const res = id && !String(id).startsWith('local_')
      ? await apiCall(`/sections/${id}`, 'PUT', payload)
      : await apiCall('/sections', 'POST', payload);
    if (res && res.success) savedToApi = true;
  } catch (e) {}

  if (!savedToApi) {
    const list = readSbLocalSections();
    if (id) {
      const idx = list.findIndex(s => String(s.id) === String(id));
      if (idx !== -1) {
        list[idx] = { ...list[idx], name, icon, color, fields };
      }
    } else {
      const newId = `local_${Date.now()}`;
      list.push({
        id: newId,
        section_key: `custom_${Date.now().toString(36)}`,
        is_builtin: 0,
        name,
        icon,
        color,
        is_visible: 1,
        is_archived: 0,
        fields
      });
    }
    writeSbLocalSections(list);
  }

  closeModal('sbSectionModal');
  showToast('✅ ژوور و خانەکان پاشەکەوت کران', 'success');
  await applySectionBuilderToDashboard();
  if (document.getElementById('page-section-builder')?.style.display !== 'none') {
    await loadSectionBuilderPage();
  }
  if (window._activeCustomSectionKey && document.getElementById('page-custom-section')?.style.display !== 'none') {
    await loadCustomSectionPage(window._activeCustomSectionKey);
  }
}

async function archiveSbSection(id) {
  if (!confirm('دڵنیایت دەتەوێت ئەم ژوورە بسڕیتەوە؟')) return;
  let doneApi = false;
  if (!String(id).startsWith('local_')) {
    try {
      await apiCall(`/sections/${id}?confirm_archive=1`, 'DELETE');
      doneApi = true;
    } catch (e) {}
  }
  if (!doneApi) {
    const list = readSbLocalSections();
    const target = list.find(s => String(s.id) === String(id));
    if (target) target.is_archived = 1;
    writeSbLocalSections(list);
  }
  showToast('✅ ژوور ئەرشیف کرا', 'success');
  await loadSectionBuilderPage();
  await applySectionBuilderToDashboard();
}

async function restoreSbSection(id) {
  let doneApi = false;
  if (!String(id).startsWith('local_')) {
    try {
      await apiCall(`/sections/${id}/restore`, 'POST', {});
      doneApi = true;
    } catch (e) {}
  }
  if (!doneApi) {
    const list = readSbLocalSections();
    const target = list.find(s => String(s.id) === String(id));
    if (target) {
      target.is_archived = 0;
      target.is_visible = 1;
    }
    writeSbLocalSections(list);
  }
  showToast('✅ ژوور گەڕێندرایەوە', 'success');
  await loadSectionBuilderPage();
  await applySectionBuilderToDashboard();
}

// =============================================================
// Runtime Flexible Room Page (#page-custom-section)
// =============================================================
function openCustomSectionPage(sectionKey) {
  window._activeCustomSectionKey = sectionKey;
  const sec = _sbActiveSections.find(s => s.section_key === sectionKey)
    || (_sbAdminState.sections || []).find(s => s.section_key === sectionKey);
  openPosTab(`custom-section:${sectionKey}`, sec?.name || sectionKey, 'custom-section');
}

function getRoomPrefsKey(sectionKey) {
  return `autopart_room_prefs_${sectionKey}`;
}

function setCustomRoomViewMode(mode) {
  _sbCurrentCustom.viewMode = mode;
  if (_sbCurrentCustom.section) {
    try {
      const prefs = JSON.parse(localStorage.getItem(getRoomPrefsKey(_sbCurrentCustom.section.section_key)) || '{}');
      prefs.viewMode = mode;
      localStorage.setItem(getRoomPrefsKey(_sbCurrentCustom.section.section_key), JSON.stringify(prefs));
    } catch (e) {}
  }
  renderCustomSectionView();
}

function setCustomRoomCardSize(size) {
  _sbCurrentCustom.cardSize = size;
  if (_sbCurrentCustom.section) {
    try {
      const prefs = JSON.parse(localStorage.getItem(getRoomPrefsKey(_sbCurrentCustom.section.section_key)) || '{}');
      prefs.cardSize = size;
      localStorage.setItem(getRoomPrefsKey(_sbCurrentCustom.section.section_key), JSON.stringify(prefs));
    } catch (e) {}
  }
  renderCustomSectionView();
}

function editCurrentCustomRoom() {
  if (_sbCurrentCustom.section) {
    openSbSectionModal(_sbCurrentCustom.section);
  }
}

async function loadCustomSectionPage(sectionKey = window._activeCustomSectionKey) {
  if (!sectionKey) return;
  let section = null;
  let fields = [];
  let records = [];

  try {
    const recRes = await apiCall(`/sections/${encodeURIComponent(sectionKey)}/records`);
    if (recRes && recRes.success && recRes.data) {
      section = recRes.data.section;
      fields = (recRes.data.fields || []).map(f => {
        let options = [];
        if (f.options_json) { try { options = JSON.parse(f.options_json); } catch (e) {} }
        return { ...f, options };
      });
      records = recRes.data.records || [];
    }
  } catch (e) {}

  if (!section) {
    const localSec = readSbLocalSections().find(s => s.section_key === sectionKey);
    if (!localSec) {
      showToast('بەش نەدۆزرایەوە', 'error');
      return;
    }
    section = localSec;
    fields = localSec.fields || [];
    records = readSbLocalRecords(sectionKey);
  }

  let prefs = { viewMode: 'table', cardSize: 'medium' };
  try {
    const saved = JSON.parse(localStorage.getItem(getRoomPrefsKey(sectionKey)) || '{}');
    if (saved.viewMode) prefs.viewMode = saved.viewMode;
    if (saved.cardSize) prefs.cardSize = saved.cardSize;
  } catch (e) {}

  _sbCurrentCustom = {
    section: { ...section, fields },
    fields,
    records,
    viewMode: prefs.viewMode,
    cardSize: prefs.cardSize
  };
  document.getElementById('customSectionPageTitle').textContent = section.name;
  document.getElementById('customSectionSearch').value = '';
  const sizeSel = document.getElementById('customRoomSizeSelect');
  if (sizeSel) sizeSel.value = prefs.cardSize;
  renderCustomSectionView();
}

function getFilteredCustomRecords() {
  const q = String(document.getElementById('customSectionSearch')?.value || '').trim().toLowerCase();
  const fields = _sbCurrentCustom.fields || [];
  return (_sbCurrentCustom.records || []).filter(r => {
    if (!q) return true;
    const text = fields.map(f => String(r.data?.[f.field_key] || '')).join(' ').toLowerCase();
    return text.includes(q);
  });
}

function renderCustomSectionView() {
  const tableWrap = document.getElementById('customSectionTableWrap');
  const cardsWrap = document.getElementById('customSectionCardsWrap');
  const isCards = _sbCurrentCustom.viewMode === 'cards';
  if (tableWrap) tableWrap.style.display = isCards ? 'none' : '';
  if (cardsWrap) cardsWrap.style.display = isCards ? 'grid' : 'none';

  document.querySelectorAll('.room-view-btn').forEach(b => {
    const active = b.dataset.roomView === _sbCurrentCustom.viewMode;
    b.classList.toggle('btn-primary', active);
    b.classList.toggle('btn-outline', !active);
  });

  if (isCards) renderCustomSectionCards();
  else renderCustomSectionTable();
}

function renderCustomSectionCards() {
  const wrap = document.getElementById('customSectionCardsWrap');
  if (!wrap) return;
  const fields = _sbCurrentCustom.fields || [];
  const rows = getFilteredCustomRecords();
  const minW = _sbCurrentCustom.cardSize === 'small' ? '220px' : (_sbCurrentCustom.cardSize === 'big' ? '420px' : '300px');
  wrap.style.gridTemplateColumns = `repeat(auto-fill, minmax(${minW}, 1fr))`;

  if (!rows.length) {
    wrap.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:24px;color:#94a3b8">هیچ تۆمارێک نییە</div>';
    return;
  }

  wrap.innerHTML = rows.map(r => `
    <div style="background:var(--bg, #131A2B);border:1px solid var(--border, #2A3550);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px">
      ${fields.map(f => `
        <div style="display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid rgba(255,255,255,0.06);padding-bottom:6px">
          <span style="color:#94a3b8;font-size:12px">${escapeHtml(f.label)}</span>
          <strong style="font-size:14px">${escapeHtml(r.data?.[f.field_key] ?? '—')}</strong>
        </div>
      `).join('')}
      <div style="display:flex;gap:8px;margin-top:6px;justify-content:flex-end">
        <button type="button" class="btn btn-outline btn-sm" onclick="openCustomRecordModal('${escapeHtml(r.id)}')">✏️ دەستکاری</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteCustomRecord('${escapeHtml(r.id)}')">🗑️ سڕینەوە</button>
      </div>
    </div>
  `).join('');
}

function renderCustomSectionTable() {
  const thead = document.getElementById('customSectionTableHead');
  const tbody = document.getElementById('customSectionTableBody');
  if (!thead || !tbody) return;
  const fields = _sbCurrentCustom.fields || [];

  thead.innerHTML = `<tr><th>#</th>${fields.map(f => `<th>${escapeHtml(f.label)}</th>`).join('')}<th>کردار</th></tr>`;

  const rows = getFilteredCustomRecords();
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="${fields.length + 2}" style="text-align:center;padding:20px;color:#94a3b8">هیچ تۆمارێک نییە</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((r, idx) => `
    <tr>
      <td>${idx + 1}</td>
      ${fields.map(f => `<td>${escapeHtml(r.data?.[f.field_key] ?? '—')}</td>`).join('')}
      <td style="display:flex;gap:6px">
        <button type="button" class="btn btn-outline btn-sm" onclick="openCustomRecordModal('${escapeHtml(r.id)}')">✏️</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteCustomRecord('${escapeHtml(r.id)}')">🗑️</button>
      </td>
    </tr>
  `).join('');
}

function openCustomRecordModal(recordId = null) {
  const rec = recordId ? (_sbCurrentCustom.records || []).find(r => String(r.id) === String(recordId)) : null;
  document.getElementById('customRecordId').value = rec?.id || '';
  document.getElementById('customRecordModalTitle').textContent = rec ? '✏️ دەستکاریکردنی تۆمار' : `➕ زیادکردن بۆ ${_sbCurrentCustom.section?.name || ''}`;
  const container = document.getElementById('customRecordFieldsContainer');
  const fields = _sbCurrentCustom.fields || [];

  container.innerHTML = fields.map(f => {
    const val = rec?.data?.[f.field_key] ?? '';
    let inputHtml = '';
    if (f.field_type === 'number') {
      inputHtml = `<input type="number" step="any" class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" value="${escapeHtml(val)}" style="width:100%">`;
    } else if (f.field_type === 'date') {
      inputHtml = `<input type="date" class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" value="${escapeHtml(val)}" style="width:100%">`;
    } else if (f.field_type === 'dropdown') {
      inputHtml = `<select class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" style="width:100%"><option value="">-- هەڵبژێرە --</option>${(f.options || []).map(o => `<option value="${escapeHtml(o)}" ${String(val) === String(o) ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select>`;
    } else {
      inputHtml = `<input type="text" class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" value="${escapeHtml(val)}" style="width:100%">`;
    }
    return `<div class="form-group" style="margin-bottom:12px"><label>${escapeHtml(f.label)}</label>${inputHtml}</div>`;
  }).join('');

  openModal('customRecordModal');
}

async function saveCustomRecord() {
  const secKey = _sbCurrentCustom.section?.section_key;
  if (!secKey) return;
  const recordId = document.getElementById('customRecordId').value;
  const data = {};
  document.querySelectorAll('#customRecordFieldsContainer .custom-rec-input').forEach(el => {
    const key = el.dataset.fkey;
    if (key) data[key] = el.value;
  });

  let savedToApi = false;
  if (!String(_sbCurrentCustom.section.id).startsWith('local_')) {
    try {
      const res = recordId
        ? await apiCall(`/sections/${encodeURIComponent(secKey)}/records/${recordId}`, 'PUT', { data })
        : await apiCall(`/sections/${encodeURIComponent(secKey)}/records`, 'POST', { data });
      if (res && res.success) savedToApi = true;
    } catch (e) {}
  }

  if (!savedToApi) {
    const list = readSbLocalRecords(secKey);
    if (recordId) {
      const idx = list.findIndex(r => String(r.id) === String(recordId));
      if (idx !== -1) list[idx] = { ...list[idx], data };
    } else {
      list.unshift({ id: `rec_${Date.now()}`, data, created_at: new Date().toISOString() });
    }
    writeSbLocalRecords(secKey, list);
  }

  closeModal('customRecordModal');
  showToast('✅ تۆمار پاشەکەوت کرا', 'success');
  await loadCustomSectionPage(secKey);
}

async function deleteCustomRecord(recordId) {
  const secKey = _sbCurrentCustom.section?.section_key;
  if (!secKey || !confirm('دڵنیایت دەتەوێت ئەم تۆمارە بسڕیتەوە؟')) return;
  let doneApi = false;
  if (!String(_sbCurrentCustom.section.id).startsWith('local_') && !String(recordId).startsWith('rec_')) {
    try {
      await apiCall(`/sections/${encodeURIComponent(secKey)}/records/${recordId}`, 'DELETE');
      doneApi = true;
    } catch (e) {}
  }
  if (!doneApi) {
    const list = readSbLocalRecords(secKey).filter(r => String(r.id) !== String(recordId));
    writeSbLocalRecords(secKey, list);
  }
  showToast('✅ تۆمار سڕایەوە', 'success');
  await loadCustomSectionPage(secKey);
}

function exportCustomSectionToExcel() {
  const rows = getFilteredCustomRecords();
  const fields = _sbCurrentCustom.fields || [];
  if (!rows.length || typeof XLSX === 'undefined') {
    showToast('هیچ داتایەک نییە بۆ هەناردەکردن', 'error');
    return;
  }
  const sheetRows = rows.map((r, i) => {
    const obj = { '#': i + 1 };
    fields.forEach(f => { obj[f.label] = r.data?.[f.field_key] ?? ''; });
    return obj;
  });
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  XLSX.utils.book_append_sheet(wb, ws, 'SectionData');
  XLSX.writeFile(wb, `${_sbCurrentCustom.section?.section_key || 'section'}_${getBaghdadTodayYMD()}.xlsx`);
}

function printCustomSectionReport() {
  const rows = getFilteredCustomRecords();
  const fields = _sbCurrentCustom.fields || [];
  if (!rows.length) {
    showToast('هیچ تۆمارێک نییە بۆ چاپکردن', 'error');
    return;
  }
  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">Auto Part</div>
        <div class="a4-invoice-title">${escapeHtml(_sbCurrentCustom.section?.name || '')}</div>
      </div>
      <div class="a4-invoice-meta"><div><strong>بەرواری چاپ:</strong> ${getBaghdadTodayYMD()}</div></div>
      <table class="a4-invoice-table">
        <thead><tr><th>#</th>${fields.map(f => `<th>${escapeHtml(f.label)}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td>${fields.map(f => `<td>${escapeHtml(r.data?.[f.field_key] ?? '—')}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}
