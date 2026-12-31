/**
 * Section Builder (دروستکەری بەش) & Dynamic Custom Section Runtime
 * Admin-only builder inside Settings; dynamic CRUD + Search + Filter + Print + Excel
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

const SB_GROUPS = [
  { key: 'sales', label: 'فرۆشتن و کاش' },
  { key: 'stock', label: 'کۆگا و کاڵا' },
  { key: 'debts', label: 'قەرز و قیست' },
  { key: 'reports', label: 'ڕاپۆرت و حسابات' },
  { key: 'system', label: 'سیستەم' },
  { key: 'custom', label: 'بەشە تایبەتەکان' }
];

const SB_FIELD_TYPES = [
  { key: 'text', label: 'دەق (Text)' },
  { key: 'number', label: 'ژمارە (Number)' },
  { key: 'money_iqd', label: 'پارە - دینار (IQD)' },
  { key: 'money_usd', label: 'پارە - دۆلار (USD)' },
  { key: 'date', label: 'بەروار (Date)' },
  { key: 'dropdown', label: 'لیست (Dropdown)' },
  { key: 'checkbox', label: 'دیاریکردن (Checkbox)' },
  { key: 'photo', label: 'وێنە (Photo)' },
  { key: 'link_product', label: 'بەستنەوە بە کاڵا' },
  { key: 'link_customer', label: 'بەستنەوە بە کڕیار' },
  { key: 'link_company', label: 'بەستنەوە بە کۆمپانیا' }
];

let _sbAdminState = { sections: [], fields: [], users: [], permissions: [] };
let _sbActiveSections = [];
let _sbCurrentCustom = { section: null, fields: [], records: [], canEdit: false, products: [], customers: [], companies: [] };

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
  if (row) {
    row.style.display = isCurrentUserAdmin() ? 'flex' : 'none';
  }
}

function getBuiltinSectionsFromDom() {
  const list = [];
  let idx = 1;
  document.querySelectorAll('.safe-pos-grid > .safe-pos-card[data-module-id], .safe-pos-grid > .safe-pos-card[onclick*="handlePosModule"]').forEach(card => {
    if (card.dataset.customSection) return;
    let modId = card.dataset.moduleId || '';
    if (!modId) {
      const m = String(card.getAttribute('onclick') || '').match(/handlePosModule\(['"]([^'"]+)['"]\)/);
      if (m) modId = m[1];
    }
    if (!modId) return;
    const grid = card.closest('.safe-pos-grid');
    const groupKey = grid?.dataset.group || 'custom';
    const title = card.querySelector('.card-label')?.textContent?.trim() || card.getAttribute('title') || modId;
    const iconEl = card.querySelector('[data-lucide]');
    const icon = iconEl?.getAttribute('data-lucide') || 'layers';
    const colorMatch = Array.from(card.classList).find(c => c.startsWith('pos-color-'));
    const color = colorMatch ? colorMatch.replace('pos-color-', '') : 'blue';
    list.push({
      section_key: modId,
      is_builtin: 1,
      name: title,
      group_key: groupKey,
      icon,
      color,
      sort_order: idx++ * 10,
      is_visible: 1
    });
  });
  return list;
}

async function applySectionBuilderToDashboard() {
  updateSectionBuilderSettingsVisibility();
  try {
    const res = await apiCall('/sections/active').catch(() => null);
    if (res && res.success && Array.isArray(res.data)) {
      _sbActiveSections = res.data;
    }
  } catch (e) {}

  const overrideMap = new Map(_sbActiveSections.map(s => [s.section_key, s]));

  // 1. Apply overrides and permissions to built-in cards
  document.querySelectorAll('.safe-pos-grid > .safe-pos-card').forEach(card => {
    if (card.dataset.customSection) {
      card.remove();
      return;
    }
    const m = String(card.getAttribute('onclick') || '').match(/handlePosModule\(['"]([^'"]+)['"]\)/);
    const modId = card.dataset.moduleId || (m ? m[1] : '');
    if (!modId) return;
    card.dataset.moduleId = modId;
    const ov = overrideMap.get(modId);
    if (!ov) return;

    const visible = Boolean(ov.is_visible) && ov.can_view !== false;
    card.style.display = visible ? '' : 'none';
    card.style.order = String(Number(ov.sort_order) || 0);

    const titleEl = card.querySelector('.card-label');
    if (titleEl && ov.name) {
      titleEl.textContent = ov.name;
      card.setAttribute('title', ov.name);
    }
    if (ov.color) {
      ['blue', 'green', 'orange', 'purple', 'red', 'brown'].forEach(c => card.classList.remove(`pos-color-${c}`));
      card.classList.add(`pos-color-${ov.color}`);
    }
    if (ov.icon) {
      const iconEl = card.querySelector('.card-icon [data-lucide], .card-icon svg');
      if (iconEl) {
        const i = document.createElement('i');
        i.setAttribute('data-lucide', ov.icon);
        iconEl.replaceWith(i);
      }
    }
  });

  // 2. Render custom section tiles
  const customSections = _sbActiveSections.filter(s => !s.is_builtin && !s.is_archived && Boolean(s.is_visible) && s.can_view !== false);
  const customGrid = document.getElementById('customSectionsGrid') || document.querySelector('.safe-pos-grid');
  const customGroup = document.getElementById('customSectionsGroup');
  if (customGroup) customGroup.style.display = customSections.length ? '' : 'none';

  if (customGrid) {
    customSections
      .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0))
      .forEach(sec => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `safe-pos-card pos-color-${sec.color || 'blue'}`;
        btn.dataset.customSection = sec.section_key;
        btn.style.order = String(Number(sec.sort_order) || 100);
        btn.setAttribute('title', sec.name);
        btn.onclick = () => openCustomSectionPage(sec.section_key);
        btn.innerHTML = `
          <div class="card-icon"><i data-lucide="${escapeHtml(sec.icon || 'layers')}"></i></div>
          <div class="card-label">${escapeHtml(sec.name)}</div>
        `;
        customGrid.appendChild(btn);
      });
  }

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
  switchSectionBuilderTab(window._sbCurrentTab || 'sections');
}

function switchSectionBuilderTab(tab) {
  window._sbCurrentTab = tab;
  document.querySelectorAll('.sb-tab-btn').forEach(b => {
    const active = b.dataset.sbTab === tab;
    b.classList.toggle('btn-primary', active);
    b.classList.toggle('btn-outline', !active);
  });
  document.querySelectorAll('.sb-tab-pane').forEach(p => {
    p.style.display = p.dataset.sbPane === tab ? '' : 'none';
  });
  if (tab === 'sections') renderSectionBuilderSections();
  else if (tab === 'fields') renderSectionBuilderFieldsTab();
  else if (tab === 'permissions') renderSectionBuilderPermissionsTab();
}

function renderSectionBuilderSections() {
  const tbody = document.getElementById('sbSectionsTableBody');
  const archBody = document.getElementById('sbArchivedSectionsBody');
  if (!tbody) return;

  const dbSections = _sbAdminState.sections || [];
  const dbMap = new Map(dbSections.map(s => [s.section_key, s]));
  const builtins = getBuiltinSectionsFromDom();

  const merged = [];
  builtins.forEach(b => {
    const ov = dbMap.get(b.section_key);
    merged.push(ov ? { ...b, ...ov, is_builtin: 1 } : b);
  });
  dbSections.forEach(s => {
    if (!s.is_builtin && !s.is_archived) merged.push(s);
  });
  merged.sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));

  tbody.innerHTML = merged.map(s => `
    <tr>
      <td><i data-lucide="${escapeHtml(s.icon || 'layers')}"></i></td>
      <td><strong>${escapeHtml(s.name)}</strong> ${s.is_builtin ? '<span class="pos-badge">سەرەکی</span>' : '<span class="pos-badge success">تایبەت</span>'}</td>
      <td><code>${escapeHtml(s.section_key)}</code></td>
      <td>${escapeHtml(s.color || 'blue')}</td>
      <td class="tabular-nums">${Number(s.sort_order) || 0}</td>
      <td>${s.is_visible === 0 ? '<span class="pos-badge danger">شاراوە</span>' : '<span class="pos-badge success">دیار</span>'}</td>
      <td style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="btn btn-outline btn-sm" onclick='openSbSectionModal(${JSON.stringify(s).replace(/'/g, "&#39;")})'>✏️ دەستکاری</button>
        ${!s.is_builtin && s.id ? `<button type="button" class="btn btn-outline btn-sm" onclick="switchSectionBuilderTabWithSection('fields', ${s.id})">🧩 خانەکان</button>` : ''}
        ${!s.is_builtin && s.id ? `<button type="button" class="btn btn-danger btn-sm" onclick="archiveSbSection(${s.id})">🗑️ سڕینەوە</button>` : ''}
      </td>
    </tr>
  `).join('');

  const archived = dbSections.filter(s => s.is_archived);
  if (archBody) {
    archBody.innerHTML = archived.length
      ? archived.map(s => `
          <tr>
            <td><strong>${escapeHtml(s.name)}</strong></td>
            <td><code>${escapeHtml(s.section_key)}</code></td>
            <td><button type="button" class="btn btn-success btn-sm" onclick="restoreSbSection(${s.id})">♻️ گەڕاندنەوە</button></td>
          </tr>
        `).join('')
      : '<tr><td colspan="3" style="text-align:center;color:#94a3b8">هیچ بەشێکی ئەرشیفکراو نییە</td></tr>';
  }

  if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') lucide.createIcons();
}

function switchSectionBuilderTabWithSection(tab, sectionId) {
  window._sbSelectedFieldSectionId = String(sectionId);
  switchSectionBuilderTab(tab);
}

function openSbSectionModal(sec = null) {
  const isNew = !sec;
  document.getElementById('sbSecModalTitle').textContent = isNew ? '➕ زیادکردنی بەشی نوێ' : '✏️ دەستکاریکردنی بەش';
  document.getElementById('sbSecId').value = sec?.id || '';
  document.getElementById('sbSecKey').value = sec?.section_key || '';
  document.getElementById('sbSecIsBuiltin').value = sec?.is_builtin ? '1' : '0';
  document.getElementById('sbSecName').value = sec?.name || '';
  document.getElementById('sbSecOrder').value = sec?.sort_order ?? 100;
  document.getElementById('sbSecVisible').checked = sec ? (sec.is_visible !== 0) : true;

  const groupSel = document.getElementById('sbSecGroup');
  if (groupSel) {
    groupSel.innerHTML = SB_GROUPS.map(g => `<option value="${g.key}">${g.label}</option>`).join('');
    groupSel.value = sec?.group_key || 'custom';
  }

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

async function saveSbSection() {
  const id = document.getElementById('sbSecId').value;
  const payload = {
    section_key: document.getElementById('sbSecKey').value || undefined,
    is_builtin: document.getElementById('sbSecIsBuiltin').value === '1',
    name: document.getElementById('sbSecName').value.trim(),
    group_key: document.getElementById('sbSecGroup').value || 'custom',
    icon: document.getElementById('sbSecIcon').value || 'layers',
    color: document.getElementById('sbSecColor').value || 'blue',
    sort_order: Number(document.getElementById('sbSecOrder').value) || 100,
    is_visible: document.getElementById('sbSecVisible').checked
  };
  if (!payload.name) {
    showToast('تکایە ناوی بەش بنووسە', 'error');
    return;
  }
  try {
    const res = id
      ? await apiCall(`/sections/${id}`, 'PUT', payload)
      : await apiCall('/sections', 'POST', payload);
    if (!res.success) throw new Error(res.message || 'هەڵە');
    closeModal('sbSectionModal');
    showToast('✅ بەش پاشەکەوت کرا', 'success');
    await loadSectionBuilderPage();
    await applySectionBuilderToDashboard();
  } catch (e) {
    showToast(e.message || 'هەڵە لە پاشەکەوتکردنی بەش', 'error');
  }
}

async function archiveSbSection(id) {
  if (!confirm('دڵنیایت دەتەوێت ئەم بەشە بسڕیتەوە؟')) return;
  try {
    let res = await apiCall(`/sections/${id}`, 'DELETE');
    if (res && res.needs_confirm) {
      if (!confirm(res.message)) return;
      res = await apiCall(`/sections/${id}?confirm_archive=1`, 'DELETE');
    }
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

function renderSectionBuilderFieldsTab() {
  const sel = document.getElementById('sbFieldSectionSelect');
  const tbody = document.getElementById('sbFieldsTableBody');
  const archBody = document.getElementById('sbArchivedFieldsBody');
  if (!sel || !tbody) return;

  const customSecs = (_sbAdminState.sections || []).filter(s => !s.is_builtin && !s.is_archived);
  const prev = window._sbSelectedFieldSectionId || sel.value;
  sel.innerHTML = '<option value="">-- بەشێک هەڵبژێرە --</option>' +
    customSecs.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
  if (prev && customSecs.some(s => String(s.id) === String(prev))) {
    sel.value = String(prev);
  } else if (customSecs.length) {
    sel.value = String(customSecs[0].id);
  }
  const secId = Number(sel.value);
  window._sbSelectedFieldSectionId = secId ? String(secId) : '';

  const fields = (_sbAdminState.fields || []).filter(f => Number(f.section_id) === secId);
  const active = fields.filter(f => !f.is_archived).sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
  const archived = fields.filter(f => f.is_archived);

  if (!secId) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#94a3b8">سەرەتا بەشێکی تایبەت دروست بکە</td></tr>';
  } else if (!active.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#94a3b8">هیچ خانەیەک نییە؛ خانەی نوێ زیاد بکە</td></tr>';
  } else {
    tbody.innerHTML = active.map(f => {
      const typeLabel = SB_FIELD_TYPES.find(t => t.key === f.field_type)?.label || f.field_type;
      return `
        <tr>
          <td><strong>${escapeHtml(f.label)}</strong></td>
          <td><code>${escapeHtml(f.field_key)}</code></td>
          <td>${escapeHtml(typeLabel)}</td>
          <td>${f.is_required ? '<span class="pos-badge danger">پێویستە</span>' : 'ئارەزوومەندانە'}</td>
          <td class="tabular-nums">${Number(f.sort_order) || 0}</td>
          <td style="display:flex;gap:6px">
            <button type="button" class="btn btn-outline btn-sm" onclick='openSbFieldModal(${JSON.stringify(f).replace(/'/g, "&#39;")})'>✏️</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="archiveSbField(${f.id})">🗑️</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  if (archBody) {
    archBody.innerHTML = archived.length
      ? archived.map(f => `
          <tr>
            <td><strong>${escapeHtml(f.label)}</strong></td>
            <td><code>${escapeHtml(f.field_key)}</code></td>
            <td><button type="button" class="btn btn-success btn-sm" onclick="restoreSbField(${f.id})">♻️ گەڕاندنەوە</button></td>
          </tr>
        `).join('')
      : '<tr><td colspan="3" style="text-align:center;color:#94a3b8">هیچ خانەیەکی ئەرشیفکراو نییە</td></tr>';
  }
}

function onSbFieldTypeChange() {
  const t = document.getElementById('sbFldType')?.value;
  const wrap = document.getElementById('sbFldOptionsWrap');
  if (wrap) wrap.style.display = t === 'dropdown' ? '' : 'none';
}

function openSbFieldModal(fld = null) {
  const secId = Number(document.getElementById('sbFieldSectionSelect')?.value);
  if (!secId && !fld) {
    showToast('تکایە سەرەتا بەشێک هەڵبژێرە', 'error');
    return;
  }
  document.getElementById('sbFldId').value = fld?.id || '';
  document.getElementById('sbFldLabel').value = fld?.label || '';
  document.getElementById('sbFldOrder').value = fld?.sort_order ?? 10;
  document.getElementById('sbFldRequired').checked = Boolean(fld?.is_required);

  const typeSel = document.getElementById('sbFldType');
  typeSel.innerHTML = SB_FIELD_TYPES.map(t => `<option value="${t.key}">${t.label}</option>`).join('');
  typeSel.value = fld?.field_type || 'text';

  let opts = '';
  if (fld?.options_json) {
    try { opts = JSON.parse(fld.options_json).join('\n'); } catch (e) {}
  }
  document.getElementById('sbFldOptions').value = opts;
  onSbFieldTypeChange();
  openModal('sbFieldModal');
}

async function saveSbField() {
  const fldId = document.getElementById('sbFldId').value;
  const secId = Number(document.getElementById('sbFieldSectionSelect')?.value);
  const label = document.getElementById('sbFldLabel').value.trim();
  const fieldType = document.getElementById('sbFldType').value;
  const sortOrder = Number(document.getElementById('sbFldOrder').value) || 0;
  const isRequired = document.getElementById('sbFldRequired').checked;
  const options = document.getElementById('sbFldOptions').value
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean);

  if (!label) {
    showToast('تکایە ناوی خانە بنووسە', 'error');
    return;
  }
  const payload = { label, field_type: fieldType, sort_order: sortOrder, is_required: isRequired, options };
  try {
    const res = fldId
      ? await apiCall(`/sections/fields/${fldId}`, 'PUT', payload)
      : await apiCall(`/sections/${secId}/fields`, 'POST', payload);
    if (!res.success) throw new Error(res.message || 'هەڵە');
    closeModal('sbFieldModal');
    showToast('✅ خانە پاشەکەوت کرا', 'success');
    await loadSectionBuilderPage();
  } catch (e) {
    showToast(e.message || 'هەڵە لە پاشەکەوتکردنی خانە', 'error');
  }
}

async function archiveSbField(fieldId) {
  if (!confirm('دڵنیایت دەتەوێت ئەم خانەیە بسڕیتەوە؟')) return;
  try {
    await apiCall(`/sections/fields/${fieldId}`, 'DELETE');
    showToast('✅ خانە ئەرشیف کرا', 'success');
    await loadSectionBuilderPage();
  } catch (e) {
    if (String(e.message || '').includes('داتای تێدایە')) {
      if (!confirm(e.message)) return;
      await apiCall(`/sections/fields/${fieldId}?confirm_archive=1`, 'DELETE');
      showToast('✅ خانە ئەرشیف کرا', 'success');
      await loadSectionBuilderPage();
      return;
    }
    showToast(e.message || 'هەڵە لە ئەرشیفکردنی خانە', 'error');
  }
}

async function restoreSbField(fieldId) {
  try {
    await apiCall(`/sections/fields/${fieldId}/restore`, 'POST', {});
    showToast('✅ خانە گەڕێندرایەوە', 'success');
    await loadSectionBuilderPage();
  } catch (e) {
    showToast(e.message || 'هەڵە لە گەڕاندنەوە', 'error');
  }
}

function renderSectionBuilderPermissionsTab() {
  const tbody = document.getElementById('sbPermissionsTableBody');
  if (!tbody) return;
  const users = _sbAdminState.users || [];
  const sections = (_sbAdminState.sections || []).filter(s => !s.is_archived);
  const perms = _sbAdminState.permissions || [];
  const permMap = new Map(perms.map(p => [`${p.user_id}:${p.section_id}`, p]));

  if (!sections.length) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#94a3b8">سەرەتا بەشێک تۆمار بکە</td></tr>';
    return;
  }

  const rows = [];
  users.forEach(u => {
    sections.forEach(s => {
      const p = permMap.get(`${u.id}:${s.id}`);
      const isAdmin = String(u.role || '').toLowerCase() === 'admin';
      const canView = isAdmin ? true : (p ? Boolean(p.can_view) : true);
      const canEdit = isAdmin ? true : (p ? Boolean(p.can_edit) : false);
      rows.push(`
        <tr>
          <td><strong>${escapeHtml(u.full_name || u.username)}</strong> <span class="pos-badge">${escapeHtml(u.role)}</span></td>
          <td>${escapeHtml(s.name)}</td>
          <td><input type="checkbox" ${canView ? 'checked' : ''} ${isAdmin ? 'disabled' : ''} onchange="saveSbPermission(${u.id}, ${s.id}, this.checked, document.getElementById('sbPermEdit_${u.id}_${s.id}').checked)"></td>
          <td><input type="checkbox" id="sbPermEdit_${u.id}_${s.id}" ${canEdit ? 'checked' : ''} ${isAdmin ? 'disabled' : ''} onchange="saveSbPermission(${u.id}, ${s.id}, true, this.checked)"></td>
        </tr>
      `);
    });
  });
  tbody.innerHTML = rows.join('');
}

async function saveSbPermission(userId, sectionId, canView, canEdit) {
  try {
    await apiCall(`/sections/${sectionId}/permissions`, 'PUT', { user_id: userId, can_view: canView, can_edit: canEdit });
    showToast('✅ دەسەڵات پاشەکەوت کرا', 'success');
    await loadSectionBuilderPage();
  } catch (e) {
    showToast(e.message || 'هەڵە لە پاشەکەوتکردنی دەسەڵات', 'error');
  }
}

// =============================================================
// Runtime Custom Section Page (#page-custom-section)
// =============================================================
async function openCustomSectionPage(sectionKey) {
  window._activeCustomSectionKey = sectionKey;
  const sec = _sbActiveSections.find(s => s.section_key === sectionKey);
  openPosTab(`custom-section:${sectionKey}`, sec?.name || sectionKey, 'custom-section');
}

async function loadCustomSectionPage(sectionKey = window._activeCustomSectionKey) {
  if (!sectionKey) return;
  try {
    const [recRes, prodRes, supRes] = await Promise.all([
      apiCall(`/sections/${encodeURIComponent(sectionKey)}/records`),
      apiCall('/products?limit=1000').catch(() => null),
      apiCall('/pos/suppliers').catch(() => null)
    ]);
    const secMeta = _sbActiveSections.find(s => s.section_key === sectionKey);
    const canEdit = isCurrentUserAdmin() || Boolean(secMeta?.can_edit);

    _sbCurrentCustom = {
      section: recRes.data.section,
      fields: (recRes.data.fields || []).map(f => {
        let options = [];
        if (f.options_json) { try { options = JSON.parse(f.options_json); } catch (e) {} }
        return { ...f, options };
      }),
      records: recRes.data.records || [],
      canEdit,
      products: (prodRes && prodRes.success && Array.isArray(prodRes.data)) ? prodRes.data : getPOSStorage('products', []),
      customers: getStoredDebtors(),
      companies: (supRes && supRes.success && Array.isArray(supRes.data)) ? supRes.data : getPOSStorage('companies', [])
    };

    document.getElementById('customSectionPageTitle').textContent = _sbCurrentCustom.section.name;
    const addBtn = document.getElementById('customSectionAddBtn');
    if (addBtn) addBtn.style.display = canEdit ? '' : 'none';
    document.getElementById('customSectionSearch').value = '';
    renderCustomSectionTable();
  } catch (e) {
    showToast(e.message || 'هەڵە لە بارکردنی بەش', 'error');
  }
}

function formatCustomFieldDisplay(field, val) {
  if (val === undefined || val === null || val === '') return '—';
  if (field.field_type === 'checkbox') return val ? '✅ بەڵێ' : '❌ نەخێر';
  if (field.field_type === 'money_iqd') return `${Number(val).toLocaleString()} د.ع`;
  if (field.field_type === 'money_usd') return `$${Number(val).toFixed(2)}`;
  if (field.field_type === 'photo') return `<img src="${escapeHtml(val)}" style="width:36px;height:36px;object-fit:cover;border-radius:6px">`;
  if (field.field_type === 'link_product') {
    const p = _sbCurrentCustom.products.find(x => String(x.id) === String(val));
    return p ? escapeHtml(p.name) : escapeHtml(val);
  }
  if (field.field_type === 'link_customer') {
    const c = _sbCurrentCustom.customers.find(x => String(x.id) === String(val));
    return c ? escapeHtml(c.name) : escapeHtml(val);
  }
  if (field.field_type === 'link_company') {
    const s = _sbCurrentCustom.companies.find(x => String(x.id) === String(val));
    return s ? escapeHtml(s.name) : escapeHtml(val);
  }
  return escapeHtml(val);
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
  const canEdit = _sbCurrentCustom.canEdit;

  thead.innerHTML = `<tr><th>#</th>${fields.map(f => `<th>${escapeHtml(f.label)}</th>`).join('')}${canEdit ? '<th>کردار</th>' : ''}</tr>`;

  const rows = getFilteredCustomRecords();
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="${fields.length + (canEdit ? 2 : 1)}" style="text-align:center;padding:20px;color:#94a3b8">هیچ تۆمارێک نییە</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((r, idx) => `
    <tr>
      <td>${idx + 1}</td>
      ${fields.map(f => `<td>${formatCustomFieldDisplay(f, r.data?.[f.field_key])}</td>`).join('')}
      ${canEdit ? `<td style="display:flex;gap:6px">
        <button type="button" class="btn btn-outline btn-sm" onclick="openCustomRecordModal(${r.id})">✏️</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteCustomRecord(${r.id})">🗑️</button>
      </td>` : ''}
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
    const reqMark = f.is_required ? '<span style="color:#f87171">*</span>' : '';
    let inputHtml = '';
    if (f.field_type === 'number' || f.field_type === 'money_iqd' || f.field_type === 'money_usd') {
      inputHtml = `<input type="number" step="any" min="0" class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" value="${escapeHtml(val)}" style="width:100%">`;
    } else if (f.field_type === 'date') {
      inputHtml = `<input type="date" class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" value="${escapeHtml(val)}" style="width:100%">`;
    } else if (f.field_type === 'checkbox') {
      inputHtml = `<label style="display:flex;align-items:center;gap:8px"><input type="checkbox" class="custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" ${val ? 'checked' : ''}> <span>بەڵێ</span></label>`;
    } else if (f.field_type === 'dropdown') {
      inputHtml = `<select class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" style="width:100%"><option value="">-- هەڵبژێرە --</option>${(f.options || []).map(o => `<option value="${escapeHtml(o)}" ${String(val) === String(o) ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select>`;
    } else if (f.field_type === 'link_product') {
      inputHtml = `<select class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" style="width:100%"><option value="">-- کاڵا هەڵبژێرە --</option>${_sbCurrentCustom.products.map(p => `<option value="${p.id}" ${String(val) === String(p.id) ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select>`;
    } else if (f.field_type === 'link_customer') {
      inputHtml = `<select class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" style="width:100%"><option value="">-- کڕیار هەڵبژێرە --</option>${_sbCurrentCustom.customers.map(c => `<option value="${c.id}" ${String(val) === String(c.id) ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</select>`;
    } else if (f.field_type === 'link_company') {
      inputHtml = `<select class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" style="width:100%"><option value="">-- کۆمپانیا هەڵبژێرە --</option>${_sbCurrentCustom.companies.map(s => `<option value="${s.id}" ${String(val) === String(s.id) ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}</select>`;
    } else if (f.field_type === 'photo') {
      inputHtml = `<input type="file" accept="image/*" class="pos-filter-input" onchange="handleCustomPhotoUpload(this, '${escapeHtml(f.field_key)}')" style="width:100%"><input type="hidden" class="custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" value="${escapeHtml(val)}">`;
    } else {
      inputHtml = `<input type="text" class="pos-filter-input custom-rec-input" data-fkey="${escapeHtml(f.field_key)}" value="${escapeHtml(val)}" style="width:100%">`;
    }
    return `<div class="form-group" style="margin-bottom:12px"><label>${escapeHtml(f.label)} ${reqMark}</label>${inputHtml}</div>`;
  }).join('');

  openModal('customRecordModal');
}

function handleCustomPhotoUpload(fileInput, fieldKey) {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const hidden = document.querySelector(`#customRecordFieldsContainer input[type="hidden"][data-fkey="${fieldKey}"]`);
    if (hidden) hidden.value = reader.result || '';
  };
  reader.readAsDataURL(file);
}

async function saveCustomRecord() {
  const secKey = _sbCurrentCustom.section?.section_key;
  if (!secKey) return;
  const recordId = document.getElementById('customRecordId').value;
  const data = {};
  document.querySelectorAll('#customRecordFieldsContainer .custom-rec-input').forEach(el => {
    const key = el.dataset.fkey;
    if (!key) return;
    data[key] = el.type === 'checkbox' ? el.checked : el.value;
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
    fields.forEach(f => {
      obj[f.label] = f.field_type === 'photo' ? '[Photo]' : (r.data?.[f.field_key] ?? '');
    });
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
        <tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td>${fields.map(f => `<td>${formatCustomFieldDisplay(f, r.data?.[f.field_key])}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}
