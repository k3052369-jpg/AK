// =============================================
// Auto Part - System Recovery & Snapshots
// =============================================

const RECOVERY_STORAGE_KEY = 'autopart_recovery_snapshots';
const RECOVERY_MAX_LOCAL = 10;

function getRecoveryApiBase() {
  return typeof API_BASE !== 'undefined' ? API_BASE : '/api';
}

function readRecoveryLocalKey(key, fallback) {
  try {
    const raw = localStorage.getItem('autopart_' + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function writeRecoveryLocalKey(key, value) {
  try {
    localStorage.setItem('autopart_' + key, JSON.stringify(value));
  } catch (e) {
    console.warn('Recovery localStorage write failed for', key, e);
  }
}

function buildLocalRecoveryPayload(label = 'Manual Snapshot') {
  return {
    system: 'Auto Part POS V6.0.1',
    label,
    exportedAt: new Date().toISOString(),
    data: {
      products: readRecoveryLocalKey('products', typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS : []),
      categories: readRecoveryLocalKey('categories', typeof INITIAL_CATEGORIES !== 'undefined' ? INITIAL_CATEGORIES : []),
      companies: readRecoveryLocalKey('companies', typeof INITIAL_COMPANIES !== 'undefined' ? INITIAL_COMPANIES : []),
      sales: readRecoveryLocalKey('sales', []),
      pos_expenses: readRecoveryLocalKey('pos_expenses', []),
      debtors_records: readRecoveryLocalKey('debtors_records', []),
      safe_transfers: readRecoveryLocalKey('safe_transfers', []),
      installment_contracts: readRecoveryLocalKey('installment_contracts', []),
      pos_invoice_seq: localStorage.getItem('autopart_pos_invoice_seq') || '20',
      rate: localStorage.getItem('autopart_rate') || '1500'
    }
  };
}

function getLocalRecoverySnapshots() {
  try {
    const raw = localStorage.getItem(RECOVERY_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function saveLocalRecoverySnapshot(label = 'Manual Snapshot', payloadOverride = null) {
  const payload = payloadOverride || buildLocalRecoveryPayload(label);
  const data = payload.data || {};
  const snapshot = {
    id: 'local_' + Date.now(),
    source: 'local',
    label,
    exportedAt: payload.exportedAt || new Date().toISOString(),
    counts: {
      products: Array.isArray(data.products) ? data.products.length : 0,
      sales: Array.isArray(data.sales) ? data.sales.length : 0,
      categories: Array.isArray(data.categories) ? data.categories.length : 0,
      suppliers: Array.isArray(data.companies || data.suppliers) ? (data.companies || data.suppliers).length : 0
    },
    payload
  };

  let list = getLocalRecoverySnapshots();
  list.unshift(snapshot);
  // Keep latest snapshots; trim oldest if localStorage quota is tight
  list = list.slice(0, RECOVERY_MAX_LOCAL);
  while (list.length > 1) {
    try {
      localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(list));
      return snapshot;
    } catch (e) {
      list.pop();
    }
  }
  try {
    localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    // Ignore if storage is completely full
  }
  return snapshot;
}

function ensureDailyAutoRecoverySnapshot() {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const lastAuto = localStorage.getItem('autopart_last_auto_recovery');
    if (lastAuto === today) return;
    saveLocalRecoverySnapshot(`خاڵی خۆکارانە (${today})`);
    localStorage.setItem('autopart_last_auto_recovery', today);
  } catch (e) {
    // Ignore startup snapshot errors
  }
}

async function createManualRecoveryPoint() {
  const labelInput = document.getElementById('recoveryPointLabel');
  const customLabel = labelInput ? labelInput.value.trim() : '';
  const label = customLabel || `خاڵی گەڕاندنەوە (${new Date().toLocaleTimeString('ku-IQ')})`;

  saveLocalRecoverySnapshot(label);

  let savedOnServer = false;
  try {
    const res = await fetch(`${getRecoveryApiBase()}/backup/snapshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label })
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success) savedOnServer = true;
  } catch (e) {
    // Offline/localStorage mode
  }

  if (labelInput) labelInput.value = '';
  showToast(
    savedOnServer
      ? '✅ خاڵی گەڕاندنەوە لەسەر سێرڤەر و ئامێرەکە دروستکرا'
      : '✅ خاڵی گەڕاندنەوە بە سەرکەوتوویی دروستکرا',
    'success'
  );
  await renderRecoveryPoints();
}

function applyRecoveryToLocalStorage(payload) {
  const data = payload.data || {};
  if (Array.isArray(data.products)) writeRecoveryLocalKey('products', data.products);
  if (Array.isArray(data.categories)) writeRecoveryLocalKey('categories', data.categories);
  if (Array.isArray(data.companies)) writeRecoveryLocalKey('companies', data.companies);
  else if (Array.isArray(data.suppliers)) writeRecoveryLocalKey('companies', data.suppliers);

  if (Array.isArray(data.sales)) writeRecoveryLocalKey('sales', data.sales);
  if (Array.isArray(data.pos_expenses || data.expenses)) {
    writeRecoveryLocalKey('pos_expenses', data.pos_expenses || data.expenses);
  }
  if (Array.isArray(data.debtors_records || data.debtors)) {
    writeRecoveryLocalKey('debtors_records', data.debtors_records || data.debtors);
  }
  if (Array.isArray(data.safe_transfers)) writeRecoveryLocalKey('safe_transfers', data.safe_transfers);
  if (Array.isArray(data.installment_contracts || data.installments)) {
    writeRecoveryLocalKey('installment_contracts', data.installment_contracts || data.installments);
  }
  if (data.pos_invoice_seq) {
    localStorage.setItem('autopart_pos_invoice_seq', String(data.pos_invoice_seq));
  }
  if (data.rate) {
    localStorage.setItem('autopart_rate', String(data.rate));
  }
}

async function restoreSystemFromPayload(payload, sourceLabel = 'Backup') {
  if (!payload || !payload.data || typeof payload.data !== 'object') {
    showToast('⚠️ فایلی باکئەپ شێوازی دروست نییە', 'error');
    return;
  }

  const d = payload.data;
  const prodCount = Array.isArray(d.products) ? d.products.length : 0;
  const salesCount = Array.isArray(d.sales) ? d.sales.length : 0;
  const catCount = Array.isArray(d.categories) ? d.categories.length : 0;

  const confirmed = confirm(
    `ئایا دڵنیایت لە گەڕاندنەوەی سیستەم لە (${sourceLabel})؟\n\n` +
    `• بەرهەمەکان: ${prodCount}\n` +
    `• فرۆشتنەکان: ${salesCount}\n` +
    `• جۆرەکان: ${catCount}\n\n` +
    `پێش گەڕاندنەوە، خاڵێکی سەلامەتی (Pre-Restore Snapshot) بە شێوەی خۆکار دروست دەکرێت.`
  );
  if (!confirmed) return;

  // Always save a pre-restore safety point locally
  saveLocalRecoverySnapshot('خاڵی سەلامەتی پێش گەڕاندنەوە');

  // Restore localStorage keys
  applyRecoveryToLocalStorage(payload);

  // Also restore MySQL database if backend is running
  let serverResult = null;
  try {
    const res = await fetch(`${getRecoveryApiBase()}/backup/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ backup: payload })
    });
    serverResult = await res.json().catch(() => null);
  } catch (e) {
    // Offline fallback already applied above
  }

  // Refresh all UI sections immediately
  try {
    if (typeof loadDashboard === 'function') await loadDashboard();
    if (typeof loadProducts === 'function') await loadProducts(1);
    if (typeof loadCategories === 'function') await loadCategories();
    if (typeof loadSuppliers === 'function') await loadSuppliers();
    if (typeof loadSales === 'function') await loadSales(1);
    if (typeof loadSalesSummary === 'function') await loadSalesSummary();
    if (typeof loadCategoriesDropdown === 'function') await loadCategoriesDropdown();
    await renderRecoveryPoints();
  } catch (e) {
    // Ignore UI refresh errors for inactive tabs
  }

  if (serverResult && Array.isArray(serverResult.warnings) && serverResult.warnings.length > 0) {
    showToast(`⚠️ گەڕاندنەوە تەواوبوو بەڵام هەندێک ئاگاداری هەبوو`, 'warning');
  } else {
    showToast('✅ سیستەم بە سەرکەوتوویی گەڕێندرایەوە!', 'success');
  }
}

async function restoreFromRecoveryPoint(source, id) {
  if (source === 'server') {
    const confirmed = confirm('ئایا دڵنیایت لە گەڕاندنەوەی سیستەم لەم خاڵەی سێرڤەرەوە؟');
    if (!confirmed) return;
    saveLocalRecoverySnapshot('خاڵی سەلامەتی پێش گەڕاندنەوە');
    try {
      const res = await fetch(`${getRecoveryApiBase()}/backup/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshotId: id })
      });
      const json = await res.json();
      if (res.ok && json.success) {
        // Also pull latest snapshot JSON to sync localStorage
        try {
          const dlRes = await fetch(`${getRecoveryApiBase()}/backup/snapshots/${encodeURIComponent(id)}`);
          const snapJson = await dlRes.json();
          if (snapJson && snapJson.data) applyRecoveryToLocalStorage(snapJson);
        } catch (e) {
          // Ignore sync error
        }
        if (typeof loadDashboard === 'function') await loadDashboard();
        if (typeof loadProducts === 'function') await loadProducts(1);
        if (typeof loadSales === 'function') await loadSales(1);
        await renderRecoveryPoints();
        showToast('✅ سیستەم لە سێرڤەرەوە گەڕێندرایەوە!', 'success');
        return;
      }
      showToast(json.message || 'هەڵە لە گەڕاندنەوە', 'error');
    } catch (e) {
      showToast('نەتوانرا پەیوەندی بە سێرڤەرەوە بکرێت', 'error');
    }
    return;
  }

  const localList = getLocalRecoverySnapshots();
  const found = localList.find(s => s.id === id);
  if (!found || !found.payload) {
    showToast('خاڵی گەڕاندنەوە نەدۆزرایەوە', 'error');
    return;
  }
  await restoreSystemFromPayload(found.payload, found.label || 'Local Snapshot');
}

function downloadRecoveryPoint(source, id) {
  if (source === 'server') {
    window.location.href = `${getRecoveryApiBase()}/backup/snapshots/${encodeURIComponent(id)}`;
    return;
  }
  const found = getLocalRecoverySnapshots().find(s => s.id === id);
  if (!found || !found.payload) return;
  const blob = new Blob([JSON.stringify(found.payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `autopart_recovery_${id}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function deleteRecoveryPoint(source, id) {
  if (!confirm('ئایا دڵنیایت لە سڕینەوەی ئەم خاڵەی گەڕاندنەوە؟')) return;
  if (source === 'server') {
    try {
      await fetch(`${getRecoveryApiBase()}/backup/snapshots/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (e) {
      // Ignore
    }
  } else {
    const filtered = getLocalRecoverySnapshots().filter(s => s.id !== id);
    localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(filtered));
  }
  showToast('خاڵی گەڕاندنەوە سڕایەوە', 'info');
  await renderRecoveryPoints();
}

async function renderRecoveryPoints() {
  const tbody = document.getElementById('recoveryPointsTableBody');
  if (!tbody) return;

  const localPoints = getLocalRecoverySnapshots().map(s => ({ ...s, source: 'local' }));
  let serverPoints = [];
  try {
    const res = await fetch(`${getRecoveryApiBase()}/backup/snapshots`);
    const json = await res.json();
    if (res.ok && json.success && Array.isArray(json.data)) {
      serverPoints = json.data.map(s => ({ ...s, source: 'server' }));
    }
  } catch (e) {
    // Offline mode
  }

  const combined = [...serverPoints, ...localPoints]
    .sort((a, b) => new Date(b.exportedAt || 0) - new Date(a.exportedAt || 0));

  if (!combined.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:24px;color:#64748b;">هیچ خاڵێکی گەڕاندنەوە نییە — کلیک لە "دروستکردنی خاڵی گەڕاندنەوە" بکە</td></tr>';
    return;
  }

  tbody.innerHTML = combined.map(pt => {
    const dateStr = pt.exportedAt ? new Date(pt.exportedAt).toLocaleString('ku-IQ') : '-';
    const c = pt.counts || {};
    const summary = `بەرهەم: ${c.products ?? 0} | فرۆشتن: ${c.sales ?? 0} | جۆر: ${c.categories ?? 0}`;
    const badge = pt.source === 'server'
      ? '<span class="badge badge-success">🗄️ سێرڤەر</span>'
      : '<span class="badge badge-info">💾 ئامێر</span>';
    const safeId = String(pt.id).replace(/'/g, "\\'");

    return `
      <tr>
        <td><strong>${escapeHtml(pt.label || 'Recovery Point')}</strong></td>
        <td>${badge}</td>
        <td style="direction:ltr;text-align:right">${escapeHtml(dateStr)}</td>
        <td>${escapeHtml(summary)}</td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn-primary btn-sm" onclick="restoreFromRecoveryPoint('${pt.source}', '${safeId}')">♻️ گەڕاندنەوە</button>
            <button class="btn btn-outline btn-sm" onclick="downloadRecoveryPoint('${pt.source}', '${safeId}')">📥</button>
            <button class="btn btn-danger btn-sm" onclick="deleteRecoveryPoint('${pt.source}', '${safeId}')">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function emergencyFactoryReset() {
  if (!confirm('⚠️ ئاگاداری: ئەم کردارە داتاکانی ئێستا دەگەڕێنێتەوە سەر دۆخی سەرەتایی سیستەم.\nپێش ئەوە خاڵێکی گەڕاندنەوە دروست دەکرێت بۆ ئەوەی بتوانیت بیگەڕێنیتەوە.\n\nدڵنیایت؟')) {
    return;
  }
  saveLocalRecoverySnapshot('پێش ڕیسێتی سەرەتایی (Factory Reset)');

  const keysToReset = [
    'autopart_products',
    'autopart_categories',
    'autopart_companies',
    'autopart_sales',
    'autopart_pos_expenses',
    'autopart_debtors_records',
    'autopart_safe_transfers',
    'autopart_installment_contracts',
    'autopart_pos_held_invoices'
  ];
  keysToReset.forEach(k => localStorage.removeItem(k));
  showToast('🔄 سیستەم ڕیسێت کرا — پەڕەکە نوێ دەکرێتەوە', 'success');
  setTimeout(() => window.location.reload(), 900);
}

// Upgrade global triggerPosBackup & handleRestoreBackup
async function triggerPosBackup() {
  showToast('💾 ئامادەکردنی باکئەپی تەواوی سیستەم...', 'info');
  let payload = null;
  try {
    const res = await fetch(`${getRecoveryApiBase()}/backup/export`);
    if (res.ok) {
      payload = await res.json();
    }
  } catch (e) {
    // Fallback to local payload
  }
  if (!payload || !payload.data) {
    payload = buildLocalRecoveryPayload('Full Backup');
  }

  saveLocalRecoverySnapshot('باکئەپی دەستی', payload);

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `autopart_backup_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast('✅ باکئەپی سیستەم دابەزی و خاڵی گەڕاندنەوەش تۆمارکرا', 'success');
  await renderRecoveryPoints();
}

function handleRestoreBackup(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;

  const isExcel = /\.(xlsx|xls|csv)$/i.test(file.name);
  if (isExcel) {
    if (typeof parseExcelBackupWorkbook !== 'function') {
      showToast('کتێبخانەی Excel بارنەبووە', 'error');
      event.target.value = '';
      return;
    }
    parseExcelBackupWorkbook(file)
      .then(payload => restoreSystemFromPayload(payload, file.name))
      .catch(err => showToast('هەڵە لە خوێندنەوەی فایلی Excel: ' + err.message, 'error'))
      .finally(() => { event.target.value = ''; });
    return;
  }

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      await restoreSystemFromPayload(parsed, file.name);
    } catch (err) {
      showToast('هەڵە لە خوێندنەوەی باکئەپ: ' + err.message, 'error');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsText(file);
}

document.addEventListener('DOMContentLoaded', () => {
  ensureDailyAutoRecoverySnapshot();
  renderRecoveryPoints();
});
