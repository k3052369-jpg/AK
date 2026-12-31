/**
 * Simple Section Builder (دروستکەری بەش)
 * Flow: New section -> name + icon -> Add fields (text, number, date, dropdown) -> Save
 */

const SB_ICONS = [
  'layers', 'folder', 'package', 'wrench', 'car', 'truck', 'users', 'building-2',
  'receipt', 'wallet', 'banknote', 'calendar', 'clipboard-list', 'file-text',
  'shield-check', 'tag', 'star', 'settings', 'archive', 'phone'
];

const SB_FIELD_TYPES = [
  { key: 'text', label: 'دەق (Text)' },
  { key: 'number', label: 'ژمارە (Number)' },
  { key: 'date', label: 'بەروار (Date)' },
  { key: 'dropdown', label: 'لیست (Dropdown)' }
];

let _sbAdminState = { sections: [], fields: [] };
let _sbActiveSections = [];
let _sbModalFields = [];
let _sbCurrentCustom = { section: null, fields: [], records: [], canEdit: true };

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
  if (!token) return;

  try {
    const res = await apiCall('/sections/active');
    if (res && res.success && Array.isArray(res.data)) {
      _sbActiveSections = res.data;
    }
  } catch (e) {
    return;
  }

  const customGrid = document.getElementById('customSectionsGrid');
  const customGroup = document.getElementById('customSectionsGroup');
  if (!customGrid) return;

  customGrid.innerHTML = '';
  const customSections = _sbActiveSections.filter(s => !s.is_builtin && !s.is_archived && Boolean(s.is_visible) && s.can_view !== false);
  if (customGroup) customGroup.style.display = customSections.length ? '' : 'none';

  customSections.forEach(sec => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'safe-pos-card pos-color-blue';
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
  try {
    const res = await apiCall('/sections/admin');
    if (res && res.success && res.data) {
      _sbAdminState = res.data;
    }
  } catch (e) {
    showToast(e.message || 'هەڵە لە هێنانی داتای دروستکەری بەش', 'error');
  }
  renderSectionBuilderSections();
}

function renderSectionBuilderSections() {
  const tbody = document.getElementById('sbSectionsTableBody');
  const archBody = document.getElementById('sbArchivedSectionsBody');
  if (!tbody) return;

  const customSections = (_sbAdminState.sections || []).filter(s => !s.is_builtin && !s.is_archived);
  if (!customSections.length) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:20px;color:#94a3b8">هیچ بەشێکی تایبەت نییە؛ کلیک لە "➕ بەشی نوێ" بکە</td></tr>';
  } else {
    tbody.innerHTML = customSections.map(s => {
      const fCount = (_sbAdminState.fields || []).filter(f => Number(f.section_id) === Number(s.id) && !f.is_archived).length;
      return `
        <tr>
          <td><i data-lucide="${escapeHtml(s.icon || 'layers')}"></i></td>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td class="tabular-nums">${fCount} خانە</td>
          <td style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary btn-sm" onclick="openCustomSectionPage('${escapeHtml(s.section_key)}')">📂 کردنەوە</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="openSbSectionModalById(${s.id})">✏️ دەستکاری</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="archiveSbSection(${s.id})">🗑️ سڕینەوە</button>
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
            <td><button type="button" class="btn btn-success btn-sm" onclick="restoreSbSection(${s.id})">♻️ گەڕاندنەوە</button></td>
          </tr>
        `).join('')
      : '<tr><td colspan="2" style="text-align:center;color:#94a3b8">هیچ بەشێکی ئەرشیفکراو نییە</td></tr>';
  }

  if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') lucide.createIcons();
}

function openSbSectionModalById(sectionId) {
  const sec = (_sbAdminState.sections || []).find(s => Number(s.id) === Number(sectionId));
  openSbSectionModal(sec || null);
}

function openSbSectionModal(sec = null) {
  document.getElementById('sbSecModalTitle').textContent = sec ? '✏️ دەستکاریکردنی بەش' : '➕ بەشی نوێ';
  document.getElementById('sbSecId').value = sec?.id || '';
  document.getElementById('sbSecName').value = sec?.name || '';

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

  if (sec && sec.id) {
    _sbModalFields = (_sbAdminState.fields || [])
      .filter(f => Number(f.section_id) === Number(sec.id) && !f.is_archived)
      .map(f => {
        let opts = [];
        if (Array.isArray(f.options)) opts = f.options;
        else if (f.options_json) {
          try { opts = JSON.parse(f.options_json); } catch (e) { opts = []; }
        }
        return { id: f.id, field_key: f.field_key, label: f.label, field_type: f.field_type || 'text', options };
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

  if (!name) {
    showToast('تکایە ناوی بەش بنووسە', 'error');
    return;
  }
  const fields = _sbModalFields.filter(f => f.label);
  if (!fields.length) {
    showToast('تکایە لانیکەم یەک خانە زیاد بکە', 'error');
    return;
  }

  try {
    const payload = { name, icon, fields };
    const res = id
      ? await apiCall(`/sections/${id}`, 'PUT', payload)
      : await apiCall('/sections', 'POST', payload);
    if (!res.success) throw new Error(res.message || 'هەڵە لە پاشەکەوتکردن');
    closeModal('sbSectionModal');
    showToast('✅ بەش و خانەکان پاشەکەوت کران', 'success');
    await loadSectionBuilderPage();
    await applySectionBuilderToDashboard();
  } catch (e) {
    showToast(e.message || 'هەڵە لە پاشەکەوتکردنی بەش', 'error');
  }
}

async function archiveSbSection(id) {
  if (!confirm('دڵنیایت دەتەوێت ئەم بەشە بسڕیتەوە؟')) return;
  try {
    await apiCall(`/sections/${id}`, 'DELETE');
    showToast('✅ بەش ئەرشیف کرا', 'success');
    await loadSectionBuilderPage();
    await applySectionBuilderToDashboard();
  } catch (e) {
    if (String(e.message || '').includes('تۆماری تێدایە')) {
      if (!confirm(e.message)) return;
      await apiCall(`/sections/${id}?confirm_archive=1`, 'DELETE');
      showToast('✅ بەش ئەرشیف کرا', 'success');
      await loadSectionBuilderPage();
      await applySectionBuilderToDashboard();
      return;
    }
    showToast(e.message || 'هەڵە لە ئەرشیفکردن', 'error');
  }
}

async function restoreSbSection(id) {
  try {
    await apiCall(`/sections/${id}/restore`, 'POST', {});
    showToast('✅ بەش گەڕێندرایەوە', 'success');
    await loadSectionBuilderPage();
    await applySectionBuilderToDashboard();
  } catch (e) {
    showToast(e.message || 'هەڵە لە گەڕاندنەوە', 'error');
  }
}

// =============================================================
// Runtime Custom Section Page (#page-custom-section)
// =============================================================
function openCustomSectionPage(sectionKey) {
  window._activeCustomSectionKey = sectionKey;
  const sec = _sbActiveSections.find(s => s.section_key === sectionKey)
    || (_sbAdminState.sections || []).find(s => s.section_key === sectionKey);
  openPosTab(`custom-section:${sectionKey}`, sec?.name || sectionKey, 'custom-section');
}

async function loadCustomSectionPage(sectionKey = window._activeCustomSectionKey) {
  if (!sectionKey) return;
  try {
    const recRes = await apiCall(`/sections/${encodeURIComponent(sectionKey)}/records`);
    _sbCurrentCustom = {
      section: recRes.data.section,
      fields: (recRes.data.fields || []).map(f => {
        let options = [];
        if (f.options_json) { try { options = JSON.parse(f.options_json); } catch (e) {} }
        return { ...f, options };
      }),
      records: recRes.data.records || [],
      canEdit: true
    };
    document.getElementById('customSectionPageTitle').textContent = _sbCurrentCustom.section.name;
    document.getElementById('customSectionSearch').value = '';
    renderCustomSectionTable();
  } catch (e) {
    showToast(e.message || 'هەڵە لە بارکردنی بەش', 'error');
  }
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
        <button type="button" class="btn btn-outline btn-sm" onclick="openCustomRecordModal(${r.id})">✏️</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteCustomRecord(${r.id})">🗑️</button>
      </td>
    </tr>
  `).join('');
}

function openCustomRecordModal(recordId = null) {
  const rec = recordId ? (_sbCurrentCustom.records || []).find(r => Number(r.id) === Number(recordId)) : null;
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

  try {
    const res = recordId
      ? await apiCall(`/sections/${encodeURIComponent(secKey)}/records/${recordId}`, 'PUT', { data })
      : await apiCall(`/sections/${encodeURIComponent(secKey)}/records`, 'POST', { data });
    if (!res.success) throw new Error(res.message || 'هەڵە');
    closeModal('customRecordModal');
    showToast('✅ تۆمار پاشەکەوت کرا', 'success');
    await loadCustomSectionPage(secKey);
  } catch (e) {
    showToast(e.message || 'هەڵە لە پاشەکەوتکردن', 'error');
  }
}

async function deleteCustomRecord(recordId) {
  const secKey = _sbCurrentCustom.section?.section_key;
  if (!secKey || !confirm('دڵنیایت دەتەوێت ئەم تۆمارە بسڕیتەوە؟')) return;
  try {
    await apiCall(`/sections/${encodeURIComponent(secKey)}/records/${recordId}`, 'DELETE');
    showToast('✅ تۆمار سڕایەوە', 'success');
    await loadCustomSectionPage(secKey);
  } catch (e) {
    showToast(e.message || 'هەڵە لە سڕینەوە', 'error');
  }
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
