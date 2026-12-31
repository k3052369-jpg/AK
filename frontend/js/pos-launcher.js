/**
 * SAFE POS V6.0.1 - Kurdish 30-Module Controller & Multi-Tab Workspace
 * Written in 100% Vanilla JavaScript, HTML & CSS
 */

// Global State
let safePosActiveTab = 'main';
let safePosOpenTabs = [{ id: 'main', title: 'سەرەکی', pageId: 'dashboard' }];

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initSafePosLauncher();
  initSafePosExpenses();
  initSalesAuditCanvasInteractions();
  updateSalesAuditDetailToggle();
  window.addEventListener('resize', () => {
    if (typeof renderSalesAuditChart === 'function') {
      renderSalesAuditChart(salesAuditChartItems);
    }
  });
});

function initSafePosLauncher() {
  const dInput = document.getElementById('safeExpenseDate');
  if (dInput && !dInput.value) {
    dInput.value = getBaghdadTodayYMD();
  }
  initSalesAuditDates();
  initPosCardMorphListener();
  if (typeof applySectionBuilderToDashboard === 'function') applySectionBuilderToDashboard();
}

function initSalesAuditDates() {
  const fromInput = document.getElementById('salesAuditDateFrom');
  const toInput = document.getElementById('salesAuditDateTo');
  if (!fromInput || !toInput) return;

  if (typeof fromInput.dataset.initialized === 'undefined') {
    fromInput.dataset.initialized = '1';
    const todayYmd = getBaghdadTodayYMD();
    fromInput.value = `${todayYmd.slice(0, 7)}-01`;
    toInput.value = todayYmd;
    highlightSalesAuditQuickBtn('month');
  }
}

function highlightSalesAuditQuickBtn(range) {
  document.querySelectorAll('.sales-audit-quick-btn').forEach(btn => {
    const active = Boolean(range && btn.dataset.range === range);
    btn.classList.toggle('btn-primary', active);
    btn.classList.toggle('btn-outline', !active);
  });
}

function computeSalesAuditRangeYMD(range, todayYmd = getBaghdadTodayYMD()) {
  let from = todayYmd;
  let to = todayYmd;

  if (range === 'today') {
    // Today in Asia/Baghdad
  } else if (range === 'week') {
    const dayOfWeek = new Date(`${todayYmd}T12:00:00Z`).getUTCDay();
    const daysSinceSaturday = (dayOfWeek + 1) % 7;
    from = addDaysToYMD(todayYmd, -daysSinceSaturday);
    to = addDaysToYMD(from, 6);
  } else if (range === 'last-week') {
    const dayOfWeek = new Date(`${todayYmd}T12:00:00Z`).getUTCDay();
    const daysSinceSaturday = (dayOfWeek + 1) % 7;
    from = addDaysToYMD(todayYmd, -daysSinceSaturday - 7);
    to = addDaysToYMD(from, 6);
  } else if (range === 'month') {
    from = `${todayYmd.slice(0, 7)}-01`;
    to = todayYmd;
  } else if (range === 'year') {
    from = `${todayYmd.slice(0, 4)}-01-01`;
    to = todayYmd;
  }

  return { from, to };
}

function setSalesAuditRange(range) {
  const fromInput = document.getElementById('salesAuditDateFrom');
  const toInput = document.getElementById('salesAuditDateTo');
  if (!fromInput || !toInput) return;

  const { from, to } = computeSalesAuditRangeYMD(range, getBaghdadTodayYMD());
  fromInput.value = from;
  toInput.value = to;
  highlightSalesAuditQuickBtn(range);
  loadSalesAudit();
}

function onSalesAuditDateChange() {
  highlightSalesAuditQuickBtn('');
  loadSalesAudit();
}

function clearSalesAuditRange() {
  const fromInput = document.getElementById('salesAuditDateFrom');
  const toInput = document.getElementById('salesAuditDateTo');
  if (!fromInput || !toInput) return;
  fromInput.value = '';
  toInput.value = '';
  const searchInput = document.getElementById('salesAuditSearch');
  const catSelect = document.getElementById('salesAuditCategoryFilter');
  if (searchInput) searchInput.value = '';
  if (catSelect) catSelect.value = '';
  highlightSalesAuditQuickBtn('');
  loadSalesAudit();
}

let salesAuditChartType = 'bar';
let salesAuditChartItems = [];
let salesAuditDetailsEnabled = true;
let salesAuditLastDetailItem = null;
let salesAuditSelectedIndex = -1;
let salesAuditSuppressedHoverIndex = -1;

function setSalesAuditChart(type) {
  if (!['bar', 'pie', 'donut', 'line'].includes(type)) return;
  salesAuditChartType = type;
  salesAuditSelectedIndex = -1;
  salesAuditHoveredIndex = -1;
  salesAuditSuppressedHoverIndex = -1;
  document.querySelector('.sales-audit-chart-stage')?.classList.remove('is-focused');
  document.querySelectorAll('[data-sales-chart]').forEach(button => {
    const active = button.dataset.salesChart === type;
    button.classList.toggle('btn-primary', active);
    button.classList.toggle('btn-outline', !active);
  });
  renderSalesAuditChart(salesAuditChartItems);
}

function escapeSalesAuditText(value) {
  const span = document.createElement('span');
  span.textContent = value == null ? '' : String(value);
  return span.innerHTML;
}

function updateSalesAuditDetailToggle() {
  const button = document.getElementById('salesAuditDetailToggle');
  if (!button) return;
  button.textContent = salesAuditDetailsEnabled ? '👁️ شاردنەوەی وردەکاری' : '👁️ نیشاندانی وردەکاری';
  button.classList.toggle('btn-primary', salesAuditDetailsEnabled);
  button.classList.toggle('btn-outline', !salesAuditDetailsEnabled);
}

function toggleSalesAuditDetails() {
  salesAuditDetailsEnabled = !salesAuditDetailsEnabled;
  if (!salesAuditDetailsEnabled) {
    hideSalesAuditDetails();
  } else if (salesAuditLastDetailItem) {
    showSalesAuditDetails(salesAuditLastDetailItem);
  } else if (salesAuditChartItems.length) {
    showSalesAuditDetails(salesAuditChartItems[0]);
  }
  updateSalesAuditDetailToggle();
}

function getSalesAuditPercentage(item) {
  const totalSold = salesAuditChartItems.reduce((sum, chartItem) => {
    return sum + (Number(chartItem.sold) || 0);
  }, 0);
  if (!totalSold || !item) return '0.0';
  return (((Number(item.sold) || 0) / totalSold) * 100).toFixed(1);
}

let salesAuditAnimProgress = [];
let salesAuditAnimRaf = null;
let salesAuditHoveredIndex = -1;

function printSalesAuditReport() {
  if (!salesAuditChartItems || salesAuditChartItems.length === 0) {
    showToast('هیچ داتایەکی جەردی فرۆشتن نییە بۆ چاپ', 'error');
    return;
  }
  const dateFrom = document.getElementById('salesAuditDateFrom')?.value || '';
  const dateTo = document.getElementById('salesAuditDateTo')?.value || '';
  const totalQty = salesAuditChartItems.reduce((s, it) => s + Number(it.sold || 0), 0);
  const totalRevenue = salesAuditChartItems.reduce((s, it) => s + Number(it.revenue || 0), 0);
  const paidText = document.getElementById('salesAuditTotalPaid')?.textContent || '0';
  const totalPaid = Number(String(paidText).replace(/[^\d.-]/g, '')) || totalRevenue;

  if (typeof renderSalesAuditPrintA4 === 'function') {
    renderSalesAuditPrintA4({
      items: salesAuditChartItems,
      dateFrom,
      dateTo,
      totalQty,
      totalRevenue,
      totalPaid
    });
  } else {
    window.print();
  }
}

function startSalesAuditAnimationLoop() {
  if (salesAuditAnimRaf) return;
  const step = () => {
    let needsMore = false;
    const len = salesAuditChartItems.length;
    if (salesAuditAnimProgress.length !== len) {
      salesAuditAnimProgress = Array.from({ length: len }, (_, i) =>
        (i === salesAuditSelectedIndex || i === salesAuditHoveredIndex ? 1 : 0)
      );
    }
    for (let i = 0; i < len; i++) {
      const target = i === salesAuditSelectedIndex || i === salesAuditHoveredIndex ? 1 : 0;
      const current = salesAuditAnimProgress[i] || 0;
      const diff = target - current;
      if (Math.abs(diff) > 0.005) {
        salesAuditAnimProgress[i] = current + diff * 0.18;
        needsMore = true;
      } else {
        salesAuditAnimProgress[i] = target;
      }
    }
    renderSalesAuditChart(salesAuditChartItems, true);
    if (needsMore) {
      salesAuditAnimRaf = requestAnimationFrame(step);
    } else {
      salesAuditAnimRaf = null;
    }
  };
  salesAuditAnimRaf = requestAnimationFrame(step);
}

function hideSalesAuditDetails() {
  const detail = document.getElementById('salesAuditChartDetail');
  const tooltip = document.getElementById('salesAuditChartTooltip');
  if (detail) detail.hidden = true;
  salesAuditSuppressedHoverIndex = salesAuditHoveredIndex >= 0
    ? salesAuditHoveredIndex
    : salesAuditSelectedIndex;
  salesAuditSelectedIndex = -1;
  salesAuditHoveredIndex = -1;
  document.querySelector('.sales-audit-chart-stage')?.classList.remove('is-focused');
  startSalesAuditAnimationLoop();
  if (tooltip) {
    tooltip.classList.remove('visible');
    tooltip.setAttribute('aria-hidden', 'true');
  }
}

function showSalesAuditDetails(item) {
  if (!item || !salesAuditDetailsEnabled) return;
  salesAuditLastDetailItem = item;
  const itemColor = getSalesAuditItemColor(item);
  const nextIdx = salesAuditChartItems.findIndex(chartItem =>
    chartItem === item ||
    (chartItem.name === item.name && chartItem.code === item.code)
  );
  if (nextIdx !== salesAuditSelectedIndex) {
    salesAuditSelectedIndex = nextIdx;
    startSalesAuditAnimationLoop();
  }
  document.querySelector('.sales-audit-chart-stage')?.classList.add('is-focused');
  const detail = document.getElementById('salesAuditChartDetail');
  const content = document.getElementById('salesAuditDetailContent');
  if (!detail || !content) return;

  content.innerHTML = `
    <strong style="display:block;font-size:15px;color:${itemColor};border-right:4px solid ${itemColor};padding-right:8px">${escapeSalesAuditText(item.name)}</strong>
    <div>کۆدی پارچە: <b>${escapeSalesAuditText(item.code || '—')}</b></div>
    <div>ژمارەی فرۆشراو: <b>${Number(item.sold || 0).toLocaleString()} دانە</b></div>
    <div>کۆی نرخ: <b>${Number(item.revenue || 0).toLocaleString()} د.ع</b></div>
    <div>ڕێژەی سەدی فرۆشتن: <b>${getSalesAuditPercentage(item)}%</b></div>
  `;
  detail.hidden = false;
}

function showSalesAuditTooltip(item, event) {
  if (!item || !salesAuditDetailsEnabled) return;
  const itemColor = getSalesAuditItemColor(item);
  const tooltip = document.getElementById('salesAuditChartTooltip');
  const stage = document.querySelector('.sales-audit-chart-stage');
  if (!tooltip || !stage) return;

  tooltip.innerHTML = `
    <strong style="display:block;font-size:13px;color:${itemColor};border-right:3px solid ${itemColor};padding-right:7px">${escapeSalesAuditText(item.name)}</strong>
    <span>ژمارەی فرۆشتن: <b>${Number(item.sold || 0).toLocaleString()} دانە</b></span><br>
    <span>کۆی نرخ: <b>${Number(item.revenue || 0).toLocaleString()} د.ع</b></span><br>
    <span>ڕێژەی سەدی فرۆشتن: <b>${getSalesAuditPercentage(item)}%</b></span>
  `;
  tooltip.classList.add('visible');
  tooltip.setAttribute('aria-hidden', 'false');

  const stageRect = stage.getBoundingClientRect();
  let left = event.clientX - stageRect.left + 14;
  let top = event.clientY - stageRect.top + 14;
  const maxLeft = stageRect.width - tooltip.offsetWidth - 8;
  const maxTop = stageRect.height - tooltip.offsetHeight - 8;
  tooltip.style.left = `${Math.max(8, Math.min(left, maxLeft))}px`;
  tooltip.style.top = `${Math.max(8, Math.min(top, maxTop))}px`;
}

function hideSalesAuditTooltip() {
  const tooltip = document.getElementById('salesAuditChartTooltip');
  if (!tooltip) return;
  tooltip.classList.remove('visible');
  tooltip.setAttribute('aria-hidden', 'true');
}

function getSalesAuditItemAtCanvasPoint(clientX, clientY) {
  if (!salesAuditChartItems.length) return null;
  const canvas = document.getElementById('salesAuditChart');
  if (!canvas) return null;

  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const width = rect.width;
  const height = rect.height;
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  if (salesAuditChartType === 'pie' || salesAuditChartType === 'donut') {
    const values = salesAuditChartItems.map(item => item.sold);
    const legendWidth = width < 600 ? 180 : Math.min(300, width * 0.42);
    const chartSize = Math.max(150, Math.min(height - 30, width - legendWidth - 40));
    const centerX = chartSize / 2 + 10;
    const centerY = height / 2;
    const radius = chartSize / 2 - 10;
    const dx = x - centerX;
    const dy = y - centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (salesAuditChartType === 'donut' && distance < radius * 0.55) return null;
    if (distance > radius) return null;

    let angle = (Math.atan2(dy, dx) + Math.PI * 2.5) % (Math.PI * 2);
    const total = values.reduce((sum, value) => sum + value, 0) || 1;
    let start = 0;
    for (let i = 0; i < values.length; i++) {
      const slice = (values[i] / total) * Math.PI * 2;
      if (angle >= start && angle < start + slice) return salesAuditChartItems[i];
      start += slice;
    }
    return null;
  }

  if (salesAuditChartType === 'bar') {
    const padding = { top: 24, right: 24, bottom: 82, left: 58 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    const slotWidth = chartWidth / salesAuditChartItems.length;
    const maxValue = Math.max(...salesAuditChartItems.map(item => item.sold), 1);

    for (let i = 0; i < salesAuditChartItems.length; i++) {
      const centerX = padding.left + i * slotWidth + slotWidth / 2;
      const barHeight = (salesAuditChartItems[i].sold / maxValue) * chartHeight;
      const topY = padding.top + chartHeight - barHeight;
      const barWidth = Math.max(12, Math.min(48, slotWidth * 0.62));
      if (
        x >= centerX - barWidth &&
        x <= centerX + barWidth &&
        y >= topY &&
        y <= padding.top + chartHeight
      ) {
        return salesAuditChartItems[i];
      }
    }
    return null;
  }

  const padding = { top: 24, right: 24, bottom: 82, left: 58 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const slotWidth = chartWidth / salesAuditChartItems.length;
  const maxValue = Math.max(...salesAuditChartItems.map(item => item.sold), 1);

  for (let i = 0; i < salesAuditChartItems.length; i++) {
    const centerX = padding.left + i * slotWidth + slotWidth / 2;
    const barHeight = (salesAuditChartItems[i].sold / maxValue) * chartHeight;
    const topY = padding.top + chartHeight - barHeight;
    if (salesAuditChartType === 'line') {
      if (Math.abs(x - centerX) <= 10 && Math.abs(y - topY) <= 12) return salesAuditChartItems[i];
    } else if (
      x >= centerX - Math.min(24, slotWidth * 0.31) &&
      x <= centerX + Math.min(24, slotWidth * 0.31) &&
      y >= topY &&
      y <= padding.top + chartHeight
    ) {
      return salesAuditChartItems[i];
    }
  }
  return null;
}

function initSalesAuditCanvasInteractions() {
  const canvas = document.getElementById('salesAuditChart');
  if (!canvas || canvas.dataset.interactionsBound) return;
  canvas.dataset.interactionsBound = '1';

  canvas.addEventListener('pointermove', event => {
    if (!salesAuditDetailsEnabled) return;
    const item = getSalesAuditItemAtCanvasPoint(event.clientX, event.clientY);
    if (item) {
      showSalesAuditTooltip(item, event);
      canvas.style.cursor = 'pointer';
      const idx = salesAuditChartItems.indexOf(item);
      if (idx === salesAuditSuppressedHoverIndex) {
        if (salesAuditHoveredIndex !== -1) {
          salesAuditHoveredIndex = -1;
          startSalesAuditAnimationLoop();
        }
        return;
      }
      if (idx !== salesAuditHoveredIndex) {
        salesAuditHoveredIndex = idx;
        salesAuditSuppressedHoverIndex = -1;
        startSalesAuditAnimationLoop();
      }
    } else {
      hideSalesAuditTooltip();
      canvas.style.cursor = 'default';
      if (salesAuditHoveredIndex !== -1) {
        salesAuditHoveredIndex = -1;
        startSalesAuditAnimationLoop();
      }
    }
  });
  canvas.addEventListener('pointerleave', () => {
    hideSalesAuditTooltip();
    salesAuditHoveredIndex = -1;
    salesAuditSuppressedHoverIndex = -1;
    startSalesAuditAnimationLoop();
  });
  canvas.addEventListener('click', event => {
    if (!salesAuditDetailsEnabled) return;
    const item = getSalesAuditItemAtCanvasPoint(event.clientX, event.clientY);
    if (item) {
      salesAuditSuppressedHoverIndex = -1;
      showSalesAuditDetails(item);
    }
  });
}

function getSalesAuditChartPalette(count) {
  const palette = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5', '#0d9488', '#be185d'];
  return Array.from({ length: count }, (_, i) => palette[i % palette.length]);
}

function getSalesAuditItemColor(item) {
  if (!item) return '#2563eb';
  const index = salesAuditChartItems.findIndex(chartItem =>
    chartItem === item ||
    (chartItem.name === item.name && chartItem.code === item.code)
  );
  const colors = getSalesAuditChartPalette(salesAuditChartItems.length);
  return colors[index >= 0 ? index : 0];
}

function drawSalesAuditProductLabel(ctx, label, centerX, startY, maxWidth) {
  const words = String(label).trim().split(/\s+/);
  const lines = [];
  let line = '';

  words.forEach(word => {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = testLine;
    }
  });
  if (line) lines.push(line);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#cbd5e1' : '#334155';
  lines.slice(0, 2).forEach((text, index) => {
    ctx.fillText(text, centerX, startY + index * 13);
  });
}

function renderSalesAuditChart(items, fromAnim) {
  const canvas = document.getElementById('salesAuditChart');
  if (!canvas) return;

  salesAuditChartItems = Array.isArray(items) ? items : [];
  if (!fromAnim && salesAuditAnimProgress.length !== salesAuditChartItems.length) {
    salesAuditAnimProgress = Array.from({ length: salesAuditChartItems.length }, (_, i) => (i === salesAuditSelectedIndex ? 1 : 0));
  }
  const ctx = canvas.getContext('2d');
  const rect = canvas.getBoundingClientRect();
  const labels = salesAuditChartItems.map(item => item.name);
  const values = salesAuditChartItems.map(item => item.sold);
  let width = Math.max(320, Math.floor(rect.width || canvas.parentElement?.clientWidth || 800));
  let height = 360;

  if (salesAuditChartType === 'bar') {
    width = Math.max(width, values.length * 92);
    height = 360;
  } else if (salesAuditChartType === 'pie' || salesAuditChartType === 'donut') {
    height = Math.max(height, 48 + values.length * 26);
  }

  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  if (!salesAuditChartItems.length) {
    ctx.fillStyle = '#64748b';
    ctx.font = '14px Tahoma';
    ctx.textAlign = 'center';
    ctx.fillText('داتای فرۆشتن نییە', width / 2, height / 2);
    return;
  }

  const colors = getSalesAuditChartPalette(values.length);
  const chartTitle = document.getElementById('salesAuditChartTitle');
  const titles = {
    bar: '📊 چارتی بار - دانەی فرۆشراوی هەر بەرهەم',
    pie: '🥧 چارتی پای - پێشاندانی پشکی فرۆشتن',
    donut: '🍩 چارتی دۆنات - پشکی دانەی فرۆشراو',
    line: '📈 چارتی هێڵی - دانەی فرۆشراوی هەر بەرهەم'
  };
  if (chartTitle) chartTitle.textContent = titles[salesAuditChartType];

  if (salesAuditChartType === 'pie' || salesAuditChartType === 'donut') {
    const legendWidth = width < 600 ? 180 : Math.min(300, width * 0.42);
    const chartSize = Math.max(150, Math.min(height - 30, width - legendWidth - 40));
    const centerX = chartSize / 2 + 10;
    const centerY = height / 2;
    const radius = chartSize / 2 - 10;
    const total = values.reduce((sum, value) => sum + value, 0) || 1;
    let angle = -Math.PI / 2;

    values.forEach((value, index) => {
      const slice = (value / total) * Math.PI * 2;
      const midAngle = angle + slice / 2;
      const prog = salesAuditAnimProgress[index] || 0;
      const explodeOffset = prog * 10;
      const sliceCenterX = centerX + Math.cos(midAngle) * explodeOffset;
      const sliceCenterY = centerY + Math.sin(midAngle) * explodeOffset;
      ctx.beginPath();
      ctx.moveTo(sliceCenterX, sliceCenterY);
      ctx.arc(sliceCenterX, sliceCenterY, radius + prog * 4, angle, angle + slice);
      ctx.closePath();
      ctx.fillStyle = colors[index];
      if (prog > 0.02) {
        ctx.shadowColor = `${colors[index]}88`;
        ctx.shadowBlur = prog * 14;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      angle += slice;
    });

    if (salesAuditChartType === 'donut') {
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#111827' : '#ffffff';
      ctx.fill();
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = '12px Tahoma';
    labels.forEach((label, index) => {
      const y = 34 + index * 26;
      const percentage = total > 0 ? ((values[index] / total) * 100).toFixed(1) : '0.0';
      ctx.fillStyle = colors[index];
      ctx.fillRect(width - legendWidth, y - 6, 12, 12);
      ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#cbd5e1' : '#334155';
      const maxLabelLength = width < 600 ? 24 : 38;
      const shortLabel = label.length > maxLabelLength ? label.slice(0, maxLabelLength - 3) + '...' : label;
      ctx.fillText(`${shortLabel} — ${values[index]} دانە (${percentage}%)`, width - 10, y);
    });
    return;
  }

  if (salesAuditChartType === 'bar') {
    const totalSold = values.reduce((sum, value) => sum + value, 0) || 1;
    const maxValue = Math.max(...values, 1);
    const padding = { top: 24, right: 24, bottom: 82, left: 58 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    const slotWidth = chartWidth / values.length;

    ctx.strokeStyle = document.documentElement.dataset.theme === 'dark' ? '#334155' : '#e2e8f0';
    ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#94a3b8' : '#64748b';
    ctx.lineWidth = 1;
    ctx.font = '11px Tahoma';
    ctx.textAlign = 'right';

    for (let i = 0; i <= 4; i++) {
      const y = padding.top + chartHeight - (chartHeight * i / 4);
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();
      ctx.fillText(String(Math.round(maxValue * i / 4)), padding.left - 8, y + 4);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    values.forEach((value, index) => {
      const barHeight = (value / maxValue) * chartHeight;
      const x = padding.left + index * slotWidth;
      const centerX = x + slotWidth / 2;
      const y = padding.top + chartHeight - barHeight;
      const prog = salesAuditAnimProgress[index] || 0;
      const selected = index === salesAuditSelectedIndex;
      const name = labels[index];
      const percentage = ((value / totalSold) * 100).toFixed(1);
      const baseBarWidth = Math.max(12, Math.min(48, slotWidth * 0.62));
      const barWidth = baseBarWidth * (1 + prog * 0.12);
      const liftY = y - prog * 3;
      const liftH = barHeight + prog * 3;

      const gradient = ctx.createLinearGradient(0, liftY, 0, liftY + liftH);
      gradient.addColorStop(0, `${colors[index]}cc`);
      gradient.addColorStop(1, colors[index]);
      ctx.fillStyle = gradient;
      if (selected) {
        ctx.shadowColor = `${colors[index]}99`;
        ctx.shadowBlur = 10;
      }
      ctx.fillRect(centerX - barWidth / 2, liftY, barWidth, liftH);
      ctx.shadowBlur = 0;

      ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#cbd5e1' : '#334155';
      ctx.font = 'bold 11px Tahoma';
      ctx.fillText(`${value.toLocaleString()} — ${percentage}%`, centerX, y - 15);

      ctx.font = '11px Tahoma';
      drawSalesAuditProductLabel(
        ctx,
        name,
        centerX,
        padding.top + chartHeight + 12,
        Math.max(68, slotWidth - 8)
      );
    });
    return;
  }

  const padding = { top: 24, right: 24, bottom: 82, left: 58 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const maxValue = Math.max(...values, 1);
  ctx.strokeStyle = document.documentElement.dataset.theme === 'dark' ? '#334155' : '#e2e8f0';
  ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#94a3b8' : '#64748b';
  ctx.lineWidth = 1;
  ctx.font = '11px Tahoma';
  ctx.textAlign = 'right';

  for (let i = 0; i <= 4; i++) {
    const y = padding.top + chartHeight - (chartHeight * i / 4);
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
    ctx.fillText(String(Math.round(maxValue * i / 4)), padding.left - 8, y + 4);
  }

  const slotWidth = chartWidth / values.length;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  values.forEach((value, index) => {
    const barHeight = (value / maxValue) * chartHeight;
    const x = padding.left + index * slotWidth;
    const centerX = x + slotWidth / 2;
    const y = padding.top + chartHeight - barHeight;

    const prog = salesAuditAnimProgress[index] || 0;
    if (salesAuditChartType === 'line') {
      if (index > 0) {
        const previousValue = values[index - 1];
        const previousHeight = (previousValue / maxValue) * chartHeight;
        const previousX = padding.left + (index - 1) * slotWidth + slotWidth / 2;
        const previousY = padding.top + chartHeight - previousHeight;
        ctx.beginPath();
        ctx.moveTo(previousX, previousY);
        ctx.lineTo(centerX, y);
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      if (prog > 0.02) {
        ctx.beginPath();
        ctx.arc(centerX, y, 5 + prog * 8, 0, Math.PI * 2);
        ctx.fillStyle = `${colors[index]}33`;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(centerX, y, 5 + prog * 3.5, 0, Math.PI * 2);
      ctx.fillStyle = colors[index];
      if (prog > 0.02) {
        ctx.shadowColor = colors[index];
        ctx.shadowBlur = prog * 14;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      const baseBarWidth = Math.max(12, Math.min(48, slotWidth * 0.62));
      const barWidth = baseBarWidth * (1 + prog * 0.12);
      const liftY = y - prog * 3;
      const liftH = barHeight + prog * 3;
      const gradient = ctx.createLinearGradient(0, liftY, 0, liftY + liftH);
      gradient.addColorStop(0, colors[index]);
      gradient.addColorStop(1, `${colors[index]}b3`);
      ctx.fillStyle = gradient;
      if (prog > 0.02) {
        ctx.shadowColor = `${colors[index]}99`;
        ctx.shadowBlur = prog * 16;
      }
      ctx.fillRect(centerX - barWidth / 2, liftY, barWidth, liftH);
      ctx.shadowBlur = 0;
    }

    ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#cbd5e1' : '#334155';
    ctx.fillText(String(value), centerX, y - 15);
    drawSalesAuditProductLabel(
      ctx,
      labels[index],
      centerX,
      padding.top + chartHeight + 12,
      Math.max(68, slotWidth - 8)
    );
  });
}

function initPosCardMorphListener() {
  const container = document.querySelector('.safe-pos-launcher-container');
  if (!container || container.dataset.morphBound) return;
  container.dataset.morphBound = '1';
  container.addEventListener('click', (e) => {
    if (_dashboardEditMode) return;
    const card = e.target.closest('.safe-pos-card');
    if (card) runPosMorphTransition(card);
  }, true);
}

function runPosMorphTransition(cardEl) {
  if (!cardEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rect = cardEl.getBoundingClientRect();
  const contentEl = document.querySelector('.content');
  const targetRect = contentEl
    ? contentEl.getBoundingClientRect()
    : { top: 80, left: 20, width: window.innerWidth - 40, height: window.innerHeight - 100 };

  const style = window.getComputedStyle(cardEl);
  const ghost = document.createElement('div');
  ghost.className = 'pos-morph-ghost';
  ghost.style.background = style.backgroundImage !== 'none' ? style.backgroundImage : style.backgroundColor;
  ghost.style.top = rect.top + 'px';
  ghost.style.left = rect.left + 'px';
  ghost.style.width = rect.width + 'px';
  ghost.style.height = rect.height + 'px';

  const iconEl = cardEl.querySelector('.card-icon');
  const labelEl = cardEl.querySelector('.card-label');
  if (iconEl || labelEl) {
    ghost.innerHTML = `
      <div class="pos-morph-ghost-inner">
        ${iconEl ? `<div class="card-icon">${iconEl.innerHTML}</div>` : ''}
        ${labelEl ? `<div class="card-label">${labelEl.textContent}</div>` : ''}
      </div>
    `;
  }

  document.body.appendChild(ghost);
  // Force layout before animating
  ghost.getBoundingClientRect();

  requestAnimationFrame(() => {
    ghost.classList.add('morphing');
    ghost.style.top = Math.max(targetRect.top, 60) + 'px';
    ghost.style.left = targetRect.left + 'px';
    ghost.style.width = targetRect.width + 'px';
    ghost.style.height = Math.min(targetRect.height, window.innerHeight - 90) + 'px';
  });

  setTimeout(() => {
    ghost.remove();
  }, 420);
}

// -------------------------------------------------------------
// Dynamic Multi-Tab System
// -------------------------------------------------------------
function openPosTab(tabId, title, pageId) {
  const tabsBar = document.getElementById('safePosTabsBar');
  if (!tabsBar) {
    switchPage(pageId);
    return;
  }

  let existing = safePosOpenTabs.find(t => t.id === tabId);
  if (!existing) {
    safePosOpenTabs.push({ id: tabId, title, pageId });

    const tabEl = document.createElement('div');
    tabEl.className = 'safe-pos-tab';
    tabEl.setAttribute('data-tab', tabId);
    tabEl.onclick = () => switchSafePosTab(tabId);
    tabEl.innerHTML = `
      <span class="tab-close" onclick="closeSafePosTab('${tabId}', event)">✕</span>
      <span>${title}</span>
    `;
    tabsBar.appendChild(tabEl);
  }

  switchSafePosTab(tabId);
}

function switchSafePosTab(tabName) {
  safePosActiveTab = tabName;
  const tabObj = safePosOpenTabs.find(t => t.id === tabName) || { pageId: 'dashboard' };

  // Update tab UI
  document.querySelectorAll('.safe-pos-tab').forEach(tab => {
    tab.classList.toggle('active', tab.getAttribute('data-tab') === tabName);
  });

  // Switch displayed section
  switchPage(tabObj.pageId);

  const activeSection = document.getElementById('page-' + tabObj.pageId);
  if (activeSection) {
    activeSection.classList.remove('pos-page-morph-in');
    void activeSection.offsetWidth;
    activeSection.classList.add('pos-page-morph-in');
  }

  // Trigger data loaders for specific sections
  triggerSectionLoader(tabObj.pageId);
}

function closeSafePosTab(tabName, event) {
  if (event) event.stopPropagation();

  // Don't close 'main'
  if (tabName === 'main') {
    switchSafePosTab('main');
    return;
  }

  const idx = safePosOpenTabs.findIndex(t => t.id === tabName);
  if (idx !== -1) {
    const removed = safePosOpenTabs.splice(idx, 1)[0];
    window._closedPosTabsStack = window._closedPosTabsStack || [];
    window._closedPosTabsStack.push(removed);
    if (window._closedPosTabsStack.length > 15) window._closedPosTabsStack.shift();
  }

  const tabEl = document.querySelector(`.safe-pos-tab[data-tab="${tabName}"]`);
  if (tabEl) tabEl.remove();

  if (safePosActiveTab === tabName) {
    const nextTab = safePosOpenTabs[safePosOpenTabs.length - 1] || { id: 'main' };
    switchSafePosTab(nextTab.id);
  }
}

function triggerSectionLoader(pageId) {
  switch (pageId) {
    case 'sales-invoices': loadSalesInvoices(); break;
    case 'cashier-handover': calcCashierHandover(); break;
    case 'damaged': loadDamagedItems(); break;
    case 'shelf-tags': renderShelfTags(); break;
    case 'barcode': initBarcodePage(); break;
    case 'purchase-invoices': loadPurchaseInvoicesList(); break;
    case 'company-debts': loadCompanyDebts(); break;
    case 'debtors-list': loadDebtorsList(); break;
    case 'debt-collection': initDebtCollectionPage(); break;
    case 'installment-alerts': loadInstallmentAlerts(); break;
    case 'installment-dash': loadInstallmentDashboard(); break;
    case 'installment-report': loadInstallmentReport(); break;
    case 'safe': loadSafePage(); break;
    case 'profits': loadProfitsReport(); break;
    case 'low-stock': loadLowStockItems(); break;
    case 'sales-audit': loadSalesAudit(); break;
    case 'cash-statement': loadCashStatement(); break;
    case 'customer-statement': initCustomerStatementPage(); break;
    case 'purchase-statement': initPurchaseStatementPage(); break;
    case 'purchase-audit': loadPurchaseAudit(); break;
    case 'money-report': loadMoneyReport(); break;
    case 'stocktaking': loadStocktaking(); break;
    case 'system-users': loadSystemUsers(); break;
    case 'expenses': if (typeof loadSafeExpenses === 'function') loadSafeExpenses(); break;
    case 'purchases': if (typeof loadPurchasesPage === 'function') loadPurchasesPage(); break;
    case 'pos-sell': if (typeof initPosSellPage === 'function') initPosSellPage(); break;
    case 'section-builder': if (typeof loadSectionBuilderPage === 'function') loadSectionBuilderPage(); break;
    case 'custom-section': if (typeof loadCustomSectionPage === 'function') loadCustomSectionPage(); break;
  }
}

// -------------------------------------------------------------
// Helper: Get Shared Local Storage or Mock Data
// -------------------------------------------------------------
function getPOSStorage(key, fallback) {
  try {
    const val = localStorage.getItem('autopart_' + key);
    return val ? JSON.parse(val) : fallback;
  } catch (e) {
    return fallback;
  }
}

function setPOSStorage(key, data) {
  try {
    localStorage.setItem('autopart_' + key, JSON.stringify(data));
  } catch (e) {
    console.warn('Storage set error:', e);
  }
}

// -------------------------------------------------------------
// 30-Module Click Dispatcher (Matches Screenshot Grid)
// -------------------------------------------------------------
function handlePosModule(moduleId) {
  switch (moduleId) {
    // --- ROW 1 (Blue) ---
    case 'pos-sell':
      // کاڵا فرۆشتن
      openPosTab('pos-sell', 'کاڵا فرۆشتن', 'pos-sell');
      break;

    case 'pos-sales-invoices':
      // وەسڵە فرۆشراوەکان
      openPosTab('sales-invoices', 'وەسڵە فرۆشراوەکان', 'sales-invoices');
      break;

    case 'pos-cashier-handover':
      // پارەوەرگرتن لە کاشێر
      openPosTab('cashier-handover', 'پارەوەرگرتن لە کاشێر', 'cashier-handover');
      break;

    case 'pos-expenses':
      // پارە سەرفکردن
      openPosTab('expenses', 'پارە سەرفکردن', 'expenses');
      break;

    case 'pos-damaged':
      // بەهەدەردراوەکان
      openPosTab('damaged', 'بەهەدەردراوەکان', 'damaged');
      break;

    case 'pos-shelf-tags':
      // نرخ بۆ سەر ڕەفە
      openPosTab('shelf-tags', 'نرخ بۆ سەر ڕەفە', 'shelf-tags');
      break;

    // --- ROW 2 (Navy & Green) ---
    case 'pos-barcode':
      // دروستکردنی بارکۆد
      openPosTab('barcode', 'دروستکردنی بارکۆد', 'barcode');
      break;

    case 'pos-new-item':
      // ناساندنی کاڵای نوێ
      openProductRegistrationPage();
      break;

    case 'pos-items-list':
      // لیستی کاڵاکان
      openPosTab('products', 'لیستی کاڵاکان', 'products');
      break;

    case 'pos-purchase-item':
      // کڕینی کاڵا
      openPosTab('purchases', 'کڕینی کاڵا', 'purchases');
      break;

    case 'pos-purchase-invoices':
      // وەسڵەکڕدراوەکان
      openPosTab('purchase-invoices', 'وەسڵەکڕدراوەکان', 'purchase-invoices');
      break;

    case 'pos-company-debts':
      // قەرزی کۆمپانیاکان
      openPosTab('company-debts', 'قەرزی کۆمپانیاکان', 'company-debts');
      break;

    // --- ROW 3 (Orange & Red) ---
    case 'pos-debtors-list':
      // لیستی قەرزدارەکان
      openPosTab('debtors-list', 'لیستی قەرزدارەکان', 'debtors-list');
      break;

    case 'pos-debt-collection':
      // وەرگرتنەوەی قەرز
      openPosTab('debt-collection', 'وەرگرتنەوەی قەرز', 'debt-collection');
      break;

    case 'pos-installment-alerts':
      // ئاگاداری قیست
      openPosTab('installment-alerts', 'ئاگاداری قیست', 'installment-alerts');
      break;

    case 'pos-installment-dash':
      // داشبۆردی قیست
      openPosTab('installment-dash', 'داشبۆردی قیست', 'installment-dash');
      break;

    case 'pos-installment-report':
      // ڕاپۆرتی قیست
      openPosTab('installment-report', 'ڕاپۆرتی قیست', 'installment-report');
      break;

    case 'pos-safe':
      // قاسە
      openPosTab('safe', 'قاسە', 'safe');
      break;

    // --- ROW 4 (Red) ---
    case 'pos-profits':
      // قازانجەکان
      openPosTab('profits', 'قازانجەکان', 'profits');
      break;

    case 'pos-expired':
      // بەسەرچووەکان
      openPosTab('expiry', 'بەسەرچووەکان', 'expiry');
      break;

    case 'pos-low-stock':
      // کاڵا کەمبووەکان
      openPosTab('low-stock', 'کاڵا کەمبووەکان', 'low-stock');
      break;

    case 'pos-sales-audit':
      // جۆردی فرۆشراوەکان
      openPosTab('sales-audit', 'جۆردی فرۆشراوەکان', 'sales-audit');
      break;

    case 'pos-cash-statement':
      // کەشف حساب پارە
      openPosTab('cash-statement', 'کەشف حساب پارە', 'cash-statement');
      break;

    case 'pos-customer-statement':
      // کەشف حساب کریار
      openPosTab('customer-statement', 'کەشف حساب کریار', 'customer-statement');
      break;

    // --- ROW 5 (Red & Brown) ---
    case 'pos-purchase-statement':
      // کەشف حساب کرین
      openPosTab('purchase-statement', 'کەشف حساب کرین', 'purchase-statement');
      break;

    case 'pos-purchase-audit':
      // جەردی کڕدراوەکان
      openPosTab('purchase-audit', 'جەردی کڕدراوەکان', 'purchase-audit');
      break;

    case 'pos-money-report':
      // ڕاپۆرتی پارە
      openPosTab('money-report', 'ڕاپۆرتی پارە', 'money-report');
      break;

    case 'pos-stocktaking':
      // جەردکردن
      openPosTab('stocktaking', 'جەردکردن', 'stocktaking');
      break;

    case 'pos-system-users':
      // بەکارهێنەری سیستم
      openPosTab('system-users', 'بەکارهێنەری سیستم', 'system-users');
      break;

    case 'pos-backup':
      // پاشەکەوتی داتاکان
      openPosTab('backup', 'پاشەکەوتی داتاکان', 'backup');
      if (typeof renderRecoveryPoints === 'function') renderRecoveryPoints();
      break;

    default:
      showToast(`بەشی ${moduleId} کرایەوە`, 'info');
      break;
  }
}

// =============================================================
// 1. وەسڵە فرۆشراوەکان (Sales Invoices)
// =============================================================
let cachedInvoicesList = [];

async function loadSalesInvoices() {
  const tbody = document.getElementById('salesInvoicesTableBody');
  if (!tbody) return;

  try {
    const res = await fetch('/api/sales');
    const json = await res.json();
    if (json.success && Array.isArray(json.data)) {
      cachedInvoicesList = json.data;
    } else {
      cachedInvoicesList = getPOSStorage('sales', []);
    }
  } catch (e) {
    cachedInvoicesList = getPOSStorage('sales', []);
  }

  renderSalesInvoicesTable(cachedInvoicesList);
}

function filterSalesInvoices() {
  const search = (document.getElementById('invSearchInput')?.value || '').toLowerCase().trim();
  const dateF = document.getElementById('invDateFilter')?.value || 'all';
  const statusF = document.getElementById('invStatusFilter')?.value || 'all';

  const now = new Date();
  const filtered = cachedInvoicesList.filter(inv => {
    const nameMatch = !search ||
      String(inv.customer_name || '').toLowerCase().includes(search) ||
      String(inv.id || '').includes(search) ||
      String(inv.product_name || '').toLowerCase().includes(search);

    let statusMatch = true;
    const tot = Number(inv.total_price) || 0;
    const paid = Number(inv.paid_amount !== undefined ? inv.paid_amount : tot);
    const due = Math.max(0, tot - paid);
    if (statusF === 'paid') statusMatch = due <= 0;
    if (statusF === 'partial') statusMatch = paid > 0 && due > 0;
    if (statusF === 'debt') statusMatch = paid <= 0 && due > 0;

    let dateMatch = true;
    if (dateF !== 'all' && inv.sale_date) {
      const d = new Date(inv.sale_date);
      if (dateF === 'today') dateMatch = d.toDateString() === now.toDateString();
      if (dateF === 'week') dateMatch = (now - d) <= (7 * 86400000);
      if (dateF === 'month') dateMatch = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }

    return nameMatch && statusMatch && dateMatch;
  });

  renderSalesInvoicesTable(filtered);
}

function renderSalesInvoicesTable(list) {
  const tbody = document.getElementById('salesInvoicesTableBody');
  if (!tbody) return;

  let totalIqd = 0;
  let totalPaid = 0;
  let totalDue = 0;

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:24px;color:#64748b">هیچ پسوڵەیەکی فرۆشراو نەدۆزرایەوە</td></tr>';
  } else {
    tbody.innerHTML = list.map(inv => {
      const tot = Number(inv.total_price) || 0;
      const paid = Number(inv.paid_amount !== undefined ? inv.paid_amount : tot);
      const due = Math.max(0, tot - paid);

      totalIqd += tot;
      totalPaid += paid;
      totalDue += due;

      const dateStr = inv.sale_date ? String(inv.sale_date).slice(0, 16).replace('T', ' ') : '-';
      let statusBadge = '<span class="badge badge-success"><i data-lucide="check-circle-2"></i> تەواو دراوە</span>';
      if (due > 0 && paid > 0) {
        statusBadge = `<span class="badge badge-warning"><i data-lucide="clock"></i> بەشێکی دراوە (${due.toLocaleString()} د.ع)</span>`;
      } else if (due > 0) {
        statusBadge = `<span class="badge badge-danger"><i data-lucide="alert-circle"></i> قەرزدار (${due.toLocaleString()} د.ع)</span>`;
      }

      return `
        <tr>
          <td class="tabular-nums"><strong>#INV-${inv.id}</strong></td>
          <td class="tabular-nums">${dateStr}</td>
          <td><strong>${inv.customer_name || 'کڕیاری گشتی'}</strong></td>
          <td>${inv.product_name || 'کاڵا'} (<span class="tabular-nums">${inv.quantity || 1}</span> دانە)</td>
          <td class="tabular-nums" style="color:var(--ds-primary);font-weight:700">${tot.toLocaleString()} د.ع</td>
          <td class="tabular-nums" style="color:var(--ds-success);font-weight:700">${paid.toLocaleString()} د.ع</td>
          <td class="tabular-nums" style="color:${due > 0 ? 'var(--ds-danger)' : 'var(--ds-muted)'};font-weight:700">${due > 0 ? due.toLocaleString() + ' د.ع' : '0'}</td>
          <td>${statusBadge}</td>
          <td>
            <div class="btn-group">
              <button class="btn btn-secondary btn-icon btn-sm" onclick="viewInvoiceDetails(${inv.id})" title="بینینی وردەکاری"><i data-lucide="eye"></i></button>
              <button class="btn btn-primary btn-icon btn-sm" onclick="printSingleInvoice(${inv.id})" title="چاپی پسوڵەی A4"><i data-lucide="printer"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  const rate100 = (typeof getExchangeRate === 'function') ? getExchangeRate() : 169600;
  const rate1 = rate100 / 100;

  if (document.getElementById('invTotalCount')) document.getElementById('invTotalCount').textContent = list.length;
  if (document.getElementById('invTotalIqd')) document.getElementById('invTotalIqd').textContent = `${totalIqd.toLocaleString()} د.ع`;
  if (document.getElementById('invTotalUsd')) document.getElementById('invTotalUsd').textContent = `$ ${(totalIqd / (rate1 || 1500)).toFixed(2)}`;
  if (document.getElementById('invTotalReceived')) document.getElementById('invTotalReceived').textContent = `${totalPaid.toLocaleString()} د.ع`;
  if (document.getElementById('invTotalDue')) document.getElementById('invTotalDue').textContent = `${totalDue.toLocaleString()} د.ع`;
}

function viewInvoiceDetails(id) {
  const inv = cachedInvoicesList.find(x => x.id === id);
  if (!inv) return;

  const tot = Number(inv.total_price) || 0;
  const paid = Number(inv.paid_amount !== undefined ? inv.paid_amount : tot);
  const due = Math.max(0, tot - paid);

  const html = `
    <div style="border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;text-align:center">
      <h3 style="margin:0;color:#1e3a8a">Auto Part - پسوڵەی فرۆشتن</h3>
      <div style="font-size:13px;color:#64748b">ژمارەی پسوڵە: #INV-${inv.id}</div>
      <div style="font-size:12px;color:#64748b">${inv.sale_date ? String(inv.sale_date).slice(0, 16).replace('T', ' ') : ''}</div>
    </div>
    <div style="margin-bottom:10px">کڕیار: <strong>${inv.customer_name || 'کڕیاری گشتی'}</strong></div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin:12px 0;text-align:right">
      <thead>
        <tr style="background:var(--bg)">
          <th style="padding:6px">کاڵا</th>
          <th style="padding:6px">دانە</th>
          <th style="padding:6px">نرخ</th>
          <th style="padding:6px">کۆ</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding:6px">${inv.product_name || 'بەرهەم'}</td>
          <td style="padding:6px">${inv.quantity || 1}</td>
          <td style="padding:6px">${(Number(inv.unit_price) || tot).toLocaleString()} د.ع</td>
          <td style="padding:6px">${tot.toLocaleString()} د.ع</td>
        </tr>
      </tbody>
    </table>
    <div style="background:var(--bg);padding:12px;border-radius:6px;border:1px solid var(--border);font-size:14px">
      <div style="display:flex;justify-content:space-between;margin-bottom:4px"><span>کۆی پسوڵە:</span><strong>${tot.toLocaleString()} د.ع</strong></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;color:var(--secondary)"><span>پارەی دراو:</span><strong>${paid.toLocaleString()} د.ع</strong></div>
      <div style="display:flex;justify-content:space-between;color:${due > 0 ? 'var(--danger)' : 'var(--text)'};font-weight:700"><span>قەرزی ماوە:</span><strong>${due.toLocaleString()} د.ع</strong></div>
    </div>
  `;

  document.getElementById('posInvoiceDetailsBody').innerHTML = html;
  const printBtn = document.getElementById('posInvoiceDetailsPrintBtn');
  if (printBtn) printBtn.onclick = () => printSingleInvoice(id);
  openModal('posInvoiceDetailsModal');
}

function printSingleInvoice(id) {
  const inv = cachedInvoicesList.find(x => String(x.id) === String(id));
  if (!inv) {
    showToast('نەتوانرا پسوڵەی فرۆشتن بدۆزرێتەوە', 'error');
    return;
  }
  if (typeof printPosSellReceipt !== 'function') {
    showToast('چاپکردنی پسوڵەی A4 بەردەست نییە', 'error');
    return;
  }
  const tot = Number(inv.total_price) || 0;
  const paid = Number(inv.paid_amount !== undefined ? inv.paid_amount : tot);
  const due = Math.max(0, tot - paid);
  const discount = Number(inv.discount || 0);
  printPosSellReceipt({
    invoiceNo: inv.id,
    customerName: inv.customer_name || 'کڕیاری گشتی',
    date: inv.sale_date ? String(inv.sale_date).slice(0, 16).replace('T', ' ') : new Date().toLocaleString('ku-IQ'),
    currency: 'IQD',
    rate: (typeof getPosSellRate === 'function') ? getPosSellRate() : undefined,
    paymentType: due > 0 ? 'credit' : 'cash',
    items: [{
      name: inv.product_name || inv.stock_name || 'بەرهەم',
      part_number: inv.part_number || inv.qr_code || '',
      quantity: Number(inv.quantity || 1),
      unit_price: Number(inv.unit_price || tot)
    }],
    gross: tot + discount,
    discount,
    net: tot,
    paid,
    due
  }, 'a4');
}

// =============================================================
// 2. پارەوەرگرتن لە کاشێر (Cashier Handover)
// =============================================================
function calcCashierHandover() {
  const sales = getPOSStorage('sales', cachedInvoicesList);
  const now = new Date();
  let todaySalesTotal = 0;

  sales.forEach(s => {
    if (s.sale_date && new Date(s.sale_date).toDateString() === now.toDateString()) {
      todaySalesTotal += Number(s.paid_amount !== undefined ? s.paid_amount : s.total_price) || 0;
    }
  });

  const expEl = document.getElementById('handoverExpectedIqd');
  if (expEl) expEl.value = `${todaySalesTotal.toLocaleString()} د.ع`;
  expEl.dataset.raw = todaySalesTotal;

  renderHandoverHistory();
}

function onHandoverCountChange() {
  const expVal = Number(document.getElementById('handoverExpectedIqd')?.dataset.raw) || 0;
  const actIqd = Number(document.getElementById('handoverActualIqd')?.value) || 0;
  const actUsd = Number(document.getElementById('handoverActualUsd')?.value) || 0;

  const rate100 = (typeof getExchangeRate === 'function') ? getExchangeRate() : 169600;
  const rate1 = rate100 / 100;
  const totalCountedIqd = actIqd + Math.round(actUsd * rate1);

  const diff = totalCountedIqd - expVal;
  const diffEl = document.getElementById('handoverDiffDisplay');
  if (!diffEl) return;

  diffEl.classList.remove('is-match', 'is-over', 'is-short');
  diffEl.removeAttribute('style');
  if (diff === 0) {
    diffEl.classList.add('is-match');
    diffEl.innerHTML = '<i data-lucide="check-circle-2"></i> <span>بڕەکە تەواو و هاوتایە (0 د.ع)</span>';
  } else if (diff > 0) {
    diffEl.classList.add('is-over');
    diffEl.innerHTML = `<i data-lucide="plus-circle"></i> <span>زیادی هەیە: +${diff.toLocaleString()} د.ع</span>`;
  } else {
    diffEl.classList.add('is-short');
    diffEl.innerHTML = `<i data-lucide="alert-triangle"></i> <span>کەمی هەیە: ${diff.toLocaleString()} د.ع</span>`;
  }
}

function saveCashierHandover() {
  const cashier = document.getElementById('handoverCashierName')?.value || 'Admin';
  const actIqd = Number(document.getElementById('handoverActualIqd')?.value) || 0;
  const actUsd = Number(document.getElementById('handoverActualUsd')?.value) || 0;
  const notes = document.getElementById('handoverNotesInput')?.value || 'تەسلیماتی شیفت';
  const expVal = Number(document.getElementById('handoverExpectedIqd')?.dataset.raw) || 0;

  if (actIqd <= 0 && actUsd <= 0) {
    showToast('⚠️ تکایە بڕی پارەی ژمێردراو بنووسە', 'warning');
    return;
  }

  const rate100 = (typeof getExchangeRate === 'function') ? getExchangeRate() : 169600;
  const rate1 = rate100 / 100;
  const totalCountedIqd = actIqd + Math.round(actUsd * rate1);
  const diff = totalCountedIqd - expVal;

  const record = {
    id: Date.now(),
    date: new Date().toISOString(),
    cashier,
    amount_iqd: actIqd,
    amount_usd: actUsd,
    diff,
    notes
  };

  const history = getPOSStorage('cashier_handovers', []);
  history.unshift(record);
  setPOSStorage('cashier_handovers', history);

  showToast('✅ پارەکە لە کاشێر وەرگیرا و شیفت داخرا', 'success');
  if (document.getElementById('handoverActualIqd')) document.getElementById('handoverActualIqd').value = '';
  if (document.getElementById('handoverActualUsd')) document.getElementById('handoverActualUsd').value = '';
  renderHandoverHistory();
}

function renderHandoverHistory() {
  const tbody = document.getElementById('handoverHistoryBody');
  if (!tbody) return;
  const list = getPOSStorage('cashier_handovers', []);

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:16px;color:#64748b">هیچ تۆمارێک نییە</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(h => `
    <tr>
      <td>${String(h.date).slice(0, 16).replace('T', ' ')}</td>
      <td><strong>${h.cashier}</strong></td>
      <td>${h.amount_iqd.toLocaleString()} د.ع ${h.amount_usd > 0 ? `($${h.amount_usd})` : ''}</td>
      <td style="color:${h.diff < 0 ? '#dc2626' : (h.diff > 0 ? '#2563eb' : '#16a34a')};font-weight:700">
        ${h.diff === 0 ? 'ڕێکە' : (h.diff > 0 ? `+${h.diff.toLocaleString()}` : h.diff.toLocaleString())}
      </td>
      <td>${h.notes}</td>
    </tr>
  `).join('');
}

// =============================================================
// 3. بەهەدەردراوەکان (Damaged / Waste Items)
// =============================================================
function loadDamagedItems() {
  const pSelect = document.getElementById('damagedProductSelect');
  const products = getPOSStorage('products', INITIAL_PRODUCTS);

  if (pSelect) {
    pSelect.innerHTML = '<option value="">-- بەرهەمێک هەڵبژێرە --</option>' +
      products.map(p => `<option value="${p.id}" data-price="${p.buy_price_iqd || p.sell_price_iqd || 0}" data-name="${p.name}">${p.name} (ماوە: ${p.quantity})</option>`).join('');
  }

  const damagedList = getPOSStorage('damaged_items', [
    { id: 1, date: new Date().toISOString(), product_id: 1, product_name: 'فلتەری هەوا تۆیۆتا', quantity: 2, loss_iqd: 15000, reason: 'شکانی کاتی داگرتن', notes: 'کارتۆن تەڕببوو' }
  ]);

  let totalQty = 0;
  let totalLoss = 0;

  const tbody = document.getElementById('damagedItemsTableBody');
  if (tbody) {
    if (damagedList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:20px;color:#64748b">هیچ کاڵایەکی بەهەدەرچوو تۆمارنەکراوە</td></tr>';
    } else {
      tbody.innerHTML = damagedList.map(item => {
        totalQty += Number(item.quantity) || 0;
        totalLoss += Number(item.loss_iqd) || 0;
        return `
          <tr>
            <td class="tabular-nums">${String(item.date).slice(0, 10)}</td>
            <td><strong>${item.product_name}</strong></td>
            <td><code>${item.barcode || '-'}</code></td>
            <td class="tabular-nums" style="font-weight:700">${item.quantity} دانە</td>
            <td class="tabular-nums" style="color:var(--ds-danger);font-weight:800">${Number(item.loss_iqd).toLocaleString()} د.ع</td>
            <td><span class="badge badge-warning">${item.reason}</span></td>
            <td>${item.notes || '-'}</td>
            <td><button class="btn btn-danger btn-sm" onclick="deleteDamagedItem(${item.id})"><i data-lucide="trash-2"></i> <span>سڕینەوە</span></button></td>
          </tr>
        `;
      }).join('');
    }
  }

  const rate100 = (typeof getExchangeRate === 'function') ? getExchangeRate() : 169600;
  const rate1 = rate100 / 100;

  if (document.getElementById('damagedTotalQty')) document.getElementById('damagedTotalQty').textContent = `${totalQty} دانە`;
  if (document.getElementById('damagedTotalLossIqd')) document.getElementById('damagedTotalLossIqd').textContent = `${totalLoss.toLocaleString()} د.ع`;
  if (document.getElementById('damagedTotalLossUsd')) document.getElementById('damagedTotalLossUsd').textContent = `$ ${(totalLoss / (rate1 || 1500)).toFixed(2)}`;
}

function onDamagedProductSelect() {}

function saveDamagedItem() {
  const pSelect = document.getElementById('damagedProductSelect');
  const pid = Number(pSelect?.value);
  const qty = Number(document.getElementById('damagedQuantity')?.value) || 1;
  const reason = document.getElementById('damagedReasonSelect')?.value || 'عەیبداری';
  const notes = document.getElementById('damagedNotes')?.value || '';

  if (!pid) {
    showToast('⚠️ تکایە بەرهەمێک هەڵبژێرە', 'warning');
    return;
  }

  const opt = pSelect.options[pSelect.selectedIndex];
  const pName = opt.getAttribute('data-name');
  const unitPrice = Number(opt.getAttribute('data-price')) || 5000;
  const totalLoss = unitPrice * qty;

  const damagedList = getPOSStorage('damaged_items', []);
  damagedList.unshift({
    id: Date.now(),
    date: new Date().toISOString(),
    product_id: pid,
    product_name: pName,
    quantity: qty,
    loss_iqd: totalLoss,
    reason,
    notes
  });
  setPOSStorage('damaged_items', damagedList);

  // Deduct from product quantity
  const products = getPOSStorage('products', INITIAL_PRODUCTS);
  const prod = products.find(p => p.id === pid);
  if (prod) {
    prod.quantity = Math.max(0, (prod.quantity || 0) - qty);
    setPOSStorage('products', products);
  }

  showToast('✅ کاڵای بەهەدەرچوو تۆمارکرا و لە ستۆک کەمکرایەوە', 'success');
  loadDamagedItems();
}

function deleteDamagedItem(id) {
  if (!confirm('ئایا دڵنیایت لە سڕینەوەی ئەم تۆمارە؟')) return;
  let damagedList = getPOSStorage('damaged_items', []);
  damagedList = damagedList.filter(x => x.id !== id);
  setPOSStorage('damaged_items', damagedList);
  showToast('تۆمار سڕایەوە', 'info');
  loadDamagedItems();
}

// =============================================================
// 4. نرخ بۆ سەر ڕەفە (Shelf Price Tags)
// =============================================================
let cachedShelfFilteredProducts = [];

function getShelfSizeMeta(size) {
  const map = {
    compact: { label: '40 × 30 مم', qr: 54, barH: 16 },
    thermal: { label: '50 × 30 مم', qr: 60, barH: 18 },
    standard: { label: '60 × 40 مم', qr: 72, barH: 20 },
    large: { label: '80 × 50 مم', qr: 88, barH: 24 }
  };
  return map[size] || map.standard;
}

function buildShelfCardMarkup(p, size, forPrint = false) {
  const meta = getShelfSizeMeta(size);
  const code = typeof getProductScanCode === 'function' ? getProductScanCode(p) : (p.barcode || p.part_number || `AP-${p.id}`);
  const barcodeSvg = typeof generateCompactBarcodeSVG === 'function' ? generateCompactBarcodeSVG(code, meta.barH + 16) : '';
  const rate = typeof getThermalExchangeRate === 'function' ? getThermalExchangeRate() : 1500;
  const iqd = Number(p.sell_price_iqd || 0);
  const usd = Number(p.sell_price_usd || 0) > 0 ? Number(p.sell_price_usd) : (iqd / rate);
  const carModel = p.model || (Array.isArray(p.cars) && p.cars.length && typeof formatCarFitLabel === 'function' ? formatCarFitLabel(p.cars[0]) : '') || p.part_number || '-';

  return `
    <div class="shelf-tag-card shelf-size-${size}">
      ${!forPrint ? `
        <div class="tag-card-controls">
          <label class="tag-select-check" title="دیاریکردن بۆ چاپ">
            <input type="checkbox" class="shelf-tag-checkbox" value="${p.id}">
            <span>دیاریکردن</span>
          </label>
          <span class="tag-size-pill tabular-nums">${meta.label}</span>
          <button type="button" class="tag-single-print-btn" onclick="printSingleShelfLabel(${p.id})" title="چاپی ئەم لێبڵە"><i data-lucide="printer"></i></button>
        </div>
      ` : ''}
      <div class="tag-header">Auto Part &bull; ڕەفە: ${escapeHtml(p.location || 'A-01')}</div>
      <div class="tag-title">${escapeHtml(p.name || '')}</div>
      <div class="tag-sub">${escapeHtml(carModel)}</div>
      <div class="tag-prices">
        <div class="tag-price-iqd tabular-nums">${iqd.toLocaleString()} د.ع</div>
        <div class="tag-price-usd tabular-nums">$ ${usd.toFixed(2)}</div>
      </div>
      <div class="tag-barcode">
        ${barcodeSvg}
        <span class="tag-code-text tabular-nums">${escapeHtml(code)}</span>
      </div>
    </div>
  `;
}

function renderShelfTags() {
  const grid = document.getElementById('shelfTagsGrid');
  if (!grid) return;

  const products = getPOSStorage('products', INITIAL_PRODUCTS);
  const search = (document.getElementById('shelfSearchInput')?.value || '').toLowerCase().trim();
  const cat = document.getElementById('shelfCategoryFilter')?.value || 'all';
  const size = document.getElementById('shelfSizeSelect')?.value || 'standard';
  grid.dataset.size = size;

  const catSelect = document.getElementById('shelfCategoryFilter');
  if (catSelect && catSelect.options.length <= 1) {
    const cats = getPOSStorage('categories', INITIAL_CATEGORIES);
    cats.forEach(c => {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = c.name;
      catSelect.appendChild(o);
    });
  }

  const filtered = products.filter(p => {
    const code = typeof getProductScanCode === 'function' ? getProductScanCode(p) : (p.barcode || p.part_number || `AP-${p.id}`);
    const matchName = !search ||
      String(p.name || '').toLowerCase().includes(search) ||
      String(code).toLowerCase().includes(search) ||
      String(p.part_number || '').toLowerCase().includes(search);
    const matchCat = cat === 'all' || String(p.category_id) === cat;
    return matchName && matchCat;
  });

  cachedShelfFilteredProducts = filtered;

  if (filtered.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1">${typeof dsStateHtml === 'function' ? dsStateHtml({ type: 'empty', icon: 'tag', title: 'هیچ بەرهەمێک نەدۆزرایەوە', message: 'فلتەر یان گەڕان بگۆڕە' }) : 'هیچ بەرهەمێک نەدۆزرایەوە'}</div>`;
    return;
  }

  grid.innerHTML = filtered.map(p => buildShelfCardMarkup(p, size, false)).join('');
}

function toggleSelectAllShelfTags(checked) {
  document.querySelectorAll('.shelf-tag-checkbox').forEach(cb => {
    cb.checked = Boolean(checked);
  });
}

function printShelfTagsSheet(scope = 'all') {
  const size = document.getElementById('shelfSizeSelect')?.value || 'standard';
  let targets = cachedShelfFilteredProducts;

  if (scope === 'selected') {
    const selectedIds = Array.from(document.querySelectorAll('.shelf-tag-checkbox:checked')).map(el => String(el.value));
    if (selectedIds.length === 0) {
      showToast('تکایە سەرەتا لانی کەم یەک لێبڵ دیاری بکە', 'error');
      return;
    }
    targets = cachedShelfFilteredProducts.filter(p => selectedIds.includes(String(p.id)));
  }

  if (!targets || targets.length === 0) {
    showToast('هیچ لێبڵێک بۆ چاپ نەدۆزرایەوە', 'error');
    return;
  }

  const sheet = document.getElementById('shelfTagsPrintSheet');
  if (!sheet) {
    window.print();
    return;
  }

  sheet.dataset.size = size;
  sheet.innerHTML = targets.map(p => buildShelfCardMarkup(p, size, true)).join('');

  if (typeof printPosDocument === 'function') {
    printPosDocument('printing-shelf-tags');
  } else {
    document.body.classList.add('printing-shelf-tags');
    window.print();
    document.body.classList.remove('printing-shelf-tags');
  }
}

function printSingleShelfLabel(productId) {
  const products = getPOSStorage('products', INITIAL_PRODUCTS);
  const p = products.find(item => String(item.id) === String(productId));
  if (!p) return;
  const size = document.getElementById('shelfSizeSelect')?.value || 'standard';
  const sheet = document.getElementById('shelfTagsPrintSheet');
  if (!sheet) {
    window.print();
    return;
  }
  sheet.dataset.size = size;
  sheet.innerHTML = buildShelfCardMarkup(p, size, true);
  if (typeof printPosDocument === 'function') {
    printPosDocument('printing-shelf-tags');
  } else {
    document.body.classList.add('printing-shelf-tags');
    window.print();
    document.body.classList.remove('printing-shelf-tags');
  }
}

// =============================================================
// 5. دروستکردنی بارکۆد (Barcode Generator)
// =============================================================
function initBarcodePage() {
  const pSelect = document.getElementById('barcodeProductSelect');
  const products = getPOSStorage('products', INITIAL_PRODUCTS);

  if (pSelect) {
    const escapeAttribute = value => escapeHtml(value).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    pSelect.innerHTML = '<option value="">-- بەرهەمێک هەڵبژێرە --</option>' +
      products.map(p => `<option value="${p.id}" data-barcode="${escapeAttribute(p.barcode || '')}" data-price="${Number(p.sell_price_iqd) || 0}" data-usd="${Number(p.sell_price_usd) || 0}" data-name="${escapeAttribute(p.name || '')}" data-model="${escapeAttribute(p.model || p.part_number || '')}" data-loc="${escapeAttribute(p.location || 'A-01')}">${escapeHtml(p.name || '')}</option>`).join('');
  }

  updateBarcodePreview();
}

function onBarcodeProductSelect() {
  const pSelect = document.getElementById('barcodeProductSelect');
  if (!pSelect) return;
  const opt = pSelect.options[pSelect.selectedIndex];
  if (!opt) return;

  if (document.getElementById('barcodeItemName')) document.getElementById('barcodeItemName').value = opt.getAttribute('data-name') || '';
  if (document.getElementById('barcodeCodeValue')) document.getElementById('barcodeCodeValue').value = opt.getAttribute('data-barcode') || '8934500101';
  if (document.getElementById('barcodeItemPrice')) document.getElementById('barcodeItemPrice').value = opt.getAttribute('data-price') || '15000';

  updateBarcodePreview();
}

function generateRandomBarcode() {
  const code = createRandomBarcodeValue();
  if (document.getElementById('barcodeCodeValue')) document.getElementById('barcodeCodeValue').value = code;
  updateBarcodePreview();
}

function generateQRDataUrl(text, size = 84) {
  try {
    if (typeof AutoPartQR !== 'undefined' && typeof AutoPartQR.draw === 'function') {
      const canvas = document.createElement('canvas');
      AutoPartQR.draw(canvas, String(text || '8934500101'), size);
      return canvas.toDataURL('image/png');
    }
  } catch (e) {
    console.warn('QR image generation failed:', e);
  }
  return '';
}

function updateBarcodePreview() {
  const name = document.getElementById('barcodeItemName')?.value || 'پلاکی مەکینە تۆیۆتا';
  const code = document.getElementById('barcodeCodeValue')?.value || '8934500101';
  const price = Number(document.getElementById('barcodeItemPrice')?.value) || 25000;
  const count = Math.min(100, Math.max(1, Number(document.getElementById('barcodePrintCount')?.value) || 12));
  const size = document.getElementById('barcodeLabelSize')?.value || '50x30';

  const preview = document.getElementById('barcodePreviewArea');
  if (!preview) return;
  preview.dataset.size = size;

  const pSelect = document.getElementById('barcodeProductSelect');
  const selOpt = pSelect?.options?.[pSelect.selectedIndex];
  const loc = selOpt?.getAttribute('data-loc') || 'A-01';
  const model = selOpt?.getAttribute('data-model') || '';
  const rate = typeof getThermalExchangeRate === 'function' ? getThermalExchangeRate() : 1500;
  const rawUsd = Number(selOpt?.getAttribute('data-usd') || 0);
  const usdPrice = rawUsd > 0 ? rawUsd : (price / rate);
  const barH = size === '50x25' ? 28 : size === '40x30' ? 32 : 36;
  const barcodeSvg = typeof generateCompactBarcodeSVG === 'function' ? generateCompactBarcodeSVG(code, barH) : '';

  let html = '';
  for (let i = 0; i < count; i++) {
    html += `
      <div class="shelf-tag-card barcode-label-card">
        <div class="tag-header barcode-label-brand">${escapeHtml(loc)} &bull; SAFE POS</div>
        <div class="tag-title barcode-label-name">${escapeHtml(name)}</div>
        ${model ? `<div class="tag-sub barcode-label-model">${escapeHtml(model)}</div>` : ''}
        <div class="tag-price-iqd barcode-label-price">${price.toLocaleString()} د.ع</div>
        <div class="tag-price-usd">$ ${usdPrice.toFixed(2)}</div>
        <div class="tag-barcode barcode-label-bars" style="display:flex;flex-direction:column;align-items:center;gap:2px;margin-top:2px;width:100%">
          ${barcodeSvg}
          <span class="barcode-label-code">${escapeHtml(code)}</span>
        </div>
      </div>
    `;
  }
  preview.innerHTML = html;
}

function printBarcodeSheet() {
  updateBarcodePreview();
  const preview = document.getElementById('barcodePreviewArea');
  if (!preview) return;

  const size = document.getElementById('barcodeLabelSize')?.value || '50x30';
  const oldSheet = document.getElementById('barcodePrintSheet');
  if (oldSheet) oldSheet.remove();

  const sheet = document.createElement('div');
  sheet.id = 'barcodePrintSheet';
  sheet.dataset.size = size;
  sheet.innerHTML = preview.innerHTML;
  document.body.appendChild(sheet);

  document.body.classList.add('printing-barcode-sheet');
  const cleanup = () => {
    document.body.classList.remove('printing-barcode-sheet');
    sheet.remove();
  };

  window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
  window.setTimeout(() => {
    if (document.body.classList.contains('printing-barcode-sheet')) cleanup();
  }, 600);
}

// =============================================================
// 6. وەسڵەکڕدراوەکان (Purchase Invoices)
// =============================================================
let cachedPurchasesList = [];

async function loadPurchaseInvoicesList() {
  const tbody = document.getElementById('purchaseInvoicesTableBody');
  if (!tbody) return;

  let purchases = [];
  try {
    const res = await fetch('/api/pos/purchases');
    const json = await res.json();
    if (json.success && Array.isArray(json.data)) purchases = json.data;
    else purchases = getPOSStorage('pos_purchases', getPOSStorage('purchases_list', []));
  } catch (e) {
    purchases = getPOSStorage('pos_purchases', getPOSStorage('purchases_list', []));
  }

  cachedPurchasesList = purchases;
  const today = new Date().toISOString().slice(0, 10);
  const pf = document.getElementById('purchDateFrom');
  const pt = document.getElementById('purchDateTo');
  if (pf && !pf.value) pf.value = today;
  if (pt && !pt.value) pt.value = today;
  window._purchDateFilterActive = false;
  renderPurchaseInvoicesTable();
}

function resetPurchaseDateFilter() {
  const today = getBaghdadTodayYMD();
  const pf = document.getElementById('purchDateFrom');
  const pt = document.getElementById('purchDateTo');
  if (pf) pf.value = today;
  if (pt) pt.value = today;
  renderPurchaseInvoicesTable(false);
}

function formatPurchaseDateYMD(raw) {
  if (!raw) return '-';
  return toBaghdadYMD(raw) || '-';
}

function renderPurchaseInvoicesTable(applyDateFilter) {
  if (typeof applyDateFilter === 'boolean') {
    window._purchDateFilterActive = applyDateFilter;
  }
  const tbody = document.getElementById('purchaseInvoicesTableBody');
  if (!tbody) return;

  const typeFilter = document.getElementById('purchTypeFilter')?.value || 'all';
  const supSearch = (document.getElementById('purchSupplierSearch')?.value || '').trim().toLowerCase();
  const itemSearch = (document.getElementById('purchItemSearch')?.value || '').trim().toLowerCase();
  const dateFrom = window._purchDateFilterActive ? (document.getElementById('purchDateFrom')?.value || '') : '';
  const dateTo = window._purchDateFilterActive ? (document.getElementById('purchDateTo')?.value || '') : '';
  const globalRate = (typeof getExchangeRate === 'function' ? getExchangeRate() : 150000) || 150000;

  const filtered = cachedPurchasesList.filter(p => {
    const isCancelled = p.status === 'cancelled';
    const tot = Number(p.total_amount) || 0;
    const paid = Number(p.paid_amount) || 0;
    const due = Math.max(0, tot - paid);
    const isCredit = due > 0;

    if (typeFilter === 'cancelled') {
      if (!isCancelled) return false;
    } else if (typeFilter !== 'all_with_cancelled') {
      if (isCancelled) return false;
      if (typeFilter === 'cash' && isCredit) return false;
      if (typeFilter === 'credit' && !isCredit) return false;
    }

    if (supSearch && !String(p.supplier_name || '').toLowerCase().includes(supSearch)) return false;

    if (itemSearch) {
      const invNo = `#pur-${p.id} ${p.id}`.toLowerCase();
      const notes = String(p.notes || '').toLowerCase();
      const itemsMatch = Array.isArray(p.items) && p.items.some(it =>
        String(it.product_name || it.name || it.barcode || '').toLowerCase().includes(itemSearch)
      );
      if (!invNo.includes(itemSearch) && !notes.includes(itemSearch) && !itemsMatch) return false;
    }

    const dStr = formatPurchaseDateYMD(p.purchase_date || p.purchased_at || p.created_at);
    if (dateFrom && dStr !== '-' && dStr < dateFrom) return false;
    if (dateTo && dStr !== '-' && dStr > dateTo) return false;
    return true;
  });

  let activeCount = 0;
  let totPurch = 0;
  let totPaid = 0;
  let totDue = 0;

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="11">${typeof dsStateHtml === 'function' ? dsStateHtml({ type: 'empty', icon: 'file-text', title: 'هیچ وەسڵێک نەدۆزرایەوە', message: 'فلتەر یان گەڕان بگۆڕە' }) : 'هیچ وەسڵێک نەدۆزرایەوە'}</td></tr>`;
  } else {
    tbody.innerHTML = filtered.map((p, idx) => {
      const isCancelled = p.status === 'cancelled';
      const tot = Number(p.total_amount) || 0;
      const paid = Number(p.paid_amount) || 0;
      const due = Math.max(0, tot - paid);
      const invRate = Number(p.exchange_rate) > 0 ? Number(p.exchange_rate) : globalRate;
      const totUsd = Number(p.total_usd || ((tot / invRate) * 100));
      const dStr = formatPurchaseDateYMD(p.purchase_date || p.purchased_at || p.created_at);

      if (!isCancelled) {
        activeCount += 1;
        totPurch += tot;
        totPaid += paid;
        totDue += due;
      }

      const photoSrc = p.photo_path || p.photo || '';
      const photoCell = photoSrc
        ? `<img src="${escapeHtml(photoSrc)}" alt="وێنە" onclick="if(typeof openPhotoZoom==='function')openPhotoZoom('${escapeHtml(photoSrc)}','#PUR-${p.id}')" style="width:38px;height:38px;object-fit:cover;border-radius:8px;cursor:zoom-in;border:1px solid var(--ds-border)">`
        : '<span style="color:var(--ds-muted)">—</span>';

      const statusBadge = isCancelled
        ? '<span class="badge badge-danger"><i data-lucide="x-circle"></i> هەڵوەشاوەتەوە</span>'
        : (due <= 0
          ? '<span class="badge badge-success"><i data-lucide="check-circle-2"></i> نەقد</span>'
          : '<span class="badge badge-warning"><i data-lucide="clock"></i> قەرز</span>');

      const supplierCell = p.supplier_id
        ? `<strong>${escapeHtml(p.supplier_name || 'کۆمپانیا')}</strong>`
        : `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
             <span style="color:var(--ds-muted)">بێ کۆمپانیا</span>
             ${!isCancelled ? `<button type="button" class="btn btn-secondary btn-sm" onclick="openAssignPurchaseSupplierModal(${p.id})"><i data-lucide="building-2"></i> <span>دیاریکردن</span></button>` : ''}
           </div>`;

      return `
        <tr class="${isCancelled ? 'ds-row-cancelled' : ''}">
          <td class="tabular-nums">${idx + 1}</td>
          <td>${supplierCell}</td>
          <td class="tabular-nums"><strong>#PUR-${p.id}</strong></td>
          <td style="text-align:center">${photoCell}</td>
          <td class="tabular-nums">${dStr}</td>
          <td>${statusBadge}</td>
          <td class="tabular-nums" style="color:var(--ds-primary);font-weight:700">${tot.toLocaleString()} د.ع</td>
          <td class="tabular-nums" style="color:var(--ds-success);font-weight:700">${paid.toLocaleString()} د.ع</td>
          <td class="tabular-nums" style="color:${due > 0 && !isCancelled ? 'var(--ds-danger)' : 'var(--ds-muted)'};font-weight:700">${due.toLocaleString()} د.ع</td>
          <td class="tabular-nums">
            <div style="font-weight:700;color:var(--ds-success)">$${totUsd.toFixed(2)}</div>
            <small style="color:var(--ds-muted)">${Math.round(invRate).toLocaleString()}</small>
          </td>
          <td>
            <div class="btn-group">
              ${!isCancelled && due > 0 ? `<button type="button" class="btn btn-success btn-sm" onclick="openPurchasePayModal(${p.id})" title="پارەدان بە کۆمپانیا"><i data-lucide="credit-card"></i> <span>پارەدان</span></button>` : ''}
              ${!isCancelled ? `<button type="button" class="btn btn-secondary btn-icon btn-sm" onclick="openEditPurchaseModal(${p.id})" title="دەستکاری"><i data-lucide="edit-3"></i></button>` : ''}
              <button type="button" class="btn btn-secondary btn-icon btn-sm" onclick="printPurchaseInvoice(${p.id}, 'a4')" title="چاپی A4"><i data-lucide="printer"></i></button>
              <button type="button" class="btn btn-secondary btn-icon btn-sm" onclick="printPurchaseInvoice(${p.id}, 'thermal')" title="چاپی 80mm"><i data-lucide="receipt"></i></button>
              ${!isCancelled ? `<button type="button" class="btn btn-danger btn-icon btn-sm" onclick="deletePurchaseInvoice(${p.id})" title="هەڵوەشاندنەوە / سڕینەوە"><i data-lucide="trash-2"></i></button>` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  if (document.getElementById('purchTotalCount')) document.getElementById('purchTotalCount').textContent = activeCount;
  if (document.getElementById('purchTotalAmount')) document.getElementById('purchTotalAmount').textContent = `${totPurch.toLocaleString()} د.ع`;
  if (document.getElementById('purchTotalPaid')) document.getElementById('purchTotalPaid').textContent = `${totPaid.toLocaleString()} د.ع`;
  if (document.getElementById('purchTotalRemaining')) document.getElementById('purchTotalRemaining').textContent = `${totDue.toLocaleString()} د.ع`;
}

async function deletePurchaseInvoice(id) {
  if (!confirm(`ئایا دڵنیایت لە هەڵوەشاندنەوە و سڕینەوەی وەسڵی #PUR-${id}؟\n(مێژووی وەسڵەکە وەک هەڵوەشاوە دەپارێزرێت)`)) return;
  try {
    const res = await fetch(`/api/pos/purchases/${id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      showToast(json.message || 'ناتوانرێت وەسڵ هەڵبوەشێنرێتەوە', 'error');
      return;
    }
    showToast(json.message || 'وەسڵی کڕین هەڵوەشایەوە', 'info');
    await loadPurchaseInvoicesList();
    if (typeof loadDashboard === 'function') loadDashboard();
  } catch (e) {
    showToast('هەڵە لە پەیوەندی بە سێرڤەر', 'error');
  }
}

async function openPurchasePayModal(purchaseId) {
  const p = cachedPurchasesList.find(x => String(x.id) === String(purchaseId));
  if (!p) return;
  if (!p.supplier_id) {
    showToast('سەرەتا کۆمپانیا بۆ ئەم وەسڵە دیاری بکە', 'warning');
    openAssignPurchaseSupplierModal(purchaseId);
    return;
  }
  const tot = Number(p.total_amount) || 0;
  const paid = Number(p.paid_amount) || 0;
  const remaining = Math.max(0, tot - paid);

  document.getElementById('payPurchaseId').value = purchaseId;
  const amtInput = document.getElementById('payPurchaseAmount');
  if (amtInput) {
    amtInput.max = remaining;
    amtInput.value = remaining;
  }
  const notesInput = document.getElementById('payPurchaseNotes');
  if (notesInput) notesInput.value = '';
  const summaryEl = document.getElementById('payPurchaseSummary');
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="ds-state-title">#PUR-${p.id} — ${escapeHtml(p.supplier_name || '')}</div>
      <div class="ds-state-desc tabular-nums">کۆی وەسڵ: ${tot.toLocaleString()} د.ع • دراو: ${paid.toLocaleString()} د.ع • ماوە: <strong>${remaining.toLocaleString()} د.ع</strong></div>
    `;
  }
  openModal('purchasePayModal');
}

async function submitPurchasePay(event) {
  event.preventDefault();
  const purchaseId = Number(document.getElementById('payPurchaseId').value);
  const amount = Number(document.getElementById('payPurchaseAmount').value);
  const notes = document.getElementById('payPurchaseNotes').value.trim();
  const p = cachedPurchasesList.find(x => String(x.id) === String(purchaseId));
  const remaining = p ? Math.max(0, Number(p.total_amount) - Number(p.paid_amount)) : 0;

  if (!Number.isFinite(amount) || amount <= 0) {
    showToast('تکایە بڕێکی دروست بنووسە', 'error');
    return;
  }
  if (p && amount > remaining) {
    showToast(`بڕی پارەدان نابێت لە قەرزی ماوە (${remaining.toLocaleString()} د.ع) زیاتر بێت`, 'error');
    return;
  }

  try {
    const res = await fetch(`/api/pos/purchases/${purchaseId}/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, notes })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      showToast(json.message || 'هەڵە لە تۆمارکردنی پارەدان', 'error');
      return;
    }
    showToast('✅ پارەدان بە کۆمپانیا تۆمارکرا', 'success');
    closeModal('purchasePayModal');
    await loadPurchaseInvoicesList();
  } catch (e) {
    showToast('هەڵە لە پەیوەندی بە سێرڤەر', 'error');
  }
}

async function openAssignPurchaseSupplierModal(purchaseId) {
  document.getElementById('assignPurchaseId').value = purchaseId;
  const label = document.getElementById('assignPurchaseLabel');
  if (label) label.textContent = `وەسڵی #PUR-${purchaseId}`;
  const sel = document.getElementById('assignPurchaseSupplierSelect');
  if (sel) {
    try {
      const res = await apiCall('/suppliers');
      const list = (res && res.data) ? res.data : [];
      sel.innerHTML = '<option value="">-- کۆمپانیا هەڵبژێرە --</option>' +
        list.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
    } catch (e) {
      sel.innerHTML = '<option value="">-- کۆمپانیا هەڵبژێرە --</option>';
    }
  }
  openModal('purchaseAssignSupplierModal');
}

async function submitAssignPurchaseSupplier(event) {
  event.preventDefault();
  const purchaseId = Number(document.getElementById('assignPurchaseId').value);
  const supplierId = Number(document.getElementById('assignPurchaseSupplierSelect').value);
  if (!supplierId) {
    showToast('تکایە کۆمپانیایەک هەڵبژێرە', 'error');
    return;
  }
  try {
    const res = await fetch(`/api/pos/purchases/${purchaseId}/supplier`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ supplier_id: supplierId })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      showToast(json.message || 'هەڵە لە دیاریکردنی کۆمپانیا', 'error');
      return;
    }
    showToast('✅ کۆمپانیا بۆ وەسڵەکە دیاریکرا', 'success');
    closeModal('purchaseAssignSupplierModal');
    await loadPurchaseInvoicesList();
  } catch (e) {
    showToast('هەڵە لە پەیوەندی بە سێرڤەر', 'error');
  }
}

let _editPurchaseProducts = [];

async function openEditPurchaseModal(purchaseId) {
  try {
    const [purRes, supRes, prodRes] = await Promise.all([
      fetch(`/api/pos/purchases/${purchaseId}`).then(r => r.json()),
      apiCall('/suppliers').catch(() => ({ data: [] })),
      apiCall('/products?limit=1000').catch(() => ({ data: [] }))
    ]);
    if (!purRes || !purRes.success || !purRes.data) {
      showToast(purRes?.message || 'هەڵە لە هێنانی زانیاری وەسڵ', 'error');
      return;
    }
    const p = purRes.data;
    _editPurchaseProducts = (prodRes && prodRes.data) ? prodRes.data : [];

    document.getElementById('editPurchaseId').value = p.id;
    document.getElementById('editPurchaseTitle').textContent = `دەستکاریکردنی وەسڵی #PUR-${p.id}`;
    document.getElementById('editPurchaseRate').value = Number(p.exchange_rate) || 150000;
    document.getElementById('editPurchasePaid').value = Number(p.paid_amount) || 0;
    document.getElementById('editPurchaseDiscount').value = Number(p.discount) || 0;
    document.getElementById('editPurchaseExtraFee').value = Number(p.extra_fee) || 0;
    document.getElementById('editPurchaseNotes').value = p.notes || '';
    document.getElementById('editPurchasePhotoPath').value = p.photo_path || '';

    const prev = document.getElementById('editPurchasePhotoPreview');
    const fileInp = document.getElementById('editPurchasePhotoInput');
    if (fileInp) fileInp.value = '';
    if (prev) {
      if (p.photo_path) {
        prev.src = p.photo_path;
        prev.style.display = 'block';
      } else {
        prev.src = '';
        prev.style.display = 'none';
      }
    }

    const supSel = document.getElementById('editPurchaseSupplier');
    const sups = (supRes && supRes.data) ? supRes.data : [];
    if (supSel) {
      supSel.innerHTML = '<option value="">بێ کۆمپانیا</option>' +
        sups.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
      supSel.value = p.supplier_id ? String(p.supplier_id) : '';
    }

    const itemsWrap = document.getElementById('editPurchaseItems');
    itemsWrap.innerHTML = '';
    if (Array.isArray(p.items) && p.items.length) {
      p.items.forEach(it => addEditPurchaseItemRow(it));
    } else {
      addEditPurchaseItemRow();
    }
    recalcEditPurchaseTotal();
    openModal('purchaseEditModal');
  } catch (e) {
    showToast('هەڵە لە کردنەوەی دەستکاری وەسڵ', 'error');
  }
}

function addEditPurchaseItemRow(item = {}) {
  const wrap = document.getElementById('editPurchaseItems');
  if (!wrap) return;
  const row = document.createElement('div');
  row.className = 'pos-line-row';
  const opts = _editPurchaseProducts.map(pr =>
    `<option value="${pr.id}" ${String(pr.id) === String(item.product_id) ? 'selected' : ''}>${escapeHtml(pr.name)} (${Number(pr.quantity || 0)})</option>`
  ).join('');
  row.innerHTML = `
    <select class="edit-pur-prod" required onchange="recalcEditPurchaseTotal()"><option value="">-- کاڵا --</option>${opts}</select>
    <input type="number" class="edit-pur-qty tabular-nums" min="1" step="1" value="${Number(item.quantity) || 1}" oninput="recalcEditPurchaseTotal()" placeholder="بڕ">
    <input type="number" class="edit-pur-cost tabular-nums" min="0" step="1" value="${Number(item.unit_cost) || 0}" oninput="recalcEditPurchaseTotal()" placeholder="نرخی یەکە">
    <button type="button" class="btn btn-danger btn-icon btn-sm" onclick="this.parentElement.remove();recalcEditPurchaseTotal()" title="سڕینەوە"><i data-lucide="trash-2"></i></button>
  `;
  wrap.appendChild(row);
}

function recalcEditPurchaseTotal() {
  const rows = [...document.querySelectorAll('#editPurchaseItems .pos-line-row')];
  let itemsSum = 0;
  rows.forEach(r => {
    const q = Number(r.querySelector('.edit-pur-qty')?.value) || 0;
    const c = Number(r.querySelector('.edit-pur-cost')?.value) || 0;
    itemsSum += q * c;
  });
  const disc = Number(document.getElementById('editPurchaseDiscount')?.value) || 0;
  const extra = Number(document.getElementById('editPurchaseExtraFee')?.value) || 0;
  const total = Math.max(0, itemsSum - disc + extra);
  const disp = document.getElementById('editPurchaseTotalDisplay');
  if (disp) disp.textContent = `کۆی گشتی: ${Math.round(total).toLocaleString()} د.ع`;
  return total;
}

function previewEditPurchasePhoto(input) {
  const preview = document.getElementById('editPurchasePhotoPreview');
  const file = input && input.files && input.files[0];
  if (!preview || !file) return;
  const reader = new FileReader();
  reader.onload = () => {
    preview.src = reader.result;
    preview.style.display = 'block';
  };
  reader.readAsDataURL(file);
}

async function submitEditPurchase(event) {
  event.preventDefault();
  const id = Number(document.getElementById('editPurchaseId').value);
  const supplierId = document.getElementById('editPurchaseSupplier').value || null;
  const exchangeRate = Number(document.getElementById('editPurchaseRate').value) || 150000;
  const paidAmount = Number(document.getElementById('editPurchasePaid').value) || 0;
  const discount = Number(document.getElementById('editPurchaseDiscount').value) || 0;
  const extraFee = Number(document.getElementById('editPurchaseExtraFee').value) || 0;
  const notes = document.getElementById('editPurchaseNotes').value.trim();

  const items = [...document.querySelectorAll('#editPurchaseItems .pos-line-row')].map(r => ({
    product_id: Number(r.querySelector('.edit-pur-prod')?.value),
    quantity: Number(r.querySelector('.edit-pur-qty')?.value),
    unit_cost: Number(r.querySelector('.edit-pur-cost')?.value)
  }));

  if (!items.length || items.some(it => !it.product_id || !Number.isInteger(it.quantity) || it.quantity <= 0 || it.unit_cost < 0)) {
    showToast('تکایە کاڵا، بڕ و نرخی کڕین دروست بنووسە', 'error');
    return;
  }
  const total = recalcEditPurchaseTotal();
  if (paidAmount < 0 || paidAmount > total) {
    showToast('پارەی دراو نابێت لە کۆی گشتی زیاتر بێت', 'error');
    return;
  }
  if (paidAmount < total && !supplierId) {
    showToast('بۆ کڕینی قەرز هەڵبژاردنی کۆمپانیا پێویستە', 'error');
    return;
  }

  try {
    let photoPath = document.getElementById('editPurchasePhotoPath').value || null;
    const fileInp = document.getElementById('editPurchasePhotoInput');
    if (fileInp && fileInp.files && fileInp.files[0] && typeof uploadPurchasePhotoFile === 'function') {
      photoPath = await uploadPurchasePhotoFile(fileInp.files[0]);
    }

    const res = await fetch(`/api/pos/purchases/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        supplier_id: supplierId,
        items,
        paid_amount: paidAmount,
        discount,
        extra_fee: extraFee,
        exchange_rate: exchangeRate,
        photo_path: photoPath,
        notes
      })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      showToast(json.message || 'هەڵە لە نوێکردنەوەی وەسڵ', 'error');
      return;
    }
    showToast('✅ وەسڵی کڕین نوێکرایەوە', 'success');
    closeModal('purchaseEditModal');
    await loadPurchaseInvoicesList();
    if (typeof loadDashboard === 'function') loadDashboard();
  } catch (e) {
    showToast('هەڵە لە پەیوەندی بە سێرڤەر', 'error');
  }
}

async function printPurchaseInvoice(id, mode = 'a4') {
  let purchase = cachedPurchasesList.find(p => String(p.id) === String(id)) || null;
  try {
    const res = await fetch(`/api/pos/purchases/${id}`);
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success && json.data) {
      purchase = json.data;
    }
  } catch (e) {
    // Fallback to cached purchase record
  }

  if (!purchase) {
    showToast('پسوڵەی کڕین نەدۆزرایەوە', 'error');
    return;
  }

  if (typeof renderPurchaseInvoicePrint === 'function') {
    renderPurchaseInvoicePrint(purchase, mode);
  } else {
    window.print();
  }
}

// =============================================================
// 7. قەرزی کۆمپانیاکان (Company Debts)
// =============================================================
let cachedCompanyDebts = [];

async function loadCompanyDebts() {
  const tbody = document.getElementById('companyDebtsTableBody');
  if (!tbody) return;

  try {
    const result = await posApiCall('/pos/suppliers');
    cachedCompanyDebts = result.data || [];
    const today = getBaghdadTodayYMD();
    const df = document.getElementById('compDebtDateFrom');
    const dt = document.getElementById('compDebtDateTo');
    if (df && !df.value) df.value = today;
    if (dt && !dt.value) dt.value = today;
    window._compDebtDateFilterActive = false;
    renderCompanyDebtsTable();
  } catch (err) {
    showToast(err.message || 'هەڵە لە هێنانی قەرزی کۆمپانیاکان', 'error');
  }
}

function renderCompanyDebtsTable(applyDateFilter) {
  if (typeof applyDateFilter === 'boolean') {
    window._compDebtDateFilterActive = applyDateFilter;
  }
  const tbody = document.getElementById('companyDebtsTableBody');
  if (!tbody) return;

  const statusFilter = document.getElementById('compDebtStatusFilter')?.value || 'all';
  const search = (document.getElementById('compDebtSearchInput')?.value || '').trim().toLowerCase();
  const dateFrom = window._compDebtDateFilterActive ? (document.getElementById('compDebtDateFrom')?.value || '') : '';
  const dateTo = window._compDebtDateFilterActive ? (document.getElementById('compDebtDateTo')?.value || '') : '';
  const ratePerDollar = (typeof getExchangeRate === 'function' ? getExchangeRate() : 150000) / 100;

  const filtered = cachedCompanyDebts.filter(supplier => {
    const balance = Number(supplier.balance) || 0;
    if (statusFilter === 'debt' && balance <= 0) return false;
    if (statusFilter === 'paid' && balance > 0) return false;
    if (search) {
      const nameMatch = String(supplier.name || '').toLowerCase().includes(search);
      const phoneMatch = String(supplier.phone || '').toLowerCase().includes(search);
      if (!nameMatch && !phoneMatch) return false;
    }
    if ((dateFrom || dateTo) && balance <= 0) {
      const dStr = supplier.last_activity ? String(supplier.last_activity).slice(0, 10) : '';
      if (dateFrom && (!dStr || dStr < dateFrom)) return false;
      if (dateTo && (!dStr || dStr > dateTo)) return false;
    }
    return true;
  });

  // Summary cards never hide unpaid debt when date filters are active
  let totalDebt = 0;
  let totalPaid = 0;
  cachedCompanyDebts.forEach(s => {
    const b = Number(s.balance) || 0;
    if (b > 0) totalDebt += b;
  });

function formatBaghdadActivity(raw) {
  if (!raw || String(raw).startsWith('1970')) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Baghdad',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(d);
    const get = (t) => (parts.find(p => p.type === t) || {}).value || '';
    return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
  } catch (e) {
    return String(raw).slice(0, 16).replace('T', ' ');
  }
}

  tbody.innerHTML = filtered.length ? filtered.map((supplier, idx) => {
    const opening = Number(supplier.opening_balance_iqd) || 0;
    const purchased = Number(supplier.purchases_total !== undefined ? supplier.purchases_total : supplier.total_purchased) || 0;
    const paid = Number(supplier.total_paid) || 0;
    const balance = Number(supplier.balance) || 0;
    const balanceUsd = ratePerDollar > 0 ? (balance / ratePerDollar).toFixed(2) : '0.00';
    const lastTx = formatBaghdadActivity(supplier.last_activity);
    totalPaid += paid;
    return `
      <tr>
        <td class="tabular-nums">${idx + 1}</td>
        <td>
          <strong>${posEscape(supplier.name)}</strong>
          ${supplier.opening_balance_note ? `<small style="display:block;color:var(--ds-muted)">${posEscape(supplier.opening_balance_note)}</small>` : ''}
        </td>
        <td class="tabular-nums" style="direction:ltr;text-align:right">${posEscape(supplier.phone || '-')}</td>
        <td class="tabular-nums" style="direction:ltr;text-align:right;font-size:12.5px;color:var(--ds-muted)">${posEscape(lastTx)}</td>
        <td class="tabular-nums">
          ${formatNumber(opening)} د.ع
          ${supplier.opening_balance_date ? `<small style="display:block;color:var(--ds-muted)">${posEscape(supplier.opening_balance_date)}</small>` : ''}
        </td>
        <td class="tabular-nums">${formatNumber(purchased)} د.ع</td>
        <td class="tabular-nums" style="color:var(--ds-success);font-weight:700">${formatNumber(paid)} د.ع</td>
        <td class="tabular-nums" style="color:${balance > 0 ? 'var(--ds-danger)' : 'var(--ds-success)'};font-weight:800">
          ${formatNumber(balance)} د.ع
          <small style="display:block">$${balanceUsd}</small>
        </td>
        <td>${balance > 0 ? '<span class="badge badge-danger">قەرزی ماوە</span>' : '<span class="badge badge-success">هاوتایە</span>'}</td>
        <td>
          <div class="btn-group">
            ${balance > 0 ? `<button class="btn btn-primary btn-sm" data-supplier-name="${posEscape(supplier.name)}" onclick="openPaySupplierModal(${Number(supplier.id)}, this.dataset.supplierName, ${balance})"><i data-lucide="credit-card"></i> <span>دانەوەی قەرز</span></button>` : ''}
            <button class="btn btn-secondary btn-icon btn-sm" onclick="openQuickSupplierManager(null, ${Number(supplier.id)})" title="دەستکاری"><i data-lucide="edit-3"></i></button>
            <button class="btn btn-secondary btn-icon btn-sm" onclick="printSingleCompanyDebt(${Number(supplier.id)})" title="چاپ"><i data-lucide="printer"></i></button>
            <button class="btn btn-secondary btn-icon btn-sm" onclick="openPosTab('purchase-statement','ڕاپۆرتی هەژماری کڕین','purchase-statement');setTimeout(()=>{const s=document.getElementById('stmtSupplierSelect');if(s){s.value='${Number(supplier.id)}';if(typeof loadSupplierStatement==='function')loadSupplierStatement();}},150)" title="ڕاپۆرتی هەژمار"><i data-lucide="file-text"></i></button>
            <button class="btn btn-danger btn-icon btn-sm" data-supplier-name="${posEscape(supplier.name)}" onclick="deleteQuickSupplier(${Number(supplier.id)}, this.dataset.supplierName)" title="سڕینەوە / ناچالاککردن"><i data-lucide="trash-2"></i></button>
          </div>
        </td>
      </tr>
    `;
  }).join('') : '<tr><td colspan="10" class="pos-empty">هیچ کۆمپانیایەک نەدۆزرایەوە</td></tr>';

  const totalDebtUsd = ratePerDollar > 0 ? (totalDebt / ratePerDollar).toFixed(2) : '0.00';
  if (document.getElementById('compDebtCount')) document.getElementById('compDebtCount').textContent = filtered.length;
  if (document.getElementById('compDebtPaidTotal')) document.getElementById('compDebtPaidTotal').textContent = `${formatNumber(totalPaid)} د.ع`;
  if (document.getElementById('compDebtTotal')) document.getElementById('compDebtTotal').textContent = `${formatNumber(totalDebt)} د.ع`;
  if (document.getElementById('compDebtTotalUsd')) document.getElementById('compDebtTotalUsd').textContent = `$${totalDebtUsd}`;
}

function printCompanyDebtsReport() {
  const statusFilter = document.getElementById('compDebtStatusFilter')?.value || 'all';
  const search = (document.getElementById('compDebtSearchInput')?.value || '').trim().toLowerCase();
  const dateFrom = document.getElementById('compDebtDateFrom')?.value || '';
  const dateTo = document.getElementById('compDebtDateTo')?.value || '';
  const ratePerDollar = (typeof getExchangeRate === 'function' ? getExchangeRate() : 150000) / 100;

  const list = cachedCompanyDebts.filter(supplier => {
    const balance = Number(supplier.balance) || 0;
    if (statusFilter === 'debt' && balance <= 0) return false;
    if (statusFilter === 'paid' && balance > 0) return false;
    if (search) {
      const nameMatch = String(supplier.name || '').toLowerCase().includes(search);
      const phoneMatch = String(supplier.phone || '').toLowerCase().includes(search);
      if (!nameMatch && !phoneMatch) return false;
    }
    if (dateFrom || dateTo) {
      const dStr = supplier.last_activity ? String(supplier.last_activity).slice(0, 10) : '';
      if (dateFrom && (!dStr || dStr < dateFrom)) return false;
      if (dateTo && (!dStr || dStr > dateTo)) return false;
    }
    return true;
  });

  if (!list.length) {
    showToast('هیچ داتایەک نییە بۆ چاپکردن', 'warning');
    return;
  }

  let totalPurchased = 0, totalPaid = 0, totalDue = 0;
  const rowsHtml = list.map((s, i) => {
    const p = Number(s.total_purchased) || 0;
    const pd = Number(s.total_paid) || 0;
    const b = Number(s.balance) || 0;
    const bUsd = ratePerDollar > 0 ? (b / ratePerDollar).toFixed(2) : '0.00';
    const dt = s.last_activity && !String(s.last_activity).startsWith('1970') ? String(s.last_activity).slice(0, 10) : '-';
    totalPurchased += p;
    totalPaid += pd;
    totalDue += b;
    return `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${posEscape(s.name)}</strong></td>
        <td style="direction:ltr;text-align:right">${posEscape(s.phone || '-')}</td>
        <td>${posEscape(dt)}</td>
        <td>${p.toLocaleString()} د.ع</td>
        <td>${pd.toLocaleString()} د.ع</td>
        <td><strong>${b.toLocaleString()} د.ع</strong> ($${bUsd})</td>
      </tr>
    `;
  }).join('');

  const totalDueUsd = ratePerDollar > 0 ? (totalDue / ratePerDollar).toFixed(2) : '0.00';
  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">کۆمپانیای Auto Part</div>
        <div class="a4-invoice-title">ڕاپۆرتی قەرزی کۆمپانیاکان</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>بەرواری چاپ:</strong> ${new Date().toLocaleString('ku-IQ')}</div>
        <div><strong>ژمارەی کۆمپانیاکان:</strong> ${list.length}</div>
      </div>
      <table class="a4-invoice-table">
        <thead>
          <tr>
            <th>#</th>
            <th>ناوی کۆمپانیا</th>
            <th>مۆبایل</th>
            <th>دوایین مامەڵە</th>
            <th>کۆی کڕین</th>
            <th>پارەی دراو</th>
            <th>قەرزی ماوە</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="a4-invoice-totals">
        <div class="a4-total-row"><span>کۆی گشتی کڕین:</span><strong>${totalPurchased.toLocaleString()} د.ع</strong></div>
        <div class="a4-total-row"><span>کۆی پارەی دراو:</span><strong>${totalPaid.toLocaleString()} د.ع</strong></div>
        <div class="a4-total-row a4-total-net"><span>کۆی قەرزی ماوە:</span><strong>${totalDue.toLocaleString()} د.ع ($${totalDueUsd})</strong></div>
      </div>
    </div>
  `;

  printA4HtmlBlock(html);
}

function printSingleCompanyDebt(id) {
  const s = cachedCompanyDebts.find(x => Number(x.id) === Number(id));
  if (!s) return;
  const ratePerDollar = (typeof getExchangeRate === 'function' ? getExchangeRate() : 150000) / 100;
  const opening = Number(s.opening_balance_iqd) || 0;
  const purchased = Number(s.purchases_total !== undefined ? s.purchases_total : s.total_purchased) || 0;
  const paid = Number(s.total_paid) || 0;
  const balance = Number(s.balance) || 0;
  const balanceUsd = ratePerDollar > 0 ? (balance / ratePerDollar).toFixed(2) : '0.00';
  const purchases = getPOSStorage('pos_purchases', []).filter(p => Number(p.supplier_id) === Number(id) && p.status !== 'cancelled');
  const payments = getPOSStorage('supplier_payments', []).filter(p => Number(p.supplier_id) === Number(id));

  const txRows = [
    ...(opening > 0 ? [{
      date: s.opening_balance_date || '-',
      type: 'قەرزی سەرەتایی',
      total: opening,
      paid: 0,
      notes: s.opening_balance_note || '-'
    }] : []),
    ...purchases.map(p => ({
      date: String(p.purchased_at || p.created_at || '').slice(0, 10),
      type: `کڕین (#PUR-${p.id})`,
      total: Number(p.total_amount) || 0,
      paid: Number(p.paid_amount) || 0,
      notes: p.notes || '-'
    })),
    ...payments.map(p => ({
      date: String(p.paid_at || p.created_at || '').slice(0, 10),
      type: 'دانەوەی قەرز',
      total: 0,
      paid: Number(p.amount) || 0,
      notes: p.notes || '-'
    }))
  ].sort((a, b) => (b.date > a.date ? 1 : -1));

  const txHtml = txRows.length ? txRows.map((tx, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${posEscape(tx.date || '-')}</td>
      <td>${posEscape(tx.type)}</td>
      <td>${tx.total ? tx.total.toLocaleString() + ' د.ع' : '-'}</td>
      <td>${tx.paid ? tx.paid.toLocaleString() + ' د.ع' : '-'}</td>
      <td>${posEscape(tx.notes)}</td>
    </tr>
  `).join('') : '<tr><td colspan="6" style="text-align:center">هیچ مامەڵەیەک تۆمارنەکراوە</td></tr>';

  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">کۆمپانیای Auto Part</div>
        <div class="a4-invoice-title">ڕاپۆرتی هەژمار و قەرزی کۆمپانیا</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>ناوی کۆمپانیا:</strong> ${posEscape(s.name)}</div>
        <div><strong>مۆبایل:</strong> ${posEscape(s.phone || '-')}</div>
        <div><strong>بەرواری چاپ:</strong> ${getBaghdadTodayYMD()}</div>
      </div>
      <table class="a4-invoice-table">
        <thead>
          <tr><th>#</th><th>بەروار</th><th>جۆری مامەڵە</th><th>بڕ</th><th>پارەی دراو</th><th>تێبینی</th></tr>
        </thead>
        <tbody>${txHtml}</tbody>
      </table>
      <div class="a4-invoice-totals">
        ${opening > 0 ? `<div class="a4-total-row"><span>قەرزی سەرەتایی:</span><strong>${opening.toLocaleString()} د.ع</strong></div>` : ''}
        <div class="a4-total-row"><span>کۆی کڕینەکان:</span><strong>${purchased.toLocaleString()} د.ع</strong></div>
        <div class="a4-total-row"><span>کۆی پارەی دراو:</span><strong>${paid.toLocaleString()} د.ع</strong></div>
        <div class="a4-total-row a4-total-net"><span>قەرزی ماوە:</span><strong>${balance.toLocaleString()} د.ع ($${balanceUsd})</strong></div>
      </div>
    </div>
  `;

  printA4HtmlBlock(html);
}

function printA4HtmlBlock(html) {
  let container = document.getElementById('saleReceiptPrint');
  if (!container) {
    container = document.createElement('div');
    container.id = 'saleReceiptPrint';
    container.className = 'sale-receipt-print';
    document.body.appendChild(container);
  }
  container.innerHTML = html;
  document.body.classList.add('printing-sale-receipt-a4');
  setTimeout(() => {
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-sale-receipt-a4');
    }, 300);
  }, 80);
}

function openPaySupplierModal(id, name, due) {
  if (document.getElementById('posPaySupplierId')) document.getElementById('posPaySupplierId').value = id;
  if (document.getElementById('posPaySupplierName')) document.getElementById('posPaySupplierName').textContent = name;
  if (document.getElementById('posPaySupplierDue')) {
    document.getElementById('posPaySupplierDue').textContent = `${due.toLocaleString()} د.ع`;
    document.getElementById('posPaySupplierDue').dataset.raw = due;
  }
  const amtEl = document.getElementById('posPaySupplierAmount');
  if (amtEl) {
    amtEl.max = due;
    amtEl.value = due;
  }
  openModal('posSupplierPayModal');
}

async function submitSupplierPayment() {
  const id = Number(document.getElementById('posPaySupplierId')?.value);
  const amt = Number(document.getElementById('posPaySupplierAmount')?.value) || 0;
  const maxDue = Number(document.getElementById('posPaySupplierDue')?.dataset.raw) || 0;
  if (amt <= 0) {
    showToast('⚠️ تکایە بڕی پارەی دراو بنووسە', 'warning');
    return;
  }
  if (maxDue > 0 && amt > maxDue) {
    showToast(`⚠️ بڕی پارەدان نابێت لە قەرزی ماوە (${maxDue.toLocaleString()} د.ع) زیاتر بێت`, 'error');
    return;
  }

  try {
    const result = await posApiCall(`/pos/suppliers/${id}/payments`, 'POST', {
      amount: amt,
      notes: document.getElementById('posPaySupplierNotes')?.value.trim() || ''
    });
    if (!result.success) throw new Error(result.message || 'هەڵە لە تۆمارکردنی پارەدان');
    closeModal('posSupplierPayModal');
    showToast('✅ پارەدان بە کۆمپانیا بە سەرکەوتوویی تۆمارکرا', 'success');
    await loadCompanyDebts();
  } catch (err) {
    showToast(err.message || 'هەڵە لە تۆمارکردنی پارەدانی کۆمپانیا', 'error');
  }
}

// =============================================================
// 8. لیستی قەرزدارەکان (Customer Debtors List)
// =============================================================
let cachedDebtorsList = [];

function getStoredDebtors() {
  const stored = getPOSStorage('debtors_records', null);
  return Array.isArray(stored) ? stored : [];
}

function loadDebtorsList() {
  cachedDebtorsList = getStoredDebtors();
  populateDebtorFilterDropdowns();
  renderDebtorsTable();
}

function populateDebtorFilterDropdowns() {
  const secSel = document.getElementById('debtorSectionFilter');
  const guaSel = document.getElementById('debtorGuarantorFilter');
  if (secSel) {
    const prev = secSel.value || 'all';
    const sections = [...new Set(cachedDebtorsList.map(c => (c.section || '').trim()).filter(Boolean))];
    secSel.innerHTML = '<option value="all">هەمووی</option>' +
      sections.map(s => `<option value="${posEscape(s)}">${posEscape(s)}</option>`).join('');
    secSel.value = sections.includes(prev) ? prev : 'all';
  }
  if (guaSel) {
    const prev = guaSel.value || 'all';
    const guarantors = [...new Set(cachedDebtorsList.map(c => (c.guarantor || '').trim()).filter(Boolean))];
    guaSel.innerHTML = '<option value="all">هەمووی</option>' +
      guarantors.map(g => `<option value="${posEscape(g)}">${posEscape(g)}</option>`).join('');
    guaSel.value = guarantors.includes(prev) ? prev : 'all';
  }
}

function getFilteredDebtors() {
  const phoneQ = (document.getElementById('debtorSearchPhone')?.value || '').trim().toLowerCase();
  const nameQ = (document.getElementById('debtorSearchName')?.value || '').trim().toLowerCase();
  const secQ = document.getElementById('debtorSectionFilter')?.value || 'all';
  const guaQ = document.getElementById('debtorGuarantorFilter')?.value || 'all';
  const hideZero = Boolean(document.getElementById('debtorsHideZero')?.checked);

  return cachedDebtorsList.filter(c => {
    const debt = Number(c.debt) || 0;
    if (hideZero && debt <= 0) return false;
    if (phoneQ && !String(c.phone || '').toLowerCase().includes(phoneQ)) return false;
    if (nameQ && !String(c.name || '').toLowerCase().includes(nameQ)) return false;
    if (secQ !== 'all' && String(c.section || '').trim() !== secQ) return false;
    if (guaQ !== 'all' && String(c.guarantor || '').trim() !== guaQ) return false;
    return true;
  });
}

function renderDebtorsTable() {
  const tbody = document.getElementById('debtorsTableBody');
  if (!tbody) return;

  const list = getFilteredDebtors();
  let totalDebt = 0;

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="pos-empty">هیچ قەرزدارێک نەدۆزرایەوە</td></tr>';
  } else {
    tbody.innerHTML = list.map((c, idx) => {
      const debt = Number(c.debt) || 0;
      totalDebt += debt;
      return `
        <tr>
          <td>${list.length - idx}</td>
          <td><strong>${posEscape(c.name)}</strong></td>
          <td style="direction:ltr;text-align:right">${posEscape(c.phone || '-')}</td>
          <td>${posEscape(c.address || '-')}</td>
          <td>${posEscape(c.section || '-')}</td>
          <td style="color:${debt > 0 ? '#dc2626' : '#16a34a'};font-weight:900">${debt.toLocaleString()} د.ع</td>
          <td>${posEscape(c.guarantor || '-')}</td>
          <td>
            ${c.phone ? `<button class="btn btn-outline btn-sm" onclick="sendDebtWhatsApp('${posEscape(c.phone)}', '${posEscape(c.name)}', ${debt})">📱 واتسئەپ</button>` : '<span style="color:var(--text-light)">—</span>'}
          </td>
          <td>
            <div style="display:flex;gap:4px;flex-wrap:wrap">
              <button class="btn btn-primary btn-sm" onclick="openDebtCollectionForCustomer(${Number(c.id)})">💵 وەرگرتنەوە</button>
              <button class="btn btn-outline btn-sm" onclick="printSingleDebtor(${Number(c.id)})" title="چاپکردن">🖨️</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  if (document.getElementById('debtorsCount')) document.getElementById('debtorsCount').textContent = list.length;
  if (document.getElementById('debtorsTotalAmount')) document.getElementById('debtorsTotalAmount').textContent = `${totalDebt.toLocaleString()} د.ع`;
}

function filterUnpaidDebtorsOnly() {
  const cb = document.getElementById('debtorsHideZero');
  if (cb) cb.checked = true;
  renderDebtorsTable();
}

function resetDebtorsFilters() {
  if (document.getElementById('debtorSearchPhone')) document.getElementById('debtorSearchPhone').value = '';
  if (document.getElementById('debtorSearchName')) document.getElementById('debtorSearchName').value = '';
  if (document.getElementById('debtorSectionFilter')) document.getElementById('debtorSectionFilter').value = 'all';
  if (document.getElementById('debtorGuarantorFilter')) document.getElementById('debtorGuarantorFilter').value = 'all';
  if (document.getElementById('debtorsHideZero')) document.getElementById('debtorsHideZero').checked = false;
  renderDebtorsTable();
}

function openNewDebtorModal() {
  document.getElementById('newDebtorForm')?.reset();
  if (document.getElementById('newDebtorDebt')) document.getElementById('newDebtorDebt').value = '0';
  openModal('newDebtorModal');
  setTimeout(() => document.getElementById('newDebtorName')?.focus(), 120);
}

function saveNewDebtor(e) {
  if (e) e.preventDefault();
  const name = (document.getElementById('newDebtorName')?.value || '').trim();
  if (!name) return;
  const list = getStoredDebtors();
  const nextId = list.length ? Math.max(...list.map(x => Number(x.id) || 0)) + 1 : 1;
  list.unshift({
    id: nextId,
    name,
    phone: (document.getElementById('newDebtorPhone')?.value || '').trim(),
    address: (document.getElementById('newDebtorAddress')?.value || '').trim(),
    section: (document.getElementById('newDebtorSection')?.value || '').trim(),
    guarantor: (document.getElementById('newDebtorGuarantor')?.value || '').trim(),
    debt: Number(document.getElementById('newDebtorDebt')?.value) || 0
  });
  setPOSStorage('debtors_records', list);
  closeModal('newDebtorModal');
  loadDebtorsList();
  if (typeof showToast === 'function') showToast('✅ کڕیار زیادکرا');
}

function sendDebtWhatsApp(phone, name, amount) {
  const msg = encodeURIComponent(`سڵاو کاک ${name}ی بەڕێز، ئاگادارتان دەکەینەوە کە بڕی ${amount.toLocaleString()} دینار قەرزتان لە کۆگای Auto Part ماوە. سوپاس بۆ هاوکاریتان.`);
  window.open(`https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${msg}`, '_blank');
}

function printDebtorsReport() {
  const list = getFilteredDebtors();
  if (!list.length) {
    if (typeof showToast === 'function') showToast('هیچ قەرزدارێک نییە بۆ چاپکردن', 'warning');
    return;
  }
  let total = 0;
  const rows = list.map((c, i) => {
    const d = Number(c.debt) || 0;
    total += d;
    return `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${posEscape(c.name)}</strong></td>
        <td style="direction:ltr;text-align:right">${posEscape(c.phone || '-')}</td>
        <td>${posEscape(c.address || '-')}</td>
        <td>${posEscape(c.guarantor || '-')}</td>
        <td><strong>${d.toLocaleString()} د.ع</strong></td>
      </tr>
    `;
  }).join('');

  printA4HtmlBlock(`
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">کۆمپانیای Auto Part</div>
        <div class="a4-invoice-title">لیستی قەرزدارەکان</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>بەرواری چاپ:</strong> ${new Date().toLocaleString('ku-IQ')}</div>
        <div><strong>ژمارەی کڕیاران:</strong> ${list.length}</div>
      </div>
      <table class="a4-invoice-table">
        <thead><tr><th>#</th><th>ناو</th><th>مۆبایل</th><th>ناونیشان</th><th>کەفیل</th><th>کۆی قەرز</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="a4-invoice-totals">
        <div class="a4-total-row a4-total-net"><span>کۆی پارە لە قەرزدا:</span><strong>${total.toLocaleString()} د.ع</strong></div>
      </div>
    </div>
  `);
}

function printSingleDebtor(id) {
  const c = cachedDebtorsList.find(x => Number(x.id) === Number(id));
  if (!c) return;
  const debt = Number(c.debt) || 0;
  printA4HtmlBlock(`
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">کۆمپانیای Auto Part</div>
        <div class="a4-invoice-title">ڕاپۆرتی هەژماری قەرزی کڕیار</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>ناو:</strong> ${posEscape(c.name)}</div>
        <div><strong>مۆبایل:</strong> ${posEscape(c.phone || '-')}</div>
        <div><strong>بەروار:</strong> ${new Date().toLocaleString('ku-IQ')}</div>
      </div>
      <table class="a4-invoice-table">
        <thead><tr><th>ناونیشان</th><th>بەش</th><th>کەفیل</th><th>کۆی قەرز</th></tr></thead>
        <tbody>
          <tr>
            <td>${posEscape(c.address || '-')}</td>
            <td>${posEscape(c.section || '-')}</td>
            <td>${posEscape(c.guarantor || '-')}</td>
            <td><strong>${debt.toLocaleString()} د.ع</strong></td>
          </tr>
        </tbody>
      </table>
    </div>
  `);
}

// =============================================================
// 9. وەرگرتنەوەی قەرز (Debt Collection)
// =============================================================
function initDebtCollectionPage() {
  const select = document.getElementById('debtCollectCustomer');
  const debtors = getStoredDebtors();

  if (select) {
    select.innerHTML = '<option value="">-- کڕیارێک هەڵبژێرە --</option>' +
      debtors.map(d => `<option value="${d.id}" data-debt="${Number(d.debt) || 0}">${escapeHtml(d.name)} (قەرز: ${(Number(d.debt) || 0).toLocaleString()} د.ع)</option>`).join('');
  }

  renderDebtCollectHistory();
}

function onDebtCollectCustomerChange() {
  const select = document.getElementById('debtCollectCustomer');
  const opt = select?.options[select.selectedIndex];
  const debt = Number(opt?.getAttribute('data-debt')) || 0;
  if (document.getElementById('debtCollectBalance')) {
    document.getElementById('debtCollectBalance').textContent = `${debt.toLocaleString()} د.ع`;
  }
}

function openDebtCollectionForCustomer(id) {
  openPosTab('debt-collection', 'وەرگرتنەوەی قەرز', 'debt-collection');
  setTimeout(() => {
    const select = document.getElementById('debtCollectCustomer');
    if (select) {
      select.value = id;
      onDebtCollectCustomerChange();
    }
  }, 200);
}

function saveDebtCollection() {
  const select = document.getElementById('debtCollectCustomer');
  const id = Number(select?.value);
  const amt = Number(document.getElementById('debtCollectAmountIqd')?.value) || 0;
  const method = document.getElementById('debtCollectMethod')?.value || 'کاش';
  const notes = document.getElementById('debtCollectNotes')?.value || 'دانەوەی قەرز';

  if (!id || amt <= 0) {
    showToast('⚠️ تکایە کڕیار و بڕی پارەی دراو دیاری بکە', 'warning');
    return;
  }

  const opt = select.options[select.selectedIndex];
  const custName = opt.text.split('(')[0].trim();

  // Update debtor balance
  const debtors = getPOSStorage('debtors_records', []);
  const d = debtors.find(x => x.id === id);
  if (d) {
    d.debt = Math.max(0, (d.debt || 0) - amt);
    setPOSStorage('debtors_records', debtors);
  }

  // Save history (both debt_collections and customer_payments so Safe & Cash Statement match)
  const payEntry = {
    id: Date.now(),
    date: new Date().toISOString(),
    paid_at: new Date().toISOString(),
    customer_id: id,
    customer_name: custName,
    amount: amt,
    amount_iqd: amt,
    amount_usd: 0,
    method,
    notes
  };
  const history = getPOSStorage('debt_collections', []);
  history.unshift(payEntry);
  setPOSStorage('debt_collections', history);

  const custPays = getPOSStorage('customer_payments', []);
  custPays.unshift(payEntry);
  setPOSStorage('customer_payments', custPays);

  showToast('✅ پارەی قەرز وەرگیرا و لە باڵانسی کڕیار کەمکرایەوە', 'success');
  if (document.getElementById('debtCollectAmountIqd')) document.getElementById('debtCollectAmountIqd').value = '';
  initDebtCollectionPage();
}

function renderDebtCollectHistory() {
  const tbody = document.getElementById('debtCollectHistoryBody');
  if (!tbody) return;
  const list = getPOSStorage('debt_collections', []);

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:16px;color:#64748b">هیچ تۆمارێک نییە</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(item => `
    <tr>
      <td>${String(item.date).slice(0, 10)}</td>
      <td><strong>${item.customer_name}</strong></td>
      <td style="color:#16a34a;font-weight:800">${Number(item.amount).toLocaleString()} د.ع</td>
      <td><span class="pos-badge info">${item.method}</span></td>
      <td>${item.notes}</td>
    </tr>
  `).join('');
}

// =============================================================
// 10, 11, 12. قیستەکان (Installments)
// =============================================================
function getBaghdadTodayYMD() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Baghdad',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch (e) {
    return new Date().toISOString().slice(0, 10);
  }
}

function addDaysToYMD(ymd, days) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function diffDaysFromBaghdadToday(dueYmd, todayYmd = getBaghdadTodayYMD()) {
  const [ty, tm, td] = String(todayYmd).slice(0, 10).split('-').map(Number);
  const [dy, dm, dd] = String(dueYmd).slice(0, 10).split('-').map(Number);
  if (!ty || !tm || !td || !dy || !dm || !dd) return 0;
  const todayMs = Date.UTC(ty, tm - 1, td);
  const dueMs = Date.UTC(dy, dm - 1, dd);
  return Math.round((dueMs - todayMs) / 86400000);
}

async function loadInstallmentAlerts() {
  const tbody = document.getElementById('installmentAlertsTableBody');
  if (!tbody) return;

  const todayYmd = getBaghdadTodayYMD();
  let contracts = [];
  try {
    const res = await fetch('/api/pos/installments').then(r => r.json());
    if (res && res.success && Array.isArray(res.data)) contracts = res.data;
  } catch (e) {}
  if (!contracts.length) {
    contracts = getPOSStorage('installment_contracts', []);
  }

  const alerts = (contracts || [])
    .map(c => {
      const total = Number(c.total_price ?? c.total) || 0;
      const down = Number(c.down_payment ?? c.down) || 0;
      const paid = Number(c.paid_amount ?? c.paid) || 0;
      const remaining = Math.max(0, total - down - paid);
      if (total <= 0 || down < 0 || paid < 0 || down > total || remaining <= 0) return null;
      const monthly = Number(c.monthly_amount) || Math.round((total - down) / Math.max(1, Number(c.months) || 6));
      const startYmd = toBaghdadYMD(c.start_date || c.created_at) || todayYmd;
      const paidInstallments = monthly > 0 ? Math.floor(paid / monthly) : 0;
      const dueDate = addMonthsToYMD ? addMonthsToYMD(startYmd, paidInstallments + 1) : startYmd;
      return {
        id: c.id,
        customer: c.customer_name || c.customer || '—',
        phone: c.customer_phone || c.phone || '—',
        amount: Math.min(remaining, monthly || remaining),
        date: dueDate
      };
    })
    .filter(Boolean);

  if (!alerts.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">هیچ ئاگادارییەکی قیست نییە</td></tr>';
    return;
  }

  const enriched = alerts.map(a => {
    const dueStr = String(a.date || '').slice(0, 10);
    const diffDays = diffDaysFromBaghdadToday(dueStr, todayYmd);
    let daysText = '';
    let status = 'info';
    let badgeText = 'نزیکە';

    if (diffDays < 0) {
      daysText = `دواکەوتووە (${Math.abs(diffDays)} ڕۆژ)`;
      status = 'danger';
      badgeText = 'دواکەوتووە';
    } else if (diffDays === 0) {
      daysText = 'ئەمڕۆ کاتیەتی';
      status = 'warning';
      badgeText = 'ئەمڕۆ';
    } else {
      daysText = `${diffDays} ڕۆژ ماوە`;
      status = diffDays <= 5 ? 'warning' : 'info';
      badgeText = diffDays <= 5 ? 'نزیکە' : 'لە کاتی خۆی';
    }
    return { ...a, date: dueStr, diffDays, daysText, status, badgeText };
  }).sort((a, b) => a.diffDays - b.diffDays); // most overdue first

  tbody.innerHTML = enriched.map(a => {
    const textColor = a.status === 'danger' ? 'var(--ds-danger)' : (a.status === 'warning' ? 'var(--ds-warning)' : 'var(--ds-primary)');
    return `
      <tr>
        <td><strong>${escapeHtml(a.customer || '')}</strong></td>
        <td class="tabular-nums" style="direction:ltr;text-align:right">${escapeHtml(a.phone || '-')}</td>
        <td class="tabular-nums" style="color:var(--ds-primary);font-weight:800">${Number(a.amount || 0).toLocaleString()} د.ع</td>
        <td class="tabular-nums">${escapeHtml(a.date)}</td>
        <td class="tabular-nums"><strong style="color:${textColor}">${escapeHtml(a.daysText)}</strong></td>
        <td><span class="badge badge-${a.status}">${escapeHtml(a.badgeText)}</span></td>
        <td><button class="btn btn-primary btn-sm" onclick="showToast('وەسڵی قیست کرایەوە', 'success')"><i data-lucide="credit-card"></i> <span>وەرگرتن</span></button></td>
      </tr>
    `;
  }).join('');
}

let cachedInstallmentContracts = [];

function getContractInvalidReasons(c) {
  const reasons = [];
  const total = Number(c.total_price ?? c.total);
  const down = Number(c.down_payment ?? c.down ?? 0);
  const paid = Number(c.paid_amount ?? c.paid ?? 0);
  const months = Number(c.months ?? 6);
  if (!Number.isFinite(total) || total <= 0) reasons.push('کۆی نرخ دەبێت لە سفر زیاتر بێت');
  if (!Number.isFinite(down) || down < 0) reasons.push('پێشەکی نابێت سالب بێت');
  if (!Number.isFinite(paid) || paid < 0) reasons.push('پارەدان نابێت سالب بێت');
  if (Number.isFinite(total) && total > 0 && Number.isFinite(down) && down > total) {
    reasons.push('پێشەکی لە کۆی نرخ زیاترە');
  }
  if (Number.isFinite(total) && total > 0 && Number.isFinite(down) && Number.isFinite(paid) && (down + paid) > total) {
    reasons.push('کۆی پێشەکی و پارەدان لە کۆی نرخ زیاترە');
  }
  if (!Number.isFinite(months) || months < 1) reasons.push('ژمارەی مانگ دروست نییە');
  return reasons;
}

function normalizeInstallmentContract(c) {
  const total = Number(c.total_price ?? c.total) || 0;
  const down = Number(c.down_payment ?? c.down) || 0;
  const paid = Number(c.paid_amount ?? c.paid) || 0;
  const months = Number(c.months) || 6;
  const collected = Math.max(0, down + paid);
  const remaining = Math.max(0, total - down - paid);
  const rawProgress = total > 0 ? Math.round((collected / total) * 100) : 0;
  const progress = Math.max(0, Math.min(100, rawProgress));
  const monthly = Number(c.monthly_amount ?? c.monthly) || (months > 0 ? Math.round(Math.max(0, total - down) / months) : 0);
  return {
    id: c.id,
    customer: c.customer_name || c.customer || '',
    phone: c.phone || '',
    item: c.item_name || c.item || '',
    total,
    down,
    paid,
    collected,
    remaining,
    progress,
    months,
    monthly,
    start_date: c.start_date || '',
    invalidReasons: getContractInvalidReasons(c)
  };
}

async function loadInstallmentDashboard() {
  const tbody = document.getElementById('installmentContractsTableBody');
  if (!tbody) return;

  let rawContracts = [];
  try {
    const res = await fetch('/api/pos/installments');
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success && Array.isArray(json.data)) {
      rawContracts = json.data;
    }
  } catch (e) {}

  const localContracts = getPOSStorage('installment_contracts', []);
  if (rawContracts.length === 0) {
    rawContracts = Array.isArray(localContracts) ? localContracts : [];
  }

  cachedInstallmentContracts = rawContracts.map(normalizeInstallmentContract);

  // Cards and table use the exact same data
  const totalCount = cachedInstallmentContracts.length;
  const totalValue = cachedInstallmentContracts.reduce((s, c) => s + Math.max(0, c.total), 0);
  const totalCollected = cachedInstallmentContracts.reduce((s, c) => s + Math.min(Math.max(0, c.total), c.collected), 0);
  const totalPending = cachedInstallmentContracts.reduce((s, c) => s + c.remaining, 0);

  if (document.getElementById('instTotalContracts')) document.getElementById('instTotalContracts').textContent = totalCount;
  if (document.getElementById('instTotalValue')) document.getElementById('instTotalValue').textContent = `${totalValue.toLocaleString()} د.ع`;
  if (document.getElementById('instTotalCollected')) document.getElementById('instTotalCollected').textContent = `${totalCollected.toLocaleString()} د.ع`;
  if (document.getElementById('instTotalPending')) document.getElementById('instTotalPending').textContent = `${totalPending.toLocaleString()} د.ع`;

  // List existing invalid contracts for manual correction without auto-mutating them
  const invalidBox = document.getElementById('instInvalidAlertBox');
  const invalidListEl = document.getElementById('instInvalidList');
  const invalidItems = cachedInstallmentContracts.filter(c => c.invalidReasons.length > 0);
  if (invalidBox && invalidListEl) {
    if (invalidItems.length > 0) {
      invalidBox.style.display = 'flex';
      invalidListEl.innerHTML = invalidItems.map(c => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:8px 10px;border-radius:8px;background:var(--ds-card);border:1px solid var(--ds-border)">
          <div>
            <strong>${escapeHtml(c.customer || '#' + c.id)}</strong> — ${escapeHtml(c.item || '-')}
            <small style="display:block;color:var(--ds-danger)">${escapeHtml(c.invalidReasons.join(' • '))}</small>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" onclick="openEditInstallmentModal('${c.id}')"><i data-lucide="edit-3"></i> <span>چاککردن</span></button>
        </div>
      `).join('');
    } else {
      invalidBox.style.display = 'none';
      invalidListEl.innerHTML = '';
    }
  }

  if (!cachedInstallmentContracts.length) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:20px;color:var(--ds-muted)">هیچ گرێبەستێکی قیست نییە</td></tr>';
    return;
  }

  tbody.innerHTML = cachedInstallmentContracts.map(c => `
    <tr class="${c.invalidReasons.length ? 'ds-row-cancelled' : ''}">
      <td><strong>${escapeHtml(c.customer)}</strong></td>
      <td>${escapeHtml(c.item)}</td>
      <td class="tabular-nums">${c.total.toLocaleString()} د.ع</td>
      <td class="tabular-nums">${c.down.toLocaleString()} د.ع</td>
      <td class="tabular-nums">${c.paid.toLocaleString()} د.ع</td>
      <td class="tabular-nums" style="color:var(--ds-primary);font-weight:700">${c.monthly.toLocaleString()} د.ع</td>
      <td style="min-width:120px">
        <div class="tabular-nums" style="font-size:11px;font-weight:700">${c.progress}% دراوە</div>
        <div class="inst-progress-bar"><div class="inst-progress-fill" style="width:${c.progress}%"></div></div>
      </td>
      <td class="tabular-nums" style="color:${c.remaining > 0 ? 'var(--ds-danger)' : 'var(--ds-success)'};font-weight:800">${c.remaining.toLocaleString()} د.ع</td>
      <td>
        <div class="btn-group">
          <button class="btn btn-secondary btn-icon btn-sm" onclick="openEditInstallmentModal('${c.id}')" title="دەستکاری"><i data-lucide="edit-3"></i></button>
          <button class="btn btn-secondary btn-icon btn-sm" onclick="showToast('گرێبەستی قیست', 'info')" title="گرێبەست"><i data-lucide="file-text"></i></button>
        </div>
      </td>
    </tr>
  `).join('');
}

function openAddInstallmentModal() {
  if (document.getElementById('instEditId')) document.getElementById('instEditId').value = '';
  if (document.getElementById('instModalTitle')) document.getElementById('instModalTitle').innerHTML = '<i data-lucide="plus-circle"></i> <span>زیادکردنی گرێبەستی قیست</span>';
  if (document.getElementById('instCustName')) document.getElementById('instCustName').value = '';
  if (document.getElementById('instCustPhone')) document.getElementById('instCustPhone').value = '';
  if (document.getElementById('instItemName')) document.getElementById('instItemName').value = '';
  if (document.getElementById('instTotalPrice')) document.getElementById('instTotalPrice').value = '';
  if (document.getElementById('instDownPayment')) document.getElementById('instDownPayment').value = '0';
  if (document.getElementById('instPaidAmount')) document.getElementById('instPaidAmount').value = '0';
  if (document.getElementById('instMonths')) document.getElementById('instMonths').value = '6';
  const errEl = document.getElementById('instFormError');
  if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  if (document.getElementById('instStartDate')) document.getElementById('instStartDate').value = d.toISOString().slice(0, 10);
  calcMonthlyInstallment();
  openModal('posAddInstallmentModal');
}

function openEditInstallmentModal(id) {
  const c = cachedInstallmentContracts.find(x => String(x.id) === String(id));
  if (!c) return;
  if (document.getElementById('instEditId')) document.getElementById('instEditId').value = c.id;
  if (document.getElementById('instModalTitle')) document.getElementById('instModalTitle').innerHTML = '<i data-lucide="edit-3"></i> <span>دەستکاریکردنی گرێبەستی قیست</span>';
  if (document.getElementById('instCustName')) document.getElementById('instCustName').value = c.customer;
  if (document.getElementById('instCustPhone')) document.getElementById('instCustPhone').value = c.phone || '';
  if (document.getElementById('instItemName')) document.getElementById('instItemName').value = c.item;
  if (document.getElementById('instTotalPrice')) document.getElementById('instTotalPrice').value = c.total;
  if (document.getElementById('instDownPayment')) document.getElementById('instDownPayment').value = c.down;
  if (document.getElementById('instPaidAmount')) document.getElementById('instPaidAmount').value = c.paid;
  if (document.getElementById('instMonths')) document.getElementById('instMonths').value = c.months;
  if (document.getElementById('instStartDate')) document.getElementById('instStartDate').value = c.start_date || '';
  calcMonthlyInstallment();
  openModal('posAddInstallmentModal');
}

function calcMonthlyInstallment() {
  const tot = Number(document.getElementById('instTotalPrice')?.value) || 0;
  const down = Number(document.getElementById('instDownPayment')?.value) || 0;
  const paid = Number(document.getElementById('instPaidAmount')?.value) || 0;
  const months = Math.max(1, Number(document.getElementById('instMonths')?.value) || 6);
  const errEl = document.getElementById('instFormError');

  let errMsg = '';
  if (down < 0 || paid < 0) errMsg = 'پێشەکی و پارەدان نابێت سالب (نێگەتیڤ) بن';
  else if (tot > 0 && down > tot) errMsg = 'پێشەکی نابێت لە کۆی نرخ زیاتر بێت';
  else if (tot > 0 && down + paid > tot) errMsg = 'کۆی پێشەکی و پارەدان نابێت لە کۆی نرخ زیاتر بێت';

  if (errEl) {
    errEl.textContent = errMsg;
    errEl.style.display = errMsg ? 'block' : 'none';
  }

  const rem = Math.max(0, tot - down);
  const monthly = Math.round(rem / months);

  const prev = document.getElementById('instMonthlyPreview');
  if (prev) prev.textContent = `${monthly.toLocaleString()} د.ع / مانگانە (${months} قیست)`;
}

async function submitInstallmentContract() {
  const editId = (document.getElementById('instEditId')?.value || '').trim();
  const cust = document.getElementById('instCustName')?.value.trim();
  const item = document.getElementById('instItemName')?.value.trim();
  const tot = Number(document.getElementById('instTotalPrice')?.value);
  const down = Number(document.getElementById('instDownPayment')?.value || 0);
  const paid = Number(document.getElementById('instPaidAmount')?.value || 0);
  const months = Number(document.getElementById('instMonths')?.value || 6);
  const startDate = document.getElementById('instStartDate')?.value || null;

  if (!cust || !item) {
    showToast('⚠️ تکایە ناوی کڕیار و کاڵا بنووسە', 'warning');
    return;
  }
  if (!Number.isFinite(tot) || tot <= 0) {
    showToast('⚠️ کۆی نرخ دەبێت لە سفر زیاتر بێت', 'error');
    return;
  }
  if (!Number.isFinite(down) || down < 0 || !Number.isFinite(paid) || paid < 0) {
    showToast('⚠️ پێشەکی و پارەدان نابێت سالب (نێگەتیڤ) بن', 'error');
    return;
  }
  if (down > tot) {
    showToast('⚠️ پێشەکی نابێت لە کۆی نرخ زیاتر بێت', 'error');
    return;
  }
  if (down + paid > tot) {
    showToast('⚠️ کۆی پێشەکی و پارەدان نابێت لە کۆی نرخ زیاتر بێت', 'error');
    return;
  }
  if (!Number.isInteger(months) || months < 1) {
    showToast('⚠️ ژمارەی مانگەکان دروست نییە', 'error');
    return;
  }

  const payload = {
    customer_name: cust,
    item_name: item,
    total_price: tot,
    down_payment: down,
    paid_amount: paid,
    months,
    start_date: startDate
  };

  let savedToDb = false;
  try {
    const url = editId ? `/api/pos/installments/${editId}` : '/api/pos/installments';
    const method = editId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success) {
      savedToDb = true;
    } else if (res.status >= 400 && res.status < 500) {
      showToast(json.message || 'داتای گرێبەست دروست نییە', 'error');
      return;
    }
  } catch (e) {}

  if (!savedToDb) {
    const monthly = Math.round((tot - down) / months);
    const contracts = getPOSStorage('installment_contracts', []);
    if (editId) {
      const idx = contracts.findIndex(c => String(c.id) === String(editId));
      if (idx !== -1) {
        contracts[idx] = { ...contracts[idx], customer: cust, item, total: tot, down, paid, months, monthly, start_date: startDate };
      }
    } else {
      contracts.unshift({ id: Date.now(), customer: cust, item, total: tot, down, paid, months, monthly, start_date: startDate });
    }
    setPOSStorage('installment_contracts', contracts);
  }

  closeModal('posAddInstallmentModal');
  showToast(editId ? '✅ گرێبەستی قیست نوێکرایەوە' : '✅ گرێبەستی قیست بە سەرکەوتوویی تۆمارکرا', 'success');
  await loadInstallmentDashboard();
}

let cachedInstallmentReportRows = [];

function classifyInstallmentReportRow(c, alertDateMap, todayYmd) {
  const norm = normalizeInstallmentContract(c);
  const key = String(norm.customer || '').trim().toLowerCase();
  const nextDueDate = norm.remaining <= 0
    ? '—'
    : (norm.start_date || alertDateMap[key] || todayYmd);

  let statusKey = 'active';
  let statusLabel = 'چالاکە';
  let badgeClass = 'badge-success';

  if (norm.invalidReasons.length > 0) {
    statusKey = 'invalid';
    statusLabel = 'پێویستی بە چاککردنە';
    badgeClass = 'badge-danger';
  } else if (norm.remaining <= 0) {
    statusKey = 'finished';
    statusLabel = 'تەواوبووە';
    badgeClass = 'badge-info';
  } else if (nextDueDate !== '—' && diffDaysFromBaghdadToday(nextDueDate, todayYmd) < 0) {
    statusKey = 'overdue';
    statusLabel = 'دواکەوتووە';
    badgeClass = 'badge-danger';
  }

  return {
    ...norm,
    nextDueDate,
    statusKey,
    statusLabel,
    badgeClass
  };
}

async function loadInstallmentReport() {
  const tbody = document.getElementById('installmentReportTableBody');
  if (!tbody) return;

  let rawContracts = [];
  try {
    const res = await fetch('/api/pos/installments');
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success && Array.isArray(json.data)) {
      rawContracts = json.data;
    }
  } catch (e) {}

  if (!rawContracts.length) {
    rawContracts = getPOSStorage('installment_contracts', []);
  }

  const alerts = getPOSStorage('installment_alerts', []);
  const alertDateMap = {};
  alerts.forEach(a => {
    const k = String(a.customer || '').trim().toLowerCase();
    if (k && a.date) alertDateMap[k] = String(a.date).slice(0, 10);
  });

  // Merge any alert-only customers so Dashboard, Alerts, and Report match
  const seenCustomers = new Set(rawContracts.map(c => String(c.customer_name || c.customer || '').trim().toLowerCase()));
  const merged = [...rawContracts];
  alerts.forEach(a => {
    const k = String(a.customer || '').trim().toLowerCase();
    if (k && !seenCustomers.has(k)) {
      seenCustomers.add(k);
      merged.push({
        id: `alert_${a.id || k}`,
        customer_name: a.customer,
        phone: a.phone || '',
        item_name: 'قیستی تۆمارکراو',
        total_price: Number(a.amount) || 0,
        down_payment: 0,
        paid_amount: 0,
        months: 1,
        monthly_amount: Number(a.amount) || 0,
        start_date: String(a.date || '').slice(0, 10)
      });
    }
  });

  const todayYmd = getBaghdadTodayYMD();
  cachedInstallmentReportRows = merged.map(c => classifyInstallmentReportRow(c, alertDateMap, todayYmd));
  renderInstallmentReportTable();
}

function getFilteredInstallmentReportRows() {
  const statusFilter = document.getElementById('instReportStatusFilter')?.value || 'all';
  const q = (document.getElementById('instReportSearch')?.value || '').trim().toLowerCase();

  return cachedInstallmentReportRows.filter(r => {
    if (statusFilter !== 'all' && r.statusKey !== statusFilter) return false;
    if (q) {
      const matchCust = String(r.customer || '').toLowerCase().includes(q);
      const matchItem = String(r.item || '').toLowerCase().includes(q);
      if (!matchCust && !matchItem) return false;
    }
    return true;
  });
}

function renderInstallmentReportTable() {
  const tbody = document.getElementById('installmentReportTableBody');
  const tfoot = document.getElementById('installmentReportTableFoot');
  if (!tbody) return;

  const list = getFilteredInstallmentReportRows();
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--ds-muted)">هیچ گرێبەستێک نەدۆزرایەوە</td></tr>';
    if (tfoot) tfoot.innerHTML = '';
    return;
  }

  let sumTotal = 0;
  let sumCollected = 0;
  let sumRemaining = 0;

  tbody.innerHTML = list.map(c => {
    const safeTotal = Math.max(0, c.total);
    const safeCollected = Math.max(0, Math.min(safeTotal, c.collected));
    const safeRemaining = Math.max(0, c.remaining);
    sumTotal += safeTotal;
    sumCollected += safeCollected;
    sumRemaining += safeRemaining;

    return `
      <tr>
        <td>
          <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px;min-height:28px;font-weight:800;color:var(--ds-primary)" onclick="openInstallmentPaymentHistory('${c.id}')">
            ${escapeHtml(c.customer)}
          </button>
        </td>
        <td class="tabular-nums">${safeTotal.toLocaleString()} د.ع</td>
        <td class="tabular-nums" style="color:var(--ds-success);font-weight:700">${safeCollected.toLocaleString()} د.ع</td>
        <td class="tabular-nums" style="color:${safeRemaining > 0 ? 'var(--ds-danger)' : 'var(--ds-success)'};font-weight:800">${safeRemaining.toLocaleString()} د.ع</td>
        <td class="tabular-nums">${Math.max(0, c.monthly).toLocaleString()} د.ع (مانگانە)</td>
        <td class="tabular-nums">${escapeHtml(c.nextDueDate)}</td>
        <td><span class="badge ${c.badgeClass}">${escapeHtml(c.statusLabel)}</span></td>
      </tr>
    `;
  }).join('');

  if (tfoot) {
    tfoot.innerHTML = `
      <tr style="background:var(--ds-raised);font-weight:800">
        <td>کۆی گشتی (${list.length})</td>
        <td class="tabular-nums">${sumTotal.toLocaleString()} د.ع</td>
        <td class="tabular-nums" style="color:var(--ds-success)">${sumCollected.toLocaleString()} د.ع</td>
        <td class="tabular-nums" style="color:var(--ds-danger)">${sumRemaining.toLocaleString()} د.ع</td>
        <td colspan="3"></td>
      </tr>
    `;
  }
}

function openInstallmentPaymentHistory(id) {
  const c = cachedInstallmentReportRows.find(x => String(x.id) === String(id));
  if (!c) return;
  const titleEl = document.getElementById('instHistoryModalTitle');
  const summaryEl = document.getElementById('instHistorySummary');
  const bodyEl = document.getElementById('instHistoryBody');

  if (titleEl) titleEl.textContent = `مێژووی پارەدان — ${c.customer}`;
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="ds-state-title">${escapeHtml(c.item || '')}</div>
      <div class="ds-state-desc tabular-nums">کۆی گرێبەست: ${Math.max(0, c.total).toLocaleString()} د.ع • وەرگیراو: ${Math.max(0, c.collected).toLocaleString()} د.ع • ماوە: <strong>${Math.max(0, c.remaining).toLocaleString()} د.ع</strong></div>
    `;
  }
  if (bodyEl) {
    const entries = [];
    if (c.down > 0) entries.push({ date: c.start_date || '—', type: 'پێشەکی (Down Payment)', amount: c.down });
    if (c.paid > 0) entries.push({ date: getBaghdadTodayYMD(), type: 'پارەدانی قیستەکان', amount: c.paid });
    bodyEl.innerHTML = entries.length
      ? entries.map(e => `<tr><td class="tabular-nums">${escapeHtml(e.date)}</td><td>${escapeHtml(e.type)}</td><td class="tabular-nums" style="color:var(--ds-success);font-weight:700">${Number(e.amount).toLocaleString()} د.ع</td></tr>`).join('')
      : '<tr><td colspan="3" style="text-align:center;padding:18px;color:var(--ds-muted)">هیچ پارەدانێک تۆمار نەکراوە</td></tr>';
  }
  openModal('instPaymentHistoryModal');
}

function printInstallmentReport() {
  const list = getFilteredInstallmentReportRows();
  if (!list.length) {
    showToast('هیچ داتایەک نییە بۆ چاپکردن', 'warning');
    return;
  }
  const statusSelect = document.getElementById('instReportStatusFilter');
  const filterLabel = statusSelect ? statusSelect.options[statusSelect.selectedIndex].text : 'هەمووی';
  let sumTotal = 0, sumCollected = 0, sumRemaining = 0;

  const rowsHtml = list.map((c, idx) => {
    const safeTotal = Math.max(0, c.total);
    const safeCollected = Math.max(0, Math.min(safeTotal, c.collected));
    const safeRemaining = Math.max(0, c.remaining);
    sumTotal += safeTotal;
    sumCollected += safeCollected;
    sumRemaining += safeRemaining;
    return `
      <tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(c.customer)}</td>
        <td>${safeTotal.toLocaleString()} د.ع</td>
        <td>${safeCollected.toLocaleString()} د.ع</td>
        <td>${safeRemaining.toLocaleString()} د.ع</td>
        <td>${Math.max(0, c.monthly).toLocaleString()} د.ع</td>
        <td>${escapeHtml(c.nextDueDate)}</td>
        <td>${escapeHtml(c.statusLabel)}</td>
      </tr>
    `;
  }).join('');

  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">Auto Part</div>
        <div class="a4-invoice-title">ڕاپۆرتی گشتی قیستەکان (${escapeHtml(filterLabel)})</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>بەرواری چاپ:</strong> ${getBaghdadTodayYMD()}</div>
        <div><strong>ژمارەی گرێبەست:</strong> ${list.length}</div>
      </div>
      <table class="a4-invoice-table">
        <thead>
          <tr><th>#</th><th>کڕیار</th><th>کۆی گرێبەست</th><th>وەرگیراو</th><th>ماوە</th><th>قیستی مانگانە</th><th>بەرواری داهاتوو</th><th>دۆخ</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr style="font-weight:800;background:#f1f5f9">
            <td colspan="2">کۆی گشتی</td>
            <td>${sumTotal.toLocaleString()} د.ع</td>
            <td>${sumCollected.toLocaleString()} د.ع</td>
            <td>${sumRemaining.toLocaleString()} د.ع</td>
            <td colspan="3"></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}

// =============================================================
// 13. قاسە (Safe & Cash Register)
// =============================================================
let _cachedSafeBalanceIqd = 0;
let _cachedSafeBalanceUsd = 0;

function toBaghdadYMD(raw) {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    const s = String(raw).trim();
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '';
  }
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Baghdad',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(d);
  } catch (e) {
    return d.toISOString().slice(0, 10);
  }
}

function buildSafeMovements({
  sales = [],
  customerPayments = [],
  installments = [],
  expenses = [],
  purchases = [],
  supplierPayments = [],
  transfers = []
} = {}) {
  const seen = new Set();
  const movements = [];

  const pushUnique = (source, rawId, entry) => {
    const key = `${source}:${rawId}`;
    if (seen.has(key)) return;
    seen.add(key);
    const iqd = Math.max(0, Number(entry.amount_iqd) || 0);
    const usd = Math.max(0, Number(entry.amount_usd) || 0);
    if (iqd <= 0 && usd <= 0) return;
    const rawDate = entry.date || '';
    const ymd = toBaghdadYMD(rawDate);
    movements.push({
      id: key,
      source,
      date: rawDate,
      ymd,
      displayDate: rawDate ? formatBaghdadActivity(rawDate) : '—',
      direction: entry.direction === 'out' ? 'out' : 'in',
      label: entry.label || '',
      amount_iqd: iqd,
      amount_usd: usd,
      user: entry.user || 'Admin',
      notes: entry.notes || '-'
    });
  };

  sales.forEach((s, i) => {
    const paid = Number(s.paid_amount !== undefined ? s.paid_amount : s.total_price) || 0;
    const isUsd = String(s.currency || '').toUpperCase() === 'USD';
    pushUnique('sale', s.id || i, {
      date: s.sale_date || s.created_at,
      direction: 'in',
      label: 'فرۆشتن (+)',
      amount_iqd: isUsd ? 0 : paid,
      amount_usd: isUsd ? paid : 0,
      user: s.cashier_name || 'Admin',
      notes: s.customer_name ? `فرۆشتن - ${s.customer_name}` : `وەسڵی #${s.id || i}`
    });
  });

  customerPayments.forEach((cp, i) => {
    pushUnique('cust_pay', cp.id || i, {
      date: cp.paid_at || cp.date || cp.created_at,
      direction: 'in',
      label: 'وەرگرتنەوەی قەرز (+)',
      amount_iqd: Number(cp.amount_iqd ?? cp.amount) || 0,
      amount_usd: Number(cp.amount_usd) || 0,
      user: cp.user || 'Admin',
      notes: cp.notes || cp.customer_name || 'دانەوەی قەرزی کڕیار'
    });
  });

  installments.forEach((inst, i) => {
    const down = Number(inst.down_payment ?? inst.down) || 0;
    const paid = Number(inst.paid_amount ?? inst.paid) || 0;
    const totalIn = down + paid;
    pushUnique('inst', inst.id || i, {
      date: inst.created_at || inst.start_date,
      direction: 'in',
      label: 'پارەدانی قیست (+)',
      amount_iqd: totalIn,
      amount_usd: 0,
      user: 'Admin',
      notes: `${inst.customer_name || inst.customer || ''} — ${inst.item_name || inst.item || ''}`.trim()
    });
  });

  expenses.forEach((e, i) => {
    pushUnique('exp', e.id || i, {
      date: e.spent_at || e.expense_date || e.date || e.created_at,
      direction: 'out',
      label: 'خەرجی (-)',
      amount_iqd: Number(e.amount_iqd ?? e.amount) || 0,
      amount_usd: Number(e.amount_usd) || 0,
      user: e.user_name || 'Admin',
      notes: e.note || e.notes || e.description || e.category || 'مەسروفات'
    });
  });

  purchases.forEach((p, i) => {
    if (p.status === 'cancelled') return;
    const paid = Number(p.paid_amount) || 0;
    if (paid <= 0) return;
    pushUnique('purch', p.id || i, {
      date: p.purchased_at || p.purchase_date || p.created_at,
      direction: 'out',
      label: 'پارەدانی کڕین (-)',
      amount_iqd: paid,
      amount_usd: 0,
      user: 'Admin',
      notes: p.supplier_name ? `وەسڵی #PUR-${p.id} (${p.supplier_name})` : `وەسڵی #PUR-${p.id}`
    });
  });

  supplierPayments.forEach((sp, i) => {
    if (sp.purchase_id) return;
    pushUnique('sup_pay', sp.id || i, {
      date: sp.paid_at || sp.date || sp.created_at,
      direction: 'out',
      label: 'پارەدانی کۆمپانیا (-)',
      amount_iqd: Number(sp.amount_iqd ?? sp.amount) || 0,
      amount_usd: Number(sp.amount_usd) || 0,
      user: 'Admin',
      notes: sp.notes || 'دانەوەی قەرزی کۆمپانیا'
    });
  });

  transfers.forEach((t, i) => {
    const isIn = t.type === 'in';
    pushUnique('transfer', t.id || i, {
      date: t.date || t.created_at,
      direction: isIn ? 'in' : 'out',
      label: isIn ? 'داخڵکردن (+)' : 'ڕاکێشان (-)',
      amount_iqd: Number(t.amount_iqd) || 0,
      amount_usd: Number(t.amount_usd) || 0,
      user: t.user || 'Admin',
      notes: t.notes || (isIn ? 'داخڵکردنی کاش' : 'ڕاکێشانی کاش')
    });
  });

  movements.sort((a, b) => (String(b.date || '') > String(a.date || '') ? 1 : -1));
  return movements;
}

function summarizeSafeMovements(movements, todayYmd = getBaghdadTodayYMD()) {
  let balanceIqd = 0;
  let balanceUsd = 0;
  let todayInIqd = 0;
  let todayInUsd = 0;
  let todayOutIqd = 0;
  let todayOutUsd = 0;

  movements.forEach(m => {
    const sign = m.direction === 'in' ? 1 : -1;
    balanceIqd += sign * m.amount_iqd;
    balanceUsd += sign * m.amount_usd;

    if (m.ymd === todayYmd) {
      if (m.direction === 'in') {
        todayInIqd += m.amount_iqd;
        todayInUsd += m.amount_usd;
      } else {
        todayOutIqd += m.amount_iqd;
        todayOutUsd += m.amount_usd;
      }
    }
  });

  return {
    balanceIqd,
    balanceUsd,
    todayInIqd,
    todayInUsd,
    todayOutIqd,
    todayOutUsd,
    todayNetIqd: todayInIqd - todayOutIqd,
    todayNetUsd: todayInUsd - todayOutUsd
  };
}

async function fetchAllSafeMovements() {
  const [salesRes, expRes, instRes, purchRes, cashRes] = await Promise.all([
    fetch('/api/sales?limit=1000').then(r => r.json()).catch(() => null),
    fetch('/api/pos/expenses').then(r => r.json()).catch(() => null),
    fetch('/api/pos/installments').then(r => r.json()).catch(() => null),
    fetch('/api/pos/purchases').then(r => r.json()).catch(() => null),
    fetch('/api/pos/cash-movements').then(r => r.json()).catch(() => null)
  ]);

  const sales = (salesRes && salesRes.success && Array.isArray(salesRes.data))
    ? salesRes.data
    : getPOSStorage('sales', cachedInvoicesList);
  const expenses = (expRes && expRes.success && Array.isArray(expRes.data))
    ? expRes.data
    : getPOSStorage('pos_expenses', []);
  const installments = (instRes && instRes.success && Array.isArray(instRes.data))
    ? instRes.data
    : getPOSStorage('installment_contracts', []);
  const purchases = (purchRes && purchRes.success && Array.isArray(purchRes.data))
    ? purchRes.data
    : getPOSStorage('pos_purchases', []);

  const customerPayments = getPOSStorage('customer_payments', []);
  const supplierPayments = getPOSStorage('supplier_payments', []);
  const transfers = [...getPOSStorage('safe_transfers', [])];
  if (cashRes && cashRes.success && Array.isArray(cashRes.data)) {
    cashRes.data.forEach(cm => {
      if (cm.movement_type === 'deposit' || cm.movement_type === 'withdrawal') {
        transfers.push({
          id: `db_${cm.id}`,
          type: cm.direction === 'in' ? 'in' : 'out',
          amount_iqd: Number(cm.amount_iqd) || 0,
          amount_usd: Number(cm.amount_usd) || 0,
          date: cm.created_at,
          user: cm.created_by || 'Admin',
          notes: cm.notes
        });
      }
    });
  }

  return buildSafeMovements({
    sales,
    customerPayments,
    installments,
    expenses,
    purchases,
    supplierPayments,
    transfers
  });
}

async function loadSafePage() {
  const movements = await fetchAllSafeMovements();

  const stats = summarizeSafeMovements(movements, getBaghdadTodayYMD());
  _cachedSafeBalanceIqd = stats.balanceIqd;
  _cachedSafeBalanceUsd = stats.balanceUsd;

  const fmtPair = (iqd, usd, prefix = '') => {
    const iqdStr = `${prefix}${Math.round(iqd).toLocaleString()} د.ع`;
    return Math.abs(usd) > 0.004 ? `${iqdStr} • ${prefix}$${usd.toFixed(2)}` : iqdStr;
  };

  if (document.getElementById('safeViewBalanceIqd')) {
    document.getElementById('safeViewBalanceIqd').textContent = `${Math.round(stats.balanceIqd).toLocaleString()} د.ع`;
  }
  if (document.getElementById('safeViewBalanceUsd')) {
    document.getElementById('safeViewBalanceUsd').textContent = `$ ${stats.balanceUsd.toFixed(2)}`;
  }
  if (document.getElementById('safeTodayInflow')) {
    document.getElementById('safeTodayInflow').textContent = fmtPair(stats.todayInIqd, stats.todayInUsd, '+');
  }
  if (document.getElementById('safeTodayOutflow')) {
    document.getElementById('safeTodayOutflow').textContent = fmtPair(stats.todayOutIqd, stats.todayOutUsd, '-');
  }
  if (document.getElementById('safeTodayNet')) {
    document.getElementById('safeTodayNet').textContent = fmtPair(stats.todayNetIqd, stats.todayNetUsd);
  }

  renderSafeLedgerTable(movements);
}

function openSafeTransferModal(type) {
  const titleEl = document.getElementById('posSafeTransferTitle');
  const typeInp = document.getElementById('posSafeTransferType');
  if (typeInp) typeInp.value = type;
  if (document.getElementById('posSafeTransferIqd')) document.getElementById('posSafeTransferIqd').value = '';
  if (document.getElementById('posSafeTransferUsd')) document.getElementById('posSafeTransferUsd').value = '';
  if (document.getElementById('posSafeTransferNotes')) document.getElementById('posSafeTransferNotes').value = '';
  if (titleEl) titleEl.textContent = type === 'in' ? '➕ داخڵکردنی کاش بۆ ناو قاسە' : '➖ ڕاکێشانی کاش لە قاسە';
  openModal('posSafeTransferModal');
}

function submitSafeTransfer() {
  const type = document.getElementById('posSafeTransferType')?.value || 'in';
  const iqd = Number(document.getElementById('posSafeTransferIqd')?.value) || 0;
  const usd = Number(document.getElementById('posSafeTransferUsd')?.value) || 0;
  const notes = document.getElementById('posSafeTransferNotes')?.value.trim() || (type === 'in' ? 'تەغزیەی قاسە' : 'ڕاکێشان');

  if (iqd < 0 || usd < 0 || (iqd <= 0 && usd <= 0)) {
    showToast('⚠️ تکایە بڕی پارەی دروست دیاری بکە', 'warning');
    return;
  }

  if (type === 'out') {
    if (iqd > _cachedSafeBalanceIqd) {
      showToast(`⚠️ بڕی ڕاکێشانی دینار (${iqd.toLocaleString()} د.ع) لە باڵانسی قاسە (${Math.round(_cachedSafeBalanceIqd).toLocaleString()} د.ع) زیاترە`, 'error');
      return;
    }
    if (usd > _cachedSafeBalanceUsd) {
      showToast(`⚠️ بڕی ڕاکێشانی دۆلار ($${usd.toFixed(2)}) لە باڵانسی قاسە ($${_cachedSafeBalanceUsd.toFixed(2)}) زیاترە`, 'error');
      return;
    }
  }

  let user = 'Admin';
  try {
    const u = JSON.parse(localStorage.getItem('autopart_auth_user') || '{}');
    user = u.fullName || u.username || 'Admin';
  } catch (e) {}

  const transfers = getPOSStorage('safe_transfers', []);
  transfers.unshift({
    id: Date.now(),
    date: new Date().toISOString(),
    type,
    amount_iqd: iqd,
    amount_usd: usd,
    user,
    notes
  });
  setPOSStorage('safe_transfers', transfers);

  closeModal('posSafeTransferModal');
  showToast('💾 جوڵەی قاسە بە سەرکەوتوویی تۆمارکرا', 'success');
  loadSafePage();
}

function renderSafeLedgerTable(movements) {
  const tbody = document.getElementById('safeLedgerTableBody');
  if (!tbody) return;

  if (!movements || movements.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--ds-muted)">هیچ جوڵەیەک تۆمارنەکراوە</td></tr>';
    return;
  }

  tbody.innerHTML = movements.map(m => `
    <tr>
      <td class="tabular-nums">${escapeHtml(m.displayDate)}</td>
      <td><span class="badge ${m.direction === 'in' ? 'badge-success' : 'badge-danger'}">${escapeHtml(m.label)}</span></td>
      <td class="tabular-nums" style="color:${m.direction === 'in' ? 'var(--ds-success)' : 'var(--ds-danger)'};font-weight:800">${m.amount_iqd > 0 ? `${m.amount_iqd.toLocaleString()} د.ع` : '—'}</td>
      <td class="tabular-nums" style="color:${m.direction === 'in' ? 'var(--ds-success)' : 'var(--ds-danger)'};font-weight:800">${m.amount_usd > 0 ? `$ ${m.amount_usd.toFixed(2)}` : '—'}</td>
      <td><strong>${escapeHtml(m.user || 'Admin')}</strong></td>
      <td>${escapeHtml(m.notes || '-')}</td>
    </tr>
  `).join('');
}

// =============================================================
// 14. قازانجەکان (Profits & Margins)
// =============================================================
let _cachedProfitsData = { products: [], sales: [], expenses: [] };
let _lastProfitsSummary = null;

function setProfitsPreset(preset) {
  const today = getBaghdadTodayYMD();
  const fromEl = document.getElementById('profitsDateFrom');
  const toEl = document.getElementById('profitsDateTo');
  if (!fromEl || !toEl) return;

  if (preset === 'all') {
    fromEl.value = '';
    toEl.value = '';
  } else if (preset === 'today') {
    fromEl.value = today;
    toEl.value = today;
  } else if (preset === 'month') {
    fromEl.value = today.slice(0, 7) + '-01';
    toEl.value = today;
  } else if (preset === 'year') {
    fromEl.value = today.slice(0, 4) + '-01-01';
    toEl.value = today;
  }
  renderProfitsReport();
}

function isSuspiciousCost(buy, sell) {
  if (!Number.isFinite(buy) || buy <= 0) return 'نرخی کڕین سفرە یان نییە';
  if (Number.isFinite(sell) && sell > 0) {
    if (buy > sell) return 'نرخی کڕین لە نرخی فرۆشتن زیاترە';
    if (buy < sell * 0.1) return 'نرخی کڕین زۆر کەمە (<10% لە فرۆشتن)';
  }
  return '';
}

function computeProfitsData({ products = [], sales = [], returnsList = [], installments = [], expenses = [], fromDate = '', toDate = '' } = {}) {
  const inRange = (raw) => {
    if (!fromDate && !toDate) return true;
    const ymd = toBaghdadYMD(raw);
    if (!ymd) return false;
    if (fromDate && ymd < fromDate) return false;
    if (toDate && ymd > toDate) return false;
    return true;
  };

  const productMap = {};
  products.forEach(p => {
    productMap[String(p.id)] = p;
  });

  const seenSaleIds = new Set();
  const saleById = new Map();
  const filteredSales = [];
  (sales || []).forEach(s => {
    if (!s) return;
    if (String(s.status || '').toLowerCase() === 'cancelled') return;
    if (s.id != null) {
      const sid = String(s.id);
      if (seenSaleIds.has(sid)) return;
      seenSaleIds.add(sid);
      saleById.set(sid, s);
    }
    if (!inRange(s.sale_date || s.created_at || s.date)) return;
    filteredSales.push(s);
  });

  const filteredExpenses = (expenses || []).filter(e => inRange(e.spent_at || e.expense_date || e.date || e.created_at));

  let totalRev = 0;
  let totalCost = 0;
  let totalExp = 0;
  const suspiciousItems = [];
  const seenSuspicious = new Set();

  filteredExpenses.forEach(e => { totalExp += Number(e.amount_iqd ?? e.amount) || 0; });

  const productAgg = {};
  filteredSales.forEach(s => {
    const qty = Math.max(1, Number(s.quantity) || 1);
    const rev = Number(s.total_price) || 0;
    const pid = String(s.product_id || '');
    const prod = productMap[pid];

    // Prefer saved buy_price_iqd on the sale; fall back to current product buy_price_iqd only for legacy rows
    const savedBuy = (s.saved_buy_price_iqd !== null && s.saved_buy_price_iqd !== undefined)
      ? Number(s.saved_buy_price_iqd)
      : (s.buy_price_iqd !== null && s.buy_price_iqd !== undefined ? Number(s.buy_price_iqd) : null);
    const unitBuy = savedBuy !== null ? savedBuy : (prod ? (Number(prod.buy_price_iqd) || 0) : Math.round((rev / qty) * 0.7));
    const unitSell = rev / qty;
    const lineCost = unitBuy * qty;

    totalRev += rev;
    totalCost += lineCost;

    const suspReason = isSuspiciousCost(unitBuy, unitSell);
    if (suspReason && !seenSuspicious.has(`sale_${s.id}`)) {
      seenSuspicious.add(`sale_${s.id}`);
      suspiciousItems.push({
        type: 'sale',
        sale_id: s.id,
        product_id: s.product_id,
        name: s.product_name || s.stock_name || prod?.name || `#${s.product_id}`,
        date: toBaghdadYMD(s.sale_date || s.created_at) || '—',
        buy: unitBuy,
        sell: Math.round(unitSell),
        reason: suspReason
      });
    }

    const key = pid || (s.product_name || 'other');
    if (!productAgg[key]) {
      productAgg[key] = {
        product_id: prod ? prod.id : s.product_id,
        name: s.product_name || prod?.name || s.stock_name || 'کاڵا',
        sold: 0,
        rev: 0,
        cost: 0,
        currentBuy: prod ? (Number(prod.buy_price_iqd) || 0) : unitBuy
      };
    }
    productAgg[key].sold += qty;
    productAgg[key].rev += rev;
    productAgg[key].cost += lineCost;
  });

  // Include installment contracts once (when not already represented in sales)
  const seenInstIds = new Set();
  (installments || []).forEach(inst => {
    if (!inst) return;
    if (String(inst.status || '').toLowerCase() === 'cancelled') return;
    if (inst.id != null) {
      const iid = String(inst.id);
      if (seenInstIds.has(iid)) return;
      seenInstIds.add(iid);
    }
    if (inst.sale_id != null && seenSaleIds.has(String(inst.sale_id))) return;
    if (!inRange(inst.created_at || inst.start_date)) return;
    const rev = Number(inst.total_price ?? inst.total) || 0;
    if (rev <= 0) return;
    const pid = String(inst.product_id || '');
    const prod = productMap[pid];
    const lineCost = prod ? (Number(prod.buy_price_iqd) || 0) : Math.round(rev * 0.7);
    totalRev += rev;
    totalCost += lineCost;
  });

  // Subtract sales returns once from both revenue and COGS
  const seenRetIds = new Set();
  (returnsList || []).forEach(ret => {
    if (!ret) return;
    if (ret.id != null) {
      const rid = String(ret.id);
      if (seenRetIds.has(rid)) return;
      seenRetIds.add(rid);
    }
    const linkedSale = ret.sale_id != null ? saleById.get(String(ret.sale_id)) : null;
    if (linkedSale && String(linkedSale.status || '').toLowerCase() === 'cancelled') return;
    if (!inRange(ret.returned_at || ret.created_at || ret.date)) return;

    const rQty = Math.max(0, Number(ret.quantity) || 0);
    const rAmt = Math.max(0, Number(ret.refund_amount) || 0);
    const pid = String(ret.product_id || linkedSale?.product_id || '');
    const prod = productMap[pid];
    const unitBuy = (linkedSale && linkedSale.saved_buy_price_iqd != null)
      ? Number(linkedSale.saved_buy_price_iqd)
      : (prod ? (Number(prod.buy_price_iqd) || 0) : 0);
    const rCost = unitBuy * rQty;

    totalRev = Math.max(0, totalRev - rAmt);
    totalCost = Math.max(0, totalCost - rCost);
    if (pid && productAgg[pid]) {
      productAgg[pid].sold = Math.max(0, productAgg[pid].sold - rQty);
      productAgg[pid].rev = Math.max(0, productAgg[pid].rev - rAmt);
      productAgg[pid].cost = Math.max(0, productAgg[pid].cost - rCost);
    }
  });

  // Also check current catalog products with suspicious buy prices (e.g. 765)
  products.forEach(p => {
    const b = Number(p.buy_price_iqd) || 0;
    const s = Number(p.sell_price_iqd) || 0;
    const reason = isSuspiciousCost(b, s);
    if (reason && !seenSuspicious.has(`prod_${p.id}`)) {
      seenSuspicious.add(`prod_${p.id}`);
      suspiciousItems.push({
        type: 'product',
        product_id: p.id,
        name: p.name,
        date: 'ئێستا',
        buy: b,
        sell: s,
        reason
      });
    }
  });

  const grossProfit = totalRev - totalCost;
  const netProfit = grossProfit - totalExp;
  const rows = Object.values(productAgg).map(item => {
    const avgBuy = item.sold > 0 ? Math.round(item.cost / item.sold) : 0;
    const avgSell = item.sold > 0 ? Math.round(item.rev / item.sold) : 0;
    const totP = Math.round(item.rev - item.cost);
    const unitP = item.sold > 0 ? Math.round(totP / item.sold) : 0;
    const margin = item.rev > 0 ? ((totP / item.rev) * 100).toFixed(1) : '0.0';
    return { ...item, avgBuy, avgSell, unitP, totP, margin };
  });

  return {
    totalRev: Math.round(totalRev),
    totalCost: Math.round(totalCost),
    grossProfit: Math.round(grossProfit),
    totalExp: Math.round(totalExp),
    netProfit: Math.round(netProfit),
    rows,
    suspiciousItems
  };
}

async function fetchSharedFinancialSources() {
  const [prodRes, salesRes, returnsRes, expRes, instRes] = await Promise.all([
    apiCall('/products?limit=10000').catch(() => null),
    fetch('/api/sales?limit=1000').then(r => r.json()).catch(() => null),
    fetch('/api/pos/returns').then(r => r.json()).catch(() => null),
    fetch('/api/pos/expenses').then(r => r.json()).catch(() => null),
    fetch('/api/pos/installments').then(r => r.json()).catch(() => null)
  ]);

  const products = (prodRes && prodRes.success && Array.isArray(prodRes.data))
    ? prodRes.data
    : getPOSStorage('products', INITIAL_PRODUCTS);
  const sales = (salesRes && salesRes.success && Array.isArray(salesRes.data))
    ? salesRes.data
    : getPOSStorage('sales', []);
  const returnsList = (returnsRes && returnsRes.success && Array.isArray(returnsRes.data))
    ? returnsRes.data
    : [];
  const expenses = (expRes && expRes.success && Array.isArray(expRes.data))
    ? expRes.data
    : getPOSStorage('pos_expenses', []);
  const installments = (instRes && instRes.success && Array.isArray(instRes.data))
    ? instRes.data
    : getPOSStorage('installment_contracts', []);

  return { products, sales, returnsList, expenses, installments };
}

async function loadProfitsReport() {
  _cachedProfitsData = await fetchSharedFinancialSources();
  renderProfitsReport();
}

function renderProfitsReport() {
  const fromDate = document.getElementById('profitsDateFrom')?.value || '';
  const toDate = document.getElementById('profitsDateTo')?.value || '';

  const summary = computeProfitsData({
    ..._cachedProfitsData,
    fromDate,
    toDate
  });
  _lastProfitsSummary = summary;

  if (document.getElementById('profTotalRevenue')) document.getElementById('profTotalRevenue').textContent = `${summary.totalRev.toLocaleString()} د.ع`;
  if (document.getElementById('profTotalCost')) document.getElementById('profTotalCost').textContent = `${summary.totalCost.toLocaleString()} د.ع`;
  if (document.getElementById('profGrossProfit')) {
    const gEl = document.getElementById('profGrossProfit');
    gEl.textContent = `${summary.grossProfit >= 0 ? '+' : '-'}${Math.abs(summary.grossProfit).toLocaleString()} د.ع`;
    gEl.style.color = summary.grossProfit >= 0 ? 'var(--ds-success)' : 'var(--ds-danger)';
  }
  if (document.getElementById('profTotalExpenses')) document.getElementById('profTotalExpenses').textContent = `-${summary.totalExp.toLocaleString()} د.ع`;

  const netEl = document.getElementById('profNetProfit');
  const netBox = document.getElementById('profNetProfitBox');
  const netLabel = document.getElementById('profNetProfitLabel');
  if (netEl) {
    if (summary.netProfit < 0) {
      netEl.textContent = `-${Math.abs(summary.netProfit).toLocaleString()} د.ع (زیان)`;
      netEl.style.color = 'var(--ds-danger)';
      if (netLabel) netLabel.textContent = 'زیانی سافی';
      if (netBox) { netBox.classList.remove('green'); netBox.classList.add('red'); }
    } else {
      netEl.textContent = `+${summary.netProfit.toLocaleString()} د.ع`;
      netEl.style.color = 'var(--ds-success)';
      if (netLabel) netLabel.textContent = 'قازانجی سافی (سود)';
      if (netBox) { netBox.classList.remove('red'); netBox.classList.add('green'); }
    }
  }

  // Suspicious cost alert list (read-only notice + quick fix button for product buy price)
  const suspBox = document.getElementById('profSuspiciousBox');
  const suspList = document.getElementById('profSuspiciousList');
  if (suspBox && suspList) {
    if (summary.suspiciousItems.length > 0) {
      suspBox.style.display = 'flex';
      suspList.innerHTML = summary.suspiciousItems.slice(0, 10).map(item => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:8px 10px;border-radius:8px;background:var(--ds-card);border:1px solid var(--ds-border)">
          <div>
            <strong>${escapeHtml(item.name)}</strong> ${item.type === 'sale' ? `(وەسڵی #${item.sale_id} • ${item.date})` : '(نرخی ئێستای کاڵا)'}
            <small class="tabular-nums" style="display:block;color:var(--ds-danger)">کڕین: ${Number(item.buy).toLocaleString()} د.ع • فرۆشتن: ${Number(item.sell).toLocaleString()} د.ع — ${escapeHtml(item.reason)}</small>
          </div>
          ${item.product_id ? `<button type="button" class="btn btn-secondary btn-sm" onclick="openFixProductBuyPriceModal(${Number(item.product_id)})"><i data-lucide="edit-3"></i> <span>چاککردنی نرخی کڕین</span></button>` : ''}
        </div>
      `).join('');
    } else {
      suspBox.style.display = 'none';
      suspList.innerHTML = '';
    }
  }

  const tbody = document.getElementById('profitsProductTableBody');
  if (tbody) {
    if (summary.rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--ds-muted)">هیچ فرۆشتنێک لەم ماوەیەدا نییە</td></tr>';
    } else {
      tbody.innerHTML = summary.rows.map(item => {
        const isLoss = item.totP < 0;
        const pColor = isLoss ? 'var(--ds-danger)' : 'var(--ds-success)';
        return `
          <tr>
            <td><strong>${escapeHtml(item.name)}</strong></td>
            <td class="tabular-nums">${item.sold} دانە</td>
            <td class="tabular-nums">${item.avgBuy.toLocaleString()} د.ع</td>
            <td class="tabular-nums">${item.avgSell.toLocaleString()} د.ع</td>
            <td class="tabular-nums" style="color:${pColor};font-weight:700">${item.unitP >= 0 ? '+' : ''}${item.unitP.toLocaleString()} د.ع</td>
            <td class="tabular-nums" style="color:${pColor};font-weight:800">${item.totP >= 0 ? '+' : ''}${item.totP.toLocaleString()} د.ع${isLoss ? ' (زیان)' : ''}</td>
            <td class="tabular-nums">${item.margin}%</td>
            <td>
              ${item.product_id ? `<button type="button" class="btn btn-secondary btn-icon btn-sm" onclick="openFixProductBuyPriceModal(${Number(item.product_id)})" title="چاککردنی نرخی کڕین"><i data-lucide="edit-3"></i></button>` : '—'}
            </td>
          </tr>
        `;
      }).join('');
    }
  }
}

function openFixProductBuyPriceModal(productId) {
  const prod = (_cachedProfitsData.products || []).find(p => Number(p.id) === Number(productId));
  if (!prod) return;
  document.getElementById('fixBuyProdId').value = prod.id;
  document.getElementById('fixBuyProdName').textContent = `${prod.name} (فرۆشتن: ${Number(prod.sell_price_iqd || 0).toLocaleString()} د.ع)`;
  document.getElementById('fixBuyProdPrice').value = Number(prod.buy_price_iqd) || 0;
  openModal('fixProductBuyPriceModal');
}

async function submitFixProductBuyPrice(event) {
  event.preventDefault();
  const id = Number(document.getElementById('fixBuyProdId').value);
  const newBuy = Number(document.getElementById('fixBuyProdPrice').value);
  if (!id || !Number.isFinite(newBuy) || newBuy < 0) {
    showToast('تکایە نرخێکی دروست بنووسە', 'error');
    return;
  }
  try {
    const prodRes = await apiCall(`/products/${id}`);
    const p = prodRes && prodRes.data;
    if (!p) throw new Error('کاڵا نەدۆزرایەوە');
    await apiCall(`/products/${id}`, 'PUT', {
      ...p,
      buy_price_iqd: newBuy
    });
    showToast('✅ نرخی کڕینی کاڵا نوێکرایەوە', 'success');
    closeModal('fixProductBuyPriceModal');
    await loadProfitsReport();
  } catch (e) {
    showToast(e.message || 'هەڵە لە نوێکردنەوەی نرخی کڕین', 'error');
  }
}

function exportProfitsToExcel() {
  if (!_lastProfitsSummary || !_lastProfitsSummary.rows.length) {
    showToast('هیچ داتایەک نییە بۆ هەناردەکردن', 'warning');
    return;
  }
  if (typeof XLSX === 'undefined') {
    showToast('کتێبخانەی Excel ئامادە نییە', 'error');
    return;
  }
  const sheetRows = _lastProfitsSummary.rows.map(r => ({
    'ناوی بەرهەم': r.name,
    'دانەی فرۆشراو': r.sold,
    'تێکڕای نرخی کڕین (IQD)': r.avgBuy,
    'تێکڕای نرخی فرۆشتن (IQD)': r.avgSell,
    'قازانجی یەک دانە (IQD)': r.unitP,
    'کۆی قازانج (IQD)': r.totP,
    'ڕێژەی قازانج %': r.margin
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  XLSX.utils.book_append_sheet(wb, ws, 'Profits');
  XLSX.writeFile(wb, `autopart_profits_${getBaghdadTodayYMD()}.xlsx`);
}

function printProfitsReport() {
  const s = _lastProfitsSummary;
  if (!s) return;
  const fromDate = document.getElementById('profitsDateFrom')?.value || 'سەرەتا';
  const toDate = document.getElementById('profitsDateTo')?.value || 'ئێستا';
  const rowsHtml = s.rows.map((r, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${escapeHtml(r.name)}</td>
      <td>${r.sold}</td>
      <td>${r.avgBuy.toLocaleString()} د.ع</td>
      <td>${r.avgSell.toLocaleString()} د.ع</td>
      <td>${r.totP.toLocaleString()} د.ع</td>
      <td>${r.margin}%</td>
    </tr>
  `).join('') || '<tr><td colspan="7" style="text-align:center">هیچ داتایەک نییە</td></tr>';

  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">Auto Part</div>
        <div class="a4-invoice-title">ڕاپۆرتی قازانج و زیان</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>ماوە:</strong> ${escapeHtml(fromDate)} تا ${escapeHtml(toDate)}</div>
        <div><strong>بەرواری چاپ:</strong> ${getBaghdadTodayYMD()}</div>
      </div>
      <table class="a4-invoice-table">
        <thead><tr><th>#</th><th>بەرهەم</th><th>دانە</th><th>نرخی کڕین</th><th>نرخی فرۆشتن</th><th>قازانج / زیان</th><th>%</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="a4-invoice-totals">
        <div class="a4-total-row"><span>کۆی فرۆشراو:</span><strong>${s.totalRev.toLocaleString()} د.ع</strong></div>
        <div class="a4-total-row"><span>تێچووی کاڵا:</span><strong>${s.totalCost.toLocaleString()} د.ع</strong></div>
        <div class="a4-total-row"><span>کۆی مەسروفات:</span><strong>-${s.totalExp.toLocaleString()} د.ع</strong></div>
        <div class="a4-total-row a4-total-net"><span>${s.netProfit < 0 ? 'زیانی سافی:' : 'قازانجی سافی:'}</span><strong>${s.netProfit.toLocaleString()} د.ع</strong></div>
      </div>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}

// =============================================================
// 15. کاڵا کەمبووەکان (Low Stock Items)
// =============================================================
let _cachedLowStockItems = [];

function calcSuggestedOrderQty(qty, minStock) {
  const q = Math.max(0, Number(qty) || 0);
  const m = Math.max(1, Number(minStock) || 5);
  return Math.max(1, (m * 2) - q);
}

function setLowStockStatusFilter(status) {
  const sel = document.getElementById('lowStockStatusFilter');
  if (sel) sel.value = status;
  renderLowStockTable();
}

function toggleSelectAllLowStock(checked) {
  document.querySelectorAll('.low-stock-row-check').forEach(cb => {
    cb.checked = Boolean(checked);
  });
}

async function loadLowStockItems() {
  const tbody = document.getElementById('lowStockTableBody');
  if (!tbody) return;

  let lowItems = [];
  try {
    const res = await apiCall('/dashboard/stock-alerts');
    if (res && res.success && Array.isArray(res.data)) {
      lowItems = res.data;
    }
  } catch (e) {}

  if (!lowItems.length) {
    const products = getPOSStorage('products', INITIAL_PRODUCTS);
    lowItems = products.filter(p => (Number(p.quantity) || 0) <= (Number(p.min_stock) || 5));
  }

  _cachedLowStockItems = lowItems;

  const catSel = document.getElementById('lowStockCategoryFilter');
  if (catSel) {
    const prev = catSel.value || 'all';
    const cats = [...new Set(lowItems.map(p => p.category_name || 'پارچە').filter(Boolean))];
    catSel.innerHTML = '<option value="all">هەموو جۆرەکان</option>' +
      cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    catSel.value = cats.includes(prev) ? prev : 'all';
  }

  const outCount = lowItems.filter(p => (Number(p.quantity) || 0) === 0).length;
  const lowCount = lowItems.length - outCount;
  if (document.getElementById('lowStockCountAll')) document.getElementById('lowStockCountAll').textContent = lowItems.length;
  if (document.getElementById('lowStockCountOut')) document.getElementById('lowStockCountOut').textContent = outCount;
  if (document.getElementById('lowStockCountLow')) document.getElementById('lowStockCountLow').textContent = lowCount;

  renderLowStockTable();
}

function renderLowStockTable() {
  const tbody = document.getElementById('lowStockTableBody');
  if (!tbody) return;

  const q = (document.getElementById('lowStockSearchInput')?.value || '').trim().toLowerCase();
  const catFilter = document.getElementById('lowStockCategoryFilter')?.value || 'all';
  const statusFilter = document.getElementById('lowStockStatusFilter')?.value || 'all';

  const filtered = _cachedLowStockItems.filter(p => {
    const qty = Number(p.quantity) || 0;
    if (statusFilter === 'out' && qty > 0) return false;
    if (statusFilter === 'low' && qty <= 0) return false;
    const catName = p.category_name || 'پارچە';
    if (catFilter !== 'all' && catName !== catFilter) return false;
    if (q) {
      const hay = `${p.name || ''} ${p.part_number || ''} ${p.barcode || ''} ${p.last_supplier_name || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--ds-success);font-weight:700">✅ هیچ کاڵایەکی کەمبوو لەم فلتەرەدا نییە</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(p => {
    const qty = Number(p.quantity) || 0;
    const minStock = Number(p.min_stock) || 5;
    const isOut = qty === 0;
    const suggested = calcSuggestedOrderQty(qty, minStock);
    const lastBuy = Number(p.last_buy_price ?? p.buy_price_iqd ?? 0);
    const supName = p.last_supplier_name || 'دیارینەکراوە';

    return `
      <tr data-pid="${p.id}">
        <td><input type="checkbox" class="low-stock-row-check" value="${p.id}"></td>
        <td><strong>${escapeHtml(p.name || '')}</strong></td>
        <td>${escapeHtml(p.category_name || 'پارچە')}</td>
        <td><code>${escapeHtml(p.part_number || '-')}</code></td>
        <td class="tabular-nums" style="color:${isOut ? 'var(--ds-danger)' : 'var(--ds-warning)'};font-weight:800">${qty} / ${minStock}</td>
        <td>${escapeHtml(supName)}</td>
        <td class="tabular-nums">${lastBuy.toLocaleString()} د.ع</td>
        <td>
          <input type="number" id="lowOrderQty_${p.id}" class="pos-filter-input tabular-nums low-stock-order-qty" min="1" value="${suggested}" style="width:82px;min-height:36px">
        </td>
        <td><span class="badge ${isOut ? 'badge-danger' : 'badge-warning'}">${isOut ? 'تەواوبووە' : 'لە کەمیدایە'}</span></td>
        <td>
          <button type="button" class="btn btn-primary btn-sm" onclick="orderLowStockSingle(${Number(p.id)})">
            <i data-lucide="shopping-bag"></i> <span>داواکردنی کڕین</span>
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

async function orderLowStockSingle(productId) {
  const item = _cachedLowStockItems.find(p => Number(p.id) === Number(productId));
  if (!item) return;
  const qty = Math.max(1, Number(document.getElementById(`lowOrderQty_${productId}`)?.value) || calcSuggestedOrderQty(item.quantity, item.min_stock));
  const unitCost = Number(item.last_buy_price ?? item.buy_price_iqd ?? 0);

  if (typeof switchPage === 'function') switchPage('purchases');
  if (typeof loadPurchaseFormData === 'function') await loadPurchaseFormData();

  const supSel = document.getElementById('purchaseSupplier');
  if (supSel && item.last_supplier_id) {
    supSel.value = String(item.last_supplier_id);
  }
  const itemsWrap = document.getElementById('purchaseItems');
  if (itemsWrap) {
    itemsWrap.innerHTML = '';
    if (typeof addPurchaseItemRow === 'function') await addPurchaseItemRow();
    const row = itemsWrap.querySelector('.pos-line-row');
    if (row) {
      const prodSel = row.querySelector('.purchase-product');
      const qtyInp = row.querySelector('.purchase-quantity');
      const costInp = row.querySelector('.purchase-unit-cost');
      if (prodSel) prodSel.value = String(item.id);
      if (qtyInp) qtyInp.value = qty;
      if (costInp) costInp.value = unitCost;
    }
  }
  showToast('فۆڕمی کڕین ئامادەکرا (ستۆک تەنها دوای پاشەکەوت دەگۆڕێت)', 'info');
}

function groupLowStockOrdersBySupplier(items) {
  const groups = new Map();
  items.forEach(item => {
    const supId = item.last_supplier_id ? String(item.last_supplier_id) : 'none';
    const supName = item.last_supplier_name || 'بێ کۆمپانیا';
    const supPhone = item.last_supplier_phone || '';
    if (!groups.has(supId)) {
      groups.set(supId, { supplier_id: supId, supplier_name: supName, supplier_phone: supPhone, items: [] });
    }
    groups.get(supId).items.push(item);
  });
  return Array.from(groups.values());
}

function openLowStockSupplierOrderModal() {
  const selectedIds = Array.from(document.querySelectorAll('.low-stock-row-check:checked')).map(el => String(el.value));
  if (!selectedIds.length) {
    showToast('تکایە سەرەتا کاڵاکان دیاری بکە', 'warning');
    return;
  }

  const selectedItems = _cachedLowStockItems
    .filter(p => selectedIds.includes(String(p.id)))
    .map(p => ({
      ...p,
      order_qty: Math.max(1, Number(document.getElementById(`lowOrderQty_${p.id}`)?.value) || calcSuggestedOrderQty(p.quantity, p.min_stock)),
      last_buy: Number(p.last_buy_price ?? p.buy_price_iqd ?? 0)
    }));

  const groups = groupLowStockOrdersBySupplier(selectedItems);
  const container = document.getElementById('lowStockOrderContainer');
  if (!container) return;

  window._lowStockSupplierOrderGroups = groups;
  container.innerHTML = groups.map((g, idx) => {
    const linesHtml = g.items.map(it =>
      `<tr><td>${escapeHtml(it.name)}</td><td><code>${escapeHtml(it.part_number || '-')}</code></td><td class="tabular-nums"><strong>${it.order_qty}</strong></td><td class="tabular-nums">${it.last_buy.toLocaleString()} د.ع</td></tr>`
    ).join('');
    return `
      <div style="border:1px solid var(--ds-border);border-radius:12px;padding:12px;background:var(--ds-raised)">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <div>
            <strong>${escapeHtml(g.supplier_name)}</strong>
            ${g.supplier_phone ? `<small style="margin-inline-start:8px;color:var(--ds-muted)">${escapeHtml(g.supplier_phone)}</small>` : ''}
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-secondary btn-sm" onclick="printSupplierOrderGroup(${idx})"><i data-lucide="printer"></i> <span>چاپ</span></button>
            <button type="button" class="btn btn-success btn-sm" onclick="sendSupplierOrderWhatsApp(${idx})"><i data-lucide="message-circle"></i> <span>WhatsApp</span></button>
          </div>
        </div>
        <div class="table-container pos-table-wrap">
          <table class="pos-table">
            <thead><tr><th>کاڵا</th><th>کۆدی پارچە</th><th>بڕی داواکراو</th><th>دوایین نرخی کڕین</th></tr></thead>
            <tbody>${linesHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }).join('');

  openModal('lowStockOrderModal');
}

function printSupplierOrderGroup(idx) {
  const g = (window._lowStockSupplierOrderGroups || [])[idx];
  if (!g) return;
  const rowsHtml = g.items.map((it, i) =>
    `<tr><td>${i + 1}</td><td>${escapeHtml(it.name)}</td><td>${escapeHtml(it.part_number || '-')}</td><td>${it.order_qty}</td></tr>`
  ).join('');
  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">Auto Part</div>
        <div class="a4-invoice-title">داواکاری کڕین — ${escapeHtml(g.supplier_name)}</div>
      </div>
      <div class="a4-invoice-meta"><div><strong>بەروار:</strong> ${getBaghdadTodayYMD()}</div></div>
      <table class="a4-invoice-table">
        <thead><tr><th>#</th><th>کاڵا</th><th>کۆدی پارچە</th><th>بڕی داواکراو</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}

function sendSupplierOrderWhatsApp(idx) {
  const g = (window._lowStockSupplierOrderGroups || [])[idx];
  if (!g) return;
  const lines = [
    `سڵاو ${g.supplier_name}، داواکاری کڕینی ئەم کاڵایانەمان هەیە:`,
    ...g.items.map((it, i) => `${i + 1}. ${it.name} (${it.part_number || '-'}) — بڕ: ${it.order_qty}`)
  ];
  const text = encodeURIComponent(lines.join('\n'));
  const cleanPhone = String(g.supplier_phone || '').replace(/[^0-9]/g, '');
  const phoneIntl = cleanPhone.startsWith('07') ? `964${cleanPhone.slice(1)}` : cleanPhone;
  const url = phoneIntl ? `https://wa.me/${phoneIntl}?text=${text}` : `https://wa.me/?text=${text}`;
  window.open(url, '_blank');
}

// =============================================================
// 16. جۆردی فرۆشراوەکان (Sales Audit)
// =============================================================
function computeSalesAuditItems(sales, returnsList, productsList, dateFrom, dateTo) {
  const productCatById = new Map();
  (productsList || []).forEach(p => {
    if (p && p.id != null) {
      productCatById.set(String(p.id), p.category_name || p.category || '');
    }
  });

  const inRange = rawDate => {
    if (!dateFrom && !dateTo) return true;
    const ymd = toBaghdadYMD(rawDate);
    if (!ymd) return false;
    if (dateFrom && ymd < dateFrom) return false;
    if (dateTo && ymd > dateTo) return false;
    return true;
  };

  const saleById = new Map();
  (sales || []).forEach(s => {
    if (s && s.id != null) saleById.set(String(s.id), s);
  });

  const byProduct = new Map();

  (sales || []).forEach(sale => {
    if (!sale) return;
    if (String(sale.status || '').toLowerCase() === 'cancelled') return;
    const rawDate = sale.sale_date || sale.created_at || sale.date || '';
    if (!inRange(rawDate)) return;

    const qty = Number(sale.quantity) || 0;
    const unitPrice = Number(sale.unit_price) || 0;
    const discount = Number(sale.discount) || 0;
    const saleRevenue = sale.total_price !== undefined
      ? (Number(sale.total_price) || 0)
      : Math.max(0, (qty * unitPrice) - discount);
    const paid = sale.paid_amount !== undefined
      ? (Number(sale.paid_amount) || 0)
      : saleRevenue;

    const productName = sale.product_name || sale.stock_name || sale.name || 'بەرهەمی نەناسراو';
    const productCode = sale.part_number || sale.qr_code || '—';
    const category = sale.category_name || sale.category || productCatById.get(String(sale.product_id || '')) || '';
    const key = `${sale.product_id || ''}|${productName}|${productCode}`;
    const current = byProduct.get(key) || {
      productId: sale.product_id != null ? String(sale.product_id) : '',
      name: productName,
      code: productCode,
      category,
      sold: 0,
      revenue: 0,
      paid: 0
    };
    current.sold += qty;
    current.revenue += saleRevenue;
    current.paid += paid;
    if (!current.category && category) current.category = category;
    byProduct.set(key, current);
  });

  (returnsList || []).forEach(ret => {
    if (!ret) return;
    const linkedSale = ret.sale_id != null ? saleById.get(String(ret.sale_id)) : null;
    if (linkedSale && String(linkedSale.status || '').toLowerCase() === 'cancelled') return;
    const rawDate = ret.returned_at || ret.created_at || ret.date || '';
    if (!inRange(rawDate)) return;

    const retQty = Number(ret.quantity) || 0;
    const retAmt = Number(ret.refund_amount) || 0;
    if (retQty <= 0 && retAmt <= 0) return;

    const pid = ret.product_id != null ? String(ret.product_id) : '';
    let targetEntry = null;
    if (pid) {
      for (const entry of byProduct.values()) {
        if (entry.productId === pid) {
          targetEntry = entry;
          break;
        }
      }
    }
    if (targetEntry) {
      targetEntry.sold = Math.max(0, targetEntry.sold - retQty);
      targetEntry.revenue = Math.max(0, targetEntry.revenue - retAmt);
      targetEntry.paid = Math.max(0, targetEntry.paid - retAmt);
    }
  });

  return Array.from(byProduct.values())
    .filter(item => item.sold > 0 || item.revenue > 0)
    .sort((a, b) => b.sold - a.sold)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));
}

function populateSalesAuditCategoryFilter(items) {
  const select = document.getElementById('salesAuditCategoryFilter');
  if (!select) return;
  const current = select.value;
  const categories = Array.from(new Set(
    (items || []).map(it => String(it.category || '').trim()).filter(Boolean)
  )).sort((a, b) => a.localeCompare(b));

  select.innerHTML = '<option value="">هەموو پۆلەکان</option>' +
    categories.map(c => `<option value="${escapeSalesAuditText(c)}">${escapeSalesAuditText(c)}</option>`).join('');
  if (current && categories.includes(current)) {
    select.value = current;
  }
}

function applySalesAuditFilters() {
  const tbody = document.getElementById('salesAuditTableBody');
  const chartCard = document.getElementById('salesAuditChartCard');
  if (!tbody) return;

  const rawItems = window._salesAuditRawItems || [];
  const search = String(document.getElementById('salesAuditSearch')?.value || '').trim().toLowerCase();
  const categoryFilter = String(document.getElementById('salesAuditCategoryFilter')?.value || '').trim();

  const list = rawItems.filter(it => {
    if (categoryFilter && String(it.category || '').trim() !== categoryFilter) return false;
    if (search) {
      const hay = `${it.name || ''} ${it.code || ''} ${it.category || ''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  }).map((it, idx) => ({ ...it, rank: idx + 1 }));

  const totalQty = list.reduce((s, it) => s + (Number(it.sold) || 0), 0);
  const totalRevenue = list.reduce((s, it) => s + (Number(it.revenue) || 0), 0);
  const totalPaid = list.reduce((s, it) => s + (Number(it.paid) || 0), 0);

  document.getElementById('salesAuditTotalQty').textContent = `${totalQty.toLocaleString()} دانە`;
  document.getElementById('salesAuditTotalRevenue').textContent = `${totalRevenue.toLocaleString()} د.ع`;
  document.getElementById('salesAuditTotalPaid').textContent = `${totalPaid.toLocaleString()} د.ع`;

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#64748b">لە ئەم ماوەیەدا فرۆشتن نییە.</td></tr>';
    salesAuditChartItems = [];
    if (chartCard) chartCard.style.display = 'none';
    renderSalesAuditChart([]);
    hideSalesAuditDetails();
    return;
  }

  if (chartCard) chartCard.style.display = '';
  salesAuditChartItems = list;
  renderSalesAuditChart(list);

  tbody.innerHTML = list.map((item, idx) => `
    <tr onmouseenter="if(salesAuditChartItems[${idx}]) showSalesAuditDetails(salesAuditChartItems[${idx}])">
      <td><strong>#${item.rank}</strong></td>
      <td><strong>${escapeSalesAuditText(item.name)}</strong></td>
      <td><code>${escapeSalesAuditText(item.code)}</code></td>
      <td style="font-weight:800;color:#2563eb">${item.sold} دانە</td>
      <td style="font-weight:800;color:#16a34a">${item.revenue.toLocaleString()} د.ع</td>
      <td><span class="pos-badge success">پڕفرۆش</span></td>
    </tr>
  `).join('');
}

function exportSalesAuditToExcel() {
  if (!salesAuditChartItems || salesAuditChartItems.length === 0) {
    showToast('هیچ داتایەک نییە بۆ هەناردەکردن', 'error');
    return;
  }
  if (typeof XLSX === 'undefined') {
    showToast('کتێبخانەی Excel بەردەست نییە', 'error');
    return;
  }
  const sheetRows = salesAuditChartItems.map(it => ({
    'ڕیزبەندی': it.rank,
    'ناوی بەرهەم': it.name,
    'کۆدی پارچە': it.code,
    'پۆل': it.category || '—',
    'کۆی دانەی فرۆشراو': it.sold,
    'کۆی نرخی فرۆشراو (IQD)': it.revenue
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  XLSX.utils.book_append_sheet(wb, ws, 'SoldItems');
  XLSX.writeFile(wb, `autopart_sold_items_${getBaghdadTodayYMD()}.xlsx`);
}

async function loadSalesAudit() {
  const tbody = document.getElementById('salesAuditTableBody');
  const chartCard = document.getElementById('salesAuditChartCard');
  if (!tbody) return;

  initSalesAuditDates();
  const dateFrom = document.getElementById('salesAuditDateFrom')?.value || '';
  const dateTo = document.getElementById('salesAuditDateTo')?.value || '';

  if (dateFrom && dateTo && dateFrom > dateTo) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#dc2626">بەرواری دەستپێک دەبێت پێش بەرواری کۆتایی بێت.</td></tr>';
    document.getElementById('salesAuditTotalQty').textContent = '0 دانە';
    document.getElementById('salesAuditTotalRevenue').textContent = '0 د.ع';
    document.getElementById('salesAuditTotalPaid').textContent = '0 د.ع';
    window._salesAuditRawItems = [];
    salesAuditChartItems = [];
    if (chartCard) chartCard.style.display = 'none';
    renderSalesAuditChart([]);
    hideSalesAuditDetails();
    return;
  }

  let sales = getPOSStorage('sales', []);
  let returnsList = [];
  let productsList = [];

  try {
    const [salesRes, returnsRes, productsRes] = await Promise.all([
      fetch('/api/sales?limit=1000'),
      fetch('/api/pos/returns').catch(() => null),
      fetch('/api/products?limit=10000').catch(() => null)
    ]);

    if (salesRes && salesRes.ok) {
      const json = await salesRes.json();
      if (json.success && Array.isArray(json.data)) {
        sales = json.data;
        setPOSStorage('sales', sales);
      }
    }
    if (returnsRes && returnsRes.ok) {
      const rJson = await returnsRes.json();
      if (rJson.success && Array.isArray(rJson.data)) {
        returnsList = rJson.data;
      }
    }
    if (productsRes && productsRes.ok) {
      const pJson = await productsRes.json();
      if (pJson.success && Array.isArray(pJson.data)) {
        productsList = pJson.data;
      }
    }
  } catch (e) {
    // Keep local/cached sales when the API is unavailable.
  }

  const items = computeSalesAuditItems(sales, returnsList, productsList, dateFrom, dateTo);
  window._salesAuditRawItems = items;
  populateSalesAuditCategoryFilter(items);
  applySalesAuditFilters();
}

// =============================================================
// 17. کەشف حساب پارە (Cash Statement)
// =============================================================
function matchesCashStatementType(m, typeFilter) {
  if (!typeFilter) return true;
  const src = m.source || String(m.id || '').split(':')[0];
  if (typeFilter === 'transfer_in') return src === 'transfer' && m.direction === 'in';
  if (typeFilter === 'transfer_out') return src === 'transfer' && m.direction === 'out';
  return src === typeFilter;
}

function matchesCashStatementCurrency(m, currencyFilter) {
  if (currencyFilter === 'IQD') return (Number(m.amount_iqd) || 0) > 0;
  if (currencyFilter === 'USD') return (Number(m.amount_usd) || 0) > 0;
  return true;
}

function computeCashStatementData(movements, { dateFrom = '', dateTo = '', typeFilter = '', currencyFilter = '' } = {}) {
  const chronological = [...(movements || [])].sort((a, b) => {
    const da = String(a.date || '');
    const db = String(b.date || '');
    if (da < db) return -1;
    if (da > db) return 1;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });

  let runIqd = 0;
  let runUsd = 0;
  let openingIqd = 0;
  let openingUsd = 0;
  let totalInIqd = 0;
  let totalInUsd = 0;
  let totalOutIqd = 0;
  let totalOutUsd = 0;
  const rows = [];

  chronological.forEach(m => {
    const iqd = Number(m.amount_iqd) || 0;
    const usd = Number(m.amount_usd) || 0;
    const sign = m.direction === 'in' ? 1 : -1;

    runIqd += sign * iqd;
    runUsd += sign * usd;

    if (!matchesCashStatementType(m, typeFilter)) return;
    if (!matchesCashStatementCurrency(m, currencyFilter)) return;

    const ymd = m.ymd || toBaghdadYMD(m.date);
    if (dateFrom && ymd && ymd < dateFrom) {
      openingIqd += sign * iqd;
      openingUsd += sign * usd;
      return;
    }
    if (dateTo && ymd && ymd > dateTo) {
      return;
    }
    if ((dateFrom || dateTo) && !ymd) {
      return;
    }

    if (m.direction === 'in') {
      totalInIqd += iqd;
      totalInUsd += usd;
    } else {
      totalOutIqd += iqd;
      totalOutUsd += usd;
    }

    rows.push({
      ...m,
      ymd,
      running_iqd: runIqd,
      running_usd: runUsd
    });
  });

  const closingIqd = openingIqd + totalInIqd - totalOutIqd;
  const closingUsd = openingUsd + totalInUsd - totalOutUsd;

  rows.reverse();

  return {
    rows,
    openingIqd,
    openingUsd,
    totalInIqd,
    totalInUsd,
    totalOutIqd,
    totalOutUsd,
    closingIqd,
    closingUsd
  };
}

function formatCashStmtAmountHtml(iqd, usd, prefix = '', currencyFilter = '') {
  const parts = [];
  if (currencyFilter !== 'USD' && iqd > 0) {
    parts.push(`${prefix}${Math.round(iqd).toLocaleString()} د.ع`);
  }
  if (currencyFilter !== 'IQD' && usd > 0) {
    parts.push(`${prefix}$${usd.toFixed(2)}`);
  }
  return parts.length ? parts.join(' <span style="color:#64748b">•</span> ') : '—';
}

function formatCashStmtBalanceHtml(iqd, usd, currencyFilter = '') {
  const parts = [];
  if (currencyFilter !== 'USD') {
    parts.push(`<span style="color:#38bdf8">${Math.round(iqd).toLocaleString()} د.ع</span>`);
  }
  if (currencyFilter !== 'IQD') {
    parts.push(`<span style="color:#fbbf24">$${usd.toFixed(2)}</span>`);
  }
  return parts.join(' <span style="color:#64748b">|</span> ');
}

function applyCashStatementFilters() {
  const tbody = document.getElementById('cashStatementTableBody');
  if (!tbody) return;

  const dateFrom = document.getElementById('cashStmtDateFrom')?.value || '';
  const dateTo = document.getElementById('cashStmtDateTo')?.value || '';
  const typeFilter = document.getElementById('cashStmtTypeFilter')?.value || '';
  const currencyFilter = document.getElementById('cashStmtCurrencyFilter')?.value || '';

  const movements = window._cashStatementMovements || [];
  const data = computeCashStatementData(movements, { dateFrom, dateTo, typeFilter, currencyFilter });
  window._cashStatementLastData = { ...data, dateFrom, dateTo, typeFilter, currencyFilter };

  const showIqd = currencyFilter !== 'USD';
  const showUsd = currencyFilter !== 'IQD';
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setText('cashStmtOpeningIqd', showIqd ? `${Math.round(data.openingIqd).toLocaleString()} د.ع` : '—');
  setText('cashStmtOpeningUsd', showUsd ? `$ ${data.openingUsd.toFixed(2)}` : '—');
  setText('cashStmtInIqd', showIqd ? `+${Math.round(data.totalInIqd).toLocaleString()} د.ع` : '—');
  setText('cashStmtInUsd', showUsd ? `+$ ${data.totalInUsd.toFixed(2)}` : '—');
  setText('cashStmtOutIqd', showIqd ? `-${Math.round(data.totalOutIqd).toLocaleString()} د.ع` : '—');
  setText('cashStmtOutUsd', showUsd ? `-$ ${data.totalOutUsd.toFixed(2)}` : '—');
  setText('cashStmtClosingIqd', showIqd ? `${Math.round(data.closingIqd).toLocaleString()} د.ع` : '—');
  setText('cashStmtClosingUsd', showUsd ? `$ ${data.closingUsd.toFixed(2)}` : '—');

  if (dateFrom && dateTo && dateFrom > dateTo) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#f87171">بەرواری دەستپێک دەبێت پێش بەرواری کۆتایی بێت.</td></tr>';
    return;
  }

  if (!data.rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">هیچ جوڵەیەکی کاش لەم فلتەرەدا نییە.</td></tr>';
    return;
  }

  tbody.innerHTML = data.rows.map(r => {
    const isIn = r.direction === 'in';
    const inHtml = isIn ? formatCashStmtAmountHtml(r.amount_iqd, r.amount_usd, '+', currencyFilter) : '—';
    const outHtml = !isIn ? formatCashStmtAmountHtml(r.amount_iqd, r.amount_usd, '-', currencyFilter) : '—';
    const balHtml = formatCashStmtBalanceHtml(r.running_iqd, r.running_usd, currencyFilter);
    return `
      <tr>
        <td style="white-space:nowrap">${escapeHtml(r.displayDate || r.ymd || '—')}</td>
        <td><span class="pos-badge ${isIn ? 'success' : 'danger'}">${escapeHtml(r.label || '')}</span></td>
        <td>${escapeHtml(r.notes || '-')}</td>
        <td style="color:#4ade80;font-weight:700">${inHtml}</td>
        <td style="color:#f87171;font-weight:700">${outHtml}</td>
        <td style="font-weight:900;white-space:nowrap">${balHtml}</td>
      </tr>
    `;
  }).join('');
}

function clearCashStatementFilters() {
  if (document.getElementById('cashStmtDateFrom')) document.getElementById('cashStmtDateFrom').value = '';
  if (document.getElementById('cashStmtDateTo')) document.getElementById('cashStmtDateTo').value = '';
  if (document.getElementById('cashStmtTypeFilter')) document.getElementById('cashStmtTypeFilter').value = '';
  if (document.getElementById('cashStmtCurrencyFilter')) document.getElementById('cashStmtCurrencyFilter').value = '';
  applyCashStatementFilters();
}

function printCashStatementReport() {
  const d = window._cashStatementLastData;
  if (!d || !d.rows || !d.rows.length) {
    showToast('هیچ جوڵەیەک نییە بۆ چاپکردن', 'error');
    return;
  }
  const typeSelect = document.getElementById('cashStmtTypeFilter');
  const typeLabel = typeSelect && typeSelect.selectedIndex >= 0
    ? typeSelect.options[typeSelect.selectedIndex].textContent
    : 'هەموو جۆرەکان';
  const currLabel = d.currencyFilter || 'IQD + USD';
  const rangeLabel = (d.dateFrom || d.dateTo) ? `${d.dateFrom || '...'} بۆ ${d.dateTo || '...'}` : 'هەموو کاتەکان';

  const rowsHtml = d.rows.map(r => {
    const isIn = r.direction === 'in';
    const inStr = isIn ? formatCashStmtAmountHtml(r.amount_iqd, r.amount_usd, '+', d.currencyFilter) : '—';
    const outStr = !isIn ? formatCashStmtAmountHtml(r.amount_iqd, r.amount_usd, '-', d.currencyFilter) : '—';
    const balParts = [];
    if (d.currencyFilter !== 'USD') balParts.push(`${Math.round(r.running_iqd).toLocaleString()} د.ع`);
    if (d.currencyFilter !== 'IQD') balParts.push(`$${r.running_usd.toFixed(2)}`);
    return `
      <tr>
        <td>${escapeHtml(r.displayDate || r.ymd || '—')}</td>
        <td>${escapeHtml(r.label || '')}</td>
        <td>${escapeHtml(r.notes || '-')}</td>
        <td>${inStr}</td>
        <td>${outStr}</td>
        <td><strong>${balParts.join(' | ')}</strong></td>
      </tr>
    `;
  }).join('');

  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">Auto Part</div>
        <div class="a4-invoice-title">کەشف حساب پارە (Cash Statement)</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>ماوە:</strong> ${escapeHtml(rangeLabel)}</div>
        <div><strong>جۆر:</strong> ${escapeHtml(typeLabel)} | <strong>دراو:</strong> ${escapeHtml(currLabel)}</div>
        <div><strong>بەرواری چاپ:</strong> ${getBaghdadTodayYMD()}</div>
      </div>
      <div class="a4-invoice-meta" style="margin-top:8px">
        <div><strong>سەرەتا:</strong> ${Math.round(d.openingIqd).toLocaleString()} د.ع | $${d.openingUsd.toFixed(2)}</div>
        <div><strong>هاتوو (+):</strong> +${Math.round(d.totalInIqd).toLocaleString()} د.ع | +$${d.totalInUsd.toFixed(2)}</div>
        <div><strong>دەرچوو (-):</strong> -${Math.round(d.totalOutIqd).toLocaleString()} د.ع | -$${d.totalOutUsd.toFixed(2)}</div>
        <div><strong>کۆتایی:</strong> ${Math.round(d.closingIqd).toLocaleString()} د.ع | $${d.closingUsd.toFixed(2)}</div>
      </div>
      <table class="a4-invoice-table">
        <thead><tr><th>بەروار</th><th>جۆری جوڵە</th><th>وەسف</th><th>هاتوو (+)</th><th>دەرچوو (-)</th><th>باڵانسی قاسە</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}

async function loadCashStatement() {
  const tbody = document.getElementById('cashStatementTableBody');
  if (!tbody) return;

  const movements = await fetchAllSafeMovements();
  window._cashStatementMovements = movements;
  applyCashStatementFilters();
}

// =============================================================
// 18. کەشف حساب کریار (Customer Statement)
// =============================================================
function renderCustomerStatementDropdown(filterText = '', selectedId = '') {
  const select = document.getElementById('stmtCustomerSelect');
  if (!select) return;
  const debtors = getStoredDebtors();
  const q = String(filterText || '').trim().toLowerCase();
  const filtered = q
    ? debtors.filter(d =>
        String(d.name || '').toLowerCase().includes(q) ||
        String(d.phone || '').toLowerCase().includes(q)
      )
    : debtors;

  select.innerHTML = '<option value="">-- کڕیارێک هەڵبژێرە --</option>' +
    filtered.map(d =>
      `<option value="${d.id}" data-phone="${escapeHtml(d.phone || '')}" data-debt="${Number(d.debt) || 0}" data-name="${escapeHtml(d.name || '')}">${escapeHtml(d.name)}${d.phone ? ` (${escapeHtml(d.phone)})` : ''}</option>`
    ).join('');

  if (selectedId && filtered.some(d => String(d.id) === String(selectedId))) {
    select.value = String(selectedId);
  }
}

function filterCustomerStatementDropdown() {
  const q = document.getElementById('stmtCustomerSearch')?.value || '';
  const currentId = document.getElementById('stmtCustomerSelect')?.value || '';
  renderCustomerStatementDropdown(q, currentId);
}

function setCustomerStatementSelectedState(hasCustomer) {
  const infoWrap = document.getElementById('stmtCustomerInfoWrap');
  const summaryRow = document.getElementById('stmtSummaryRow');
  const printBtn = document.getElementById('stmtPrintBtn');
  const waBtn = document.getElementById('stmtWhatsAppBtn');
  const payBtn = document.getElementById('stmtReceivePayBtn');

  if (infoWrap) infoWrap.style.display = hasCustomer ? 'flex' : 'none';
  if (summaryRow) summaryRow.style.display = hasCustomer ? 'grid' : 'none';
  if (printBtn) printBtn.disabled = !hasCustomer;
  if (waBtn) waBtn.disabled = !hasCustomer;
  if (payBtn) payBtn.disabled = !hasCustomer;
}

function initCustomerStatementPage() {
  const searchInp = document.getElementById('stmtCustomerSearch');
  if (searchInp) searchInp.value = '';
  renderCustomerStatementDropdown('', '');
  setCustomerStatementSelectedState(false);
  const tbody = document.getElementById('customerStatementTableBody');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">تکایە کڕیارێک هەڵبژێرە</td></tr>';
  }
}

function normalizeCustKey(s) {
  return String(s || '').trim().toLowerCase();
}

function buildCustomerStatementLedger({
  customer,
  sales = [],
  returnsList = [],
  installments = [],
  customerPayments = [],
  debtCollections = []
} = {}) {
  if (!customer) return [];
  const custId = String(customer.id || '');
  const custName = normalizeCustKey(customer.name);
  const custPhone = String(customer.phone || '').replace(/\s+/g, '');

  const matchesCustomer = (obj) => {
    if (!obj) return false;
    if (obj.customer_id != null && String(obj.customer_id) === custId) return true;
    const oName = normalizeCustKey(obj.customer_name || obj.customer);
    const oPhone = String(obj.customer_phone || obj.phone || '').replace(/\s+/g, '');
    if (custName && oName && oName === custName) return true;
    if (custPhone && oPhone && oPhone === custPhone) return true;
    return false;
  };

  const seen = new Set();
  const events = [];
  const pushOnce = (key, ev) => {
    if (seen.has(key)) return;
    seen.add(key);
    const plus = Math.max(0, Number(ev.plus) || 0);
    const minus = Math.max(0, Number(ev.minus) || 0);
    if (plus <= 0 && minus <= 0) return;
    const rawDate = ev.date || '';
    const ymd = toBaghdadYMD(rawDate);
    events.push({
      id: key,
      date: rawDate,
      ymd,
      displayDate: rawDate ? formatBaghdadActivity(rawDate) : (ymd || '—'),
      type: ev.type || '',
      desc: ev.desc || '-',
      plus,
      minus
    });
  };

  const matchedSaleIds = new Set();
  (sales || []).forEach((s, i) => {
    if (!s || String(s.status || '').toLowerCase() === 'cancelled') return;
    if (!matchesCustomer(s)) return;
    if (s.id != null) matchedSaleIds.add(String(s.id));
    const total = Number(s.total_price) || 0;
    const paid = s.paid_amount !== undefined ? (Number(s.paid_amount) || 0) : total;
    const isCredit = String(s.payment_type || '').toLowerCase() === 'credit' || paid < total;
    if (!isCredit && paid >= total) return;
    pushOnce(`sale:${s.id || i}`, {
      date: s.sale_date || s.created_at || s.date,
      type: 'پسوڵەی فرۆشتن',
      desc: `وەسڵی #${s.invoice_number || s.id || i}${s.product_name ? ` — ${s.product_name}` : ''}`,
      plus: total,
      minus: paid
    });
  });

  (returnsList || []).forEach((ret, i) => {
    if (!ret) return;
    const linked = ret.sale_id != null && matchedSaleIds.has(String(ret.sale_id));
    if (!linked && !matchesCustomer(ret)) return;
    const amt = Number(ret.refund_amount) || 0;
    pushOnce(`return:${ret.id || i}`, {
      date: ret.returned_at || ret.created_at || ret.date,
      type: 'گەڕانەوەی کاڵا',
      desc: `گەڕانەوە بۆ وەسڵی #${ret.sale_id || ''}${ret.reason ? ` — ${ret.reason}` : ''}`.trim(),
      plus: 0,
      minus: amt
    });
  });

  (installments || []).forEach((inst, i) => {
    if (!inst || !matchesCustomer(inst)) return;
    const total = Number(inst.total_price ?? inst.total) || 0;
    const down = Number(inst.down_payment ?? inst.down) || 0;
    const paid = Number(inst.paid_amount ?? inst.paid) || 0;
    pushOnce(`inst:${inst.id || i}`, {
      date: inst.created_at || inst.start_date,
      type: 'گرێبەستی قیست',
      desc: `${inst.item_name || inst.item || 'قیست'}`,
      plus: total,
      minus: down + paid
    });
  });

  const allPayments = [...(customerPayments || []), ...(debtCollections || [])];
  allPayments.forEach((p, i) => {
    if (!p || !matchesCustomer(p)) return;
    const amt = Number(p.amount_iqd ?? p.amount) || 0;
    const payKey = `pay:${p.id || `${p.date || p.paid_at || i}:${amt}`}`;
    pushOnce(payKey, {
      date: p.paid_at || p.date || p.created_at,
      type: 'پارەدان (کاش)',
      desc: p.notes || 'وەرگرتنەوەی قەرز',
      plus: 0,
      minus: amt
    });
  });

  events.sort((a, b) => {
    const da = String(a.date || '');
    const db = String(b.date || '');
    if (da < db) return -1;
    if (da > db) return 1;
    return String(a.id).localeCompare(String(b.id));
  });

  const ledgerNet = events.reduce((sum, ev) => sum + ev.plus - ev.minus, 0);
  const storedDebt = Number(customer.debt) || 0;
  const diff = Math.round(storedDebt - ledgerNet);
  if (diff > 0) {
    events.unshift({
      id: `opening:${custId}`,
      date: '',
      ymd: '',
      displayDate: 'سەرەتایی',
      type: 'باڵانسی سەرەتایی',
      desc: 'قەرزی پێشوو / ڕێکخستنی باڵانس',
      plus: diff,
      minus: 0
    });
  } else if (diff < 0) {
    events.unshift({
      id: `opening:${custId}`,
      date: '',
      ymd: '',
      displayDate: 'سەرەتایی',
      type: 'باڵانسی سەرەتایی',
      desc: 'پێشەکی / ڕێکخستنی باڵانس',
      plus: 0,
      minus: Math.abs(diff)
    });
  }

  return events;
}

function computeCustomerStatementData(events, { dateFrom = '', dateTo = '' } = {}) {
  let running = 0;
  let opening = 0;
  let totalPlus = 0;
  let totalMinus = 0;
  const rows = [];

  (events || []).forEach(ev => {
    const net = (Number(ev.plus) || 0) - (Number(ev.minus) || 0);
    running += net;

    const ymd = ev.ymd || '';
    if (dateFrom) {
      if (!ymd || ymd < dateFrom) {
        opening += net;
        return;
      }
    }
    if (dateTo && ymd && ymd > dateTo) {
      return;
    }

    totalPlus += Number(ev.plus) || 0;
    totalMinus += Number(ev.minus) || 0;
    rows.push({
      ...ev,
      running
    });
  });

  const closing = opening + totalPlus - totalMinus;
  return { rows, opening, totalPlus, totalMinus, closing };
}

function applyCustomerStatementFilters() {
  const tbody = document.getElementById('customerStatementTableBody');
  const select = document.getElementById('stmtCustomerSelect');
  if (!tbody || !select || !select.value) {
    setCustomerStatementSelectedState(false);
    return;
  }

  const dateFrom = document.getElementById('stmtDateFrom')?.value || '';
  const dateTo = document.getElementById('stmtDateTo')?.value || '';
  const events = window._custStmtEvents || [];
  const cust = window._custStmtCustomer;
  const data = computeCustomerStatementData(events, { dateFrom, dateTo });
  window._custStmtLastData = { ...data, customer: cust, dateFrom, dateTo };

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setText('stmtOpeningBal', `${Math.round(data.opening).toLocaleString()} د.ع`);
  setText('stmtTotalDebit', `+${Math.round(data.totalPlus).toLocaleString()} د.ع`);
  setText('stmtTotalCredit', `-${Math.round(data.totalMinus).toLocaleString()} د.ع`);
  setText('stmtClosingBal', `${Math.round(data.closing).toLocaleString()} د.ع`);

  if (dateFrom && dateTo && dateFrom > dateTo) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#f87171">بەرواری دەستپێک دەبێت پێش بەرواری کۆتایی بێت.</td></tr>';
    return;
  }

  if (!data.rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">هیچ جوڵەیەک لەم ماوەیەدا نییە.</td></tr>';
    return;
  }

  tbody.innerHTML = data.rows.map(r => `
    <tr>
      <td style="white-space:nowrap">${escapeHtml(r.displayDate || r.ymd || '—')}</td>
      <td><strong>${escapeHtml(r.type)}</strong></td>
      <td>${escapeHtml(r.desc)}</td>
      <td style="color:#60a5fa;font-weight:700">${r.plus > 0 ? `+${Math.round(r.plus).toLocaleString()} د.ع` : '—'}</td>
      <td style="color:#4ade80;font-weight:700">${r.minus > 0 ? `-${Math.round(r.minus).toLocaleString()} د.ع` : '—'}</td>
      <td style="color:#f87171;font-weight:900">${Math.round(r.running).toLocaleString()} د.ع</td>
    </tr>
  `).join('');
}

function clearCustomerStatementDateFilter() {
  if (document.getElementById('stmtDateFrom')) document.getElementById('stmtDateFrom').value = '';
  if (document.getElementById('stmtDateTo')) document.getElementById('stmtDateTo').value = '';
  applyCustomerStatementFilters();
}

async function loadCustomerStatement() {
  const select = document.getElementById('stmtCustomerSelect');
  const tbody = document.getElementById('customerStatementTableBody');
  if (!select || !select.value) {
    setCustomerStatementSelectedState(false);
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">تکایە کڕیارێک هەڵبژێرە</td></tr>';
    return;
  }

  const custId = select.value;
  const debtors = getStoredDebtors();
  const customer = debtors.find(d => String(d.id) === String(custId));
  if (!customer) {
    setCustomerStatementSelectedState(false);
    return;
  }

  setCustomerStatementSelectedState(true);
  if (document.getElementById('stmtCustPhone')) document.getElementById('stmtCustPhone').textContent = customer.phone || '-';
  if (document.getElementById('stmtCustBalance')) document.getElementById('stmtCustBalance').textContent = `${(Number(customer.debt) || 0).toLocaleString()} د.ع`;
  if (document.getElementById('stmtPrintDetails')) {
    document.getElementById('stmtPrintDetails').innerHTML = `کڕیار: <strong>${escapeHtml(customer.name)}</strong> | مۆبایل: ${escapeHtml(customer.phone || '-')} | بەروار: ${getBaghdadTodayYMD()}`;
  }

  const [salesRes, returnsRes, instRes] = await Promise.all([
    fetch('/api/sales?limit=1000').then(r => r.json()).catch(() => null),
    fetch('/api/pos/returns').then(r => r.json()).catch(() => null),
    fetch('/api/pos/installments').then(r => r.json()).catch(() => null)
  ]);

  const sales = (salesRes && salesRes.success && Array.isArray(salesRes.data)) ? salesRes.data : getPOSStorage('sales', []);
  const returnsList = (returnsRes && returnsRes.success && Array.isArray(returnsRes.data)) ? returnsRes.data : [];
  const installments = (instRes && instRes.success && Array.isArray(instRes.data)) ? instRes.data : getPOSStorage('installment_contracts', []);
  const customerPayments = getPOSStorage('customer_payments', []);
  const debtCollections = getPOSStorage('debt_collections', []);

  window._custStmtCustomer = customer;
  window._custStmtEvents = buildCustomerStatementLedger({
    customer,
    sales,
    returnsList,
    installments,
    customerPayments,
    debtCollections
  });
  applyCustomerStatementFilters();
}

function openStmtReceivePaymentModal() {
  const cust = window._custStmtCustomer;
  if (!cust) return;
  const debt = Number(cust.debt) || 0;
  if (debt <= 0) {
    showToast('ئەم کڕیارە هیچ قەرزێکی لەسەر نییە', 'info');
    return;
  }
  if (document.getElementById('stmtPayCustName')) document.getElementById('stmtPayCustName').textContent = cust.name || '-';
  if (document.getElementById('stmtPayCustDebt')) document.getElementById('stmtPayCustDebt').textContent = `${debt.toLocaleString()} د.ع`;
  if (document.getElementById('stmtPayAmountIqd')) document.getElementById('stmtPayAmountIqd').value = '';
  if (document.getElementById('stmtPayNotes')) document.getElementById('stmtPayNotes').value = '';
  openModal('stmtReceivePaymentModal');
}

function submitStmtReceivePayment() {
  const cust = window._custStmtCustomer;
  if (!cust) return;
  const amt = Number(document.getElementById('stmtPayAmountIqd')?.value) || 0;
  const notes = String(document.getElementById('stmtPayNotes')?.value || '').trim() || 'دانەوەی قەرز';
  const currentDebt = Number(cust.debt) || 0;

  if (amt <= 0) {
    showToast('تکایە بڕێکی دروست بنووسە', 'error');
    return;
  }
  if (amt > currentDebt) {
    showToast(`نابێت بڕی پارەدان زیاتر بێت لە قەرزی ماوە (${currentDebt.toLocaleString()} د.ع)`, 'error');
    return;
  }

  const debtors = getStoredDebtors();
  const target = debtors.find(d => String(d.id) === String(cust.id));
  if (target) {
    target.debt = Math.max(0, (Number(target.debt) || 0) - amt);
    setPOSStorage('debtors_records', debtors);
  }

  const payId = Date.now();
  const nowIso = new Date().toISOString();
  const payEntry = {
    id: payId,
    customer_id: cust.id,
    customer_name: cust.name,
    customer_phone: cust.phone || '',
    amount: amt,
    amount_iqd: amt,
    amount_usd: 0,
    date: nowIso,
    paid_at: nowIso,
    method: 'کاش',
    notes
  };

  const custPays = getPOSStorage('customer_payments', []);
  custPays.unshift(payEntry);
  setPOSStorage('customer_payments', custPays);

  const debtCols = getPOSStorage('debt_collections', []);
  debtCols.unshift(payEntry);
  setPOSStorage('debt_collections', debtCols);

  closeModal('stmtReceivePaymentModal');
  showToast('✅ پارە وەرگیرا و لە قاسەش تۆمارکرا', 'success');
  renderCustomerStatementDropdown(document.getElementById('stmtCustomerSearch')?.value || '', cust.id);
  loadCustomerStatement();
}

function printCustomerStatementReport() {
  const d = window._custStmtLastData;
  if (!d || !d.customer) {
    showToast('تکایە کڕیارێک هەڵبژێرە', 'error');
    return;
  }
  const rangeLabel = (d.dateFrom || d.dateTo) ? `${d.dateFrom || '...'} بۆ ${d.dateTo || '...'}` : 'هەموو کاتەکان';
  const rowsHtml = (d.rows || []).map(r => `
    <tr>
      <td>${escapeHtml(r.displayDate || r.ymd || '—')}</td>
      <td>${escapeHtml(r.type)}</td>
      <td>${escapeHtml(r.desc)}</td>
      <td>${r.plus > 0 ? `${Math.round(r.plus).toLocaleString()} د.ع` : '—'}</td>
      <td>${r.minus > 0 ? `${Math.round(r.minus).toLocaleString()} د.ع` : '—'}</td>
      <td><strong>${Math.round(r.running).toLocaleString()} د.ع</strong></td>
    </tr>
  `).join('') || '<tr><td colspan="6" style="text-align:center">هیچ جوڵەیەک نییە</td></tr>';

  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">Auto Part</div>
        <div class="a4-invoice-title">کەشف حسابی کڕیار — ${escapeHtml(d.customer.name)}</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>مۆبایل:</strong> ${escapeHtml(d.customer.phone || '-')}</div>
        <div><strong>ماوە:</strong> ${escapeHtml(rangeLabel)}</div>
        <div><strong>بەرواری چاپ:</strong> ${getBaghdadTodayYMD()}</div>
      </div>
      <div class="a4-invoice-meta" style="margin-top:8px">
        <div><strong>باڵانسی سەرەتا:</strong> ${Math.round(d.opening).toLocaleString()} د.ع</div>
        <div><strong>کۆی پسوڵە (+):</strong> ${Math.round(d.totalPlus).toLocaleString()} د.ع</div>
        <div><strong>کۆی دراو (-):</strong> ${Math.round(d.totalMinus).toLocaleString()} د.ع</div>
        <div><strong>باڵانسی کۆتایی:</strong> ${Math.round(d.closing).toLocaleString()} د.ع</div>
      </div>
      <table class="a4-invoice-table">
        <thead><tr><th>بەروار</th><th>جۆری جوڵە</th><th>وەسف</th><th>کۆی پسوڵە (+)</th><th>پارەی دراو (-)</th><th>باڵانسی قەرز</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}

function sendCustomerStatementWhatsApp() {
  const d = window._custStmtLastData;
  if (!d || !d.customer) {
    showToast('تکایە کڕیارێک هەڵبژێرە', 'error');
    return;
  }
  const rangeLabel = (d.dateFrom || d.dateTo) ? `${d.dateFrom || '...'} بۆ ${d.dateTo || '...'}` : 'هەموو کاتەکان';
  const lines = [
    `سڵاو ${d.customer.name}، کەشف حسابی قەرزت (${rangeLabel}):`,
    `• باڵانسی سەرەتا: ${Math.round(d.opening).toLocaleString()} د.ع`,
    `• کۆی پسوڵە (+): ${Math.round(d.totalPlus).toLocaleString()} د.ع`,
    `• کۆی دراو (-): ${Math.round(d.totalMinus).toLocaleString()} د.ع`,
    `• باڵانسی کۆتایی: ${Math.round(d.closing).toLocaleString()} د.ع`
  ];
  const text = encodeURIComponent(lines.join('\n'));
  const cleanPhone = String(d.customer.phone || '').replace(/[^0-9]/g, '');
  const phoneIntl = cleanPhone.startsWith('07') ? `964${cleanPhone.slice(1)}` : cleanPhone;
  const url = phoneIntl ? `https://wa.me/${phoneIntl}?text=${text}` : `https://wa.me/?text=${text}`;
  window.open(url, '_blank');
}

// =============================================================
// 19. کەشف حساب کرین (Purchase Statement)
// =============================================================
function renderPurchaseStatementDropdown(filterText = '', selectedId = '') {
  const select = document.getElementById('stmtSupplierSelect');
  if (!select) return;
  const suppliers = cachedCompanyDebts.length
    ? cachedCompanyDebts
    : getPOSStorage('companies', INITIAL_COMPANIES);
  const q = String(filterText || '').trim().toLowerCase();
  const filtered = q
    ? suppliers.filter(s =>
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.phone || '').toLowerCase().includes(q)
      )
    : suppliers;

  select.innerHTML = '<option value="">-- کۆمپانیا هەڵبژێرە --</option>' +
    filtered.map(s =>
      `<option value="${s.id}" data-name="${escapeHtml(s.name || '')}" data-phone="${escapeHtml(s.phone || '')}">${escapeHtml(s.name)}${s.phone ? ` (${escapeHtml(s.phone)})` : ''}</option>`
    ).join('');

  if (selectedId && filtered.some(s => String(s.id) === String(selectedId))) {
    select.value = String(selectedId);
  }
}

function filterPurchaseStatementDropdown() {
  const q = document.getElementById('stmtSupplierSearch')?.value || '';
  const currentId = document.getElementById('stmtSupplierSelect')?.value || '';
  renderPurchaseStatementDropdown(q, currentId);
}

function setPurchaseStatementSelectedState(hasSupplier) {
  const infoWrap = document.getElementById('stmtSupInfoWrap');
  const summaryRow = document.getElementById('stmtSupSummaryRow');
  const printBtn = document.getElementById('stmtSupPrintBtn');
  const payBtn = document.getElementById('stmtSupPayBtn');

  if (infoWrap) infoWrap.style.display = hasSupplier ? 'flex' : 'none';
  if (summaryRow) summaryRow.style.display = hasSupplier ? 'grid' : 'none';
  if (printBtn) printBtn.disabled = !hasSupplier;
  if (payBtn) payBtn.disabled = !hasSupplier;
}

async function initPurchaseStatementPage() {
  const searchInp = document.getElementById('stmtSupplierSearch');
  if (searchInp) searchInp.value = '';
  try {
    const res = await posApiCall('/pos/suppliers');
    if (res && res.success && Array.isArray(res.data)) {
      cachedCompanyDebts = res.data;
    }
  } catch (e) {
    // Fallback to cachedCompanyDebts / local storage
  }
  renderPurchaseStatementDropdown('', '');
  setPurchaseStatementSelectedState(false);
  const tbody = document.getElementById('supplierStatementTableBody');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">تکایە کۆمپانیایەک هەڵبژێرە</td></tr>';
  }
}

function buildPurchaseStatementLedger({
  supplier,
  purchases = [],
  payments = [],
  returnsList = []
} = {}) {
  if (!supplier) return [];
  const supId = String(supplier.id || '');
  const seen = new Set();
  const events = [];

  const pushOnce = (key, ev) => {
    if (seen.has(key)) return;
    seen.add(key);
    const plusIqd = Math.max(0, Number(ev.plus_iqd) || 0);
    const minusIqd = Math.max(0, Number(ev.minus_iqd) || 0);
    const plusUsd = Math.max(0, Number(ev.plus_usd) || 0);
    const minusUsd = Math.max(0, Number(ev.minus_usd) || 0);
    if (plusIqd <= 0 && minusIqd <= 0 && plusUsd <= 0 && minusUsd <= 0) return;
    const rawDate = ev.date || '';
    const ymd = toBaghdadYMD(rawDate);
    events.push({
      id: key,
      date: rawDate,
      ymd,
      displayDate: rawDate ? formatBaghdadActivity(rawDate) : (ymd || 'سەرەتایی'),
      type: ev.type || '',
      desc: ev.desc || '-',
      plus_iqd: plusIqd,
      minus_iqd: minusIqd,
      plus_usd: plusUsd,
      minus_usd: minusUsd
    });
  };

  const openIqd = Number(supplier.opening_balance_iqd) || 0;
  const openUsd = Number(supplier.opening_balance_usd) || 0;
  if (openIqd > 0 || openUsd > 0) {
    pushOnce(`opening:${supId}`, {
      date: supplier.opening_balance_date || '',
      type: 'باڵانسی سەرەتایی',
      desc: `قەرزی سەرەتایی${supplier.opening_balance_note ? ` — ${supplier.opening_balance_note}` : ''}`,
      plus_iqd: openIqd,
      minus_iqd: 0,
      plus_usd: openUsd,
      minus_usd: 0
    });
  }

  (purchases || []).forEach((p, i) => {
    if (!p || String(p.supplier_id) !== supId) return;
    if (String(p.status || '').toLowerCase() === 'cancelled') return;
    const isUsd = String(p.currency || '').toUpperCase() === 'USD';
    const total = Number(p.total_amount) || 0;
    const paid = Number(p.paid_amount) || 0;
    pushOnce(`purch:${p.id || i}`, {
      date: p.purchased_at || p.created_at || p.date,
      type: 'وەسڵی کڕین',
      desc: `وەسڵی کڕین #PUR-${p.id || i}${p.notes ? ` — ${p.notes}` : ''}`,
      plus_iqd: isUsd ? 0 : total,
      minus_iqd: isUsd ? 0 : paid,
      plus_usd: isUsd ? total : 0,
      minus_usd: isUsd ? paid : 0
    });
  });

  (returnsList || []).forEach((r, i) => {
    if (!r || String(r.supplier_id) !== supId) return;
    const isUsd = String(r.currency || '').toUpperCase() === 'USD';
    const amt = Number(r.amount || r.total_amount) || 0;
    pushOnce(`purch_ret:${r.id || i}`, {
      date: r.returned_at || r.created_at || r.date,
      type: 'گەڕانەوەی کڕین',
      desc: r.notes || `گەڕانەوە بۆ #PUR-${r.purchase_id || ''}`,
      plus_iqd: 0,
      minus_iqd: isUsd ? 0 : amt,
      plus_usd: 0,
      minus_usd: isUsd ? amt : 0
    });
  });

  (payments || []).forEach((p, i) => {
    if (!p || String(p.supplier_id) !== supId) return;
    const amtIqd = Number(p.amount_iqd !== undefined ? p.amount_iqd : (String(p.currency || '').toUpperCase() === 'USD' ? 0 : p.amount)) || 0;
    const amtUsd = Number(p.amount_usd !== undefined ? p.amount_usd : (String(p.currency || '').toUpperCase() === 'USD' ? p.amount : 0)) || 0;
    pushOnce(`sup_pay:${p.id || i}`, {
      date: p.paid_at || p.date || p.created_at,
      type: 'پارەدان بە کۆمپانیا',
      desc: p.notes || 'دانەوەی قەرز بە کۆمپانیا',
      plus_iqd: 0,
      minus_iqd: amtIqd,
      plus_usd: 0,
      minus_usd: amtUsd
    });
  });

  events.sort((a, b) => {
    const da = String(a.date || '');
    const db = String(b.date || '');
    if (da < db) return -1;
    if (da > db) return 1;
    return String(a.id).localeCompare(String(b.id));
  });

  const targetBalance = supplier.balance !== undefined ? Number(supplier.balance) : null;
  if (targetBalance !== null && Number.isFinite(targetBalance)) {
    const netIqd = events.reduce((s, e) => s + e.plus_iqd - e.minus_iqd, 0);
    const diff = Math.round(targetBalance - netIqd);
    if (diff > 0 && !events.some(e => e.id === `opening:${supId}`)) {
      events.unshift({
        id: `opening_sync:${supId}`,
        date: '',
        ymd: '',
        displayDate: 'سەرەتایی',
        type: 'باڵانسی سەرەتایی',
        desc: 'قەرزی پێشوو / ڕێکخستنی باڵانس',
        plus_iqd: diff,
        minus_iqd: 0,
        plus_usd: 0,
        minus_usd: 0
      });
    }
  }

  return events;
}

function computePurchaseStatementData(events, { dateFrom = '', dateTo = '' } = {}) {
  let runIqd = 0;
  let runUsd = 0;
  let openingIqd = 0;
  let openingUsd = 0;
  let totalInIqd = 0;
  let totalInUsd = 0;
  let totalOutIqd = 0;
  let totalOutUsd = 0;
  const rows = [];

  (events || []).forEach(ev => {
    const netIqd = (Number(ev.plus_iqd) || 0) - (Number(ev.minus_iqd) || 0);
    const netUsd = (Number(ev.plus_usd) || 0) - (Number(ev.minus_usd) || 0);
    runIqd += netIqd;
    runUsd += netUsd;

    const ymd = ev.ymd || '';
    if (dateFrom) {
      if (!ymd || ymd < dateFrom) {
        openingIqd += netIqd;
        openingUsd += netUsd;
        return;
      }
    }
    if (dateTo && ymd && ymd > dateTo) {
      return;
    }

    totalInIqd += Number(ev.plus_iqd) || 0;
    totalInUsd += Number(ev.plus_usd) || 0;
    totalOutIqd += Number(ev.minus_iqd) || 0;
    totalOutUsd += Number(ev.minus_usd) || 0;

    rows.push({
      ...ev,
      running_iqd: runIqd,
      running_usd: runUsd
    });
  });

  const closingIqd = openingIqd + totalInIqd - totalOutIqd;
  const closingUsd = openingUsd + totalInUsd - totalOutUsd;
  return {
    rows,
    openingIqd,
    openingUsd,
    totalInIqd,
    totalInUsd,
    totalOutIqd,
    totalOutUsd,
    closingIqd,
    closingUsd
  };
}

function applyPurchaseStatementFilters() {
  const tbody = document.getElementById('supplierStatementTableBody');
  const select = document.getElementById('stmtSupplierSelect');
  if (!tbody || !select || !select.value) {
    setPurchaseStatementSelectedState(false);
    return;
  }

  const dateFrom = document.getElementById('stmtSupDateFrom')?.value || '';
  const dateTo = document.getElementById('stmtSupDateTo')?.value || '';
  const events = window._supStmtEvents || [];
  const sup = window._supStmtSupplier;
  const data = computePurchaseStatementData(events, { dateFrom, dateTo });
  window._supStmtLastData = { ...data, supplier: sup, dateFrom, dateTo };

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setText('stmtSupOpeningIqd', `${Math.round(data.openingIqd).toLocaleString()} د.ع`);
  setText('stmtSupOpeningUsd', `$ ${data.openingUsd.toFixed(2)}`);
  setText('stmtSupInIqd', `+${Math.round(data.totalInIqd).toLocaleString()} د.ع`);
  setText('stmtSupInUsd', `+$ ${data.totalInUsd.toFixed(2)}`);
  setText('stmtSupOutIqd', `-${Math.round(data.totalOutIqd).toLocaleString()} د.ع`);
  setText('stmtSupOutUsd', `-$ ${data.totalOutUsd.toFixed(2)}`);
  setText('stmtSupClosingIqd', `${Math.round(data.closingIqd).toLocaleString()} د.ع`);
  setText('stmtSupClosingUsd', `$ ${data.closingUsd.toFixed(2)}`);

  if (dateFrom && dateTo && dateFrom > dateTo) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#f87171">بەرواری دەستپێک دەبێت پێش بەرواری کۆتایی بێت.</td></tr>';
    return;
  }

  if (!data.rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">هیچ مامەڵەیەک لەم ماوەیەدا نییە.</td></tr>';
    return;
  }

  tbody.innerHTML = data.rows.map(r => {
    const plusHtml = formatCashStmtAmountHtml(r.plus_iqd, r.plus_usd, '+', '');
    const minusHtml = formatCashStmtAmountHtml(r.minus_iqd, r.minus_usd, '-', '');
    const balHtml = formatCashStmtBalanceHtml(r.running_iqd, r.running_usd, '');
    return `
      <tr>
        <td class="tabular-nums" style="white-space:nowrap">${escapeHtml(r.displayDate || r.ymd || '—')}</td>
        <td><strong>${escapeHtml(r.type)}</strong></td>
        <td>${escapeHtml(r.desc)}</td>
        <td class="tabular-nums" style="color:#60a5fa;font-weight:700">${plusHtml}</td>
        <td class="tabular-nums" style="color:#4ade80;font-weight:700">${minusHtml}</td>
        <td class="tabular-nums" style="font-weight:900;white-space:nowrap">${balHtml}</td>
      </tr>
    `;
  }).join('');
}

function clearPurchaseStatementDateFilter() {
  if (document.getElementById('stmtSupDateFrom')) document.getElementById('stmtSupDateFrom').value = '';
  if (document.getElementById('stmtSupDateTo')) document.getElementById('stmtSupDateTo').value = '';
  applyPurchaseStatementFilters();
}

async function loadSupplierStatement() {
  const select = document.getElementById('stmtSupplierSelect');
  const tbody = document.getElementById('supplierStatementTableBody');
  if (!tbody || !select || !select.value) {
    setPurchaseStatementSelectedState(false);
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">تکایە کۆمپانیایەک هەڵبژێرە</td></tr>';
    return;
  }

  const supId = Number(select.value);
  let sup = cachedCompanyDebts.find(s => Number(s.id) === supId);
  const [supRes, purchRes] = await Promise.all([
    posApiCall('/pos/suppliers').catch(() => null),
    fetch('/api/pos/purchases').then(r => r.json()).catch(() => null)
  ]);

  if (supRes && supRes.success && Array.isArray(supRes.data)) {
    cachedCompanyDebts = supRes.data;
    sup = cachedCompanyDebts.find(s => Number(s.id) === supId) || sup;
  }
  if (!sup) {
    setPurchaseStatementSelectedState(false);
    return;
  }

  const purchases = (purchRes && purchRes.success && Array.isArray(purchRes.data))
    ? purchRes.data
    : getPOSStorage('pos_purchases', []);
  const payments = getPOSStorage('supplier_payments', []);
  const returnsList = getPOSStorage('purchase_returns', []);

  setPurchaseStatementSelectedState(true);
  if (document.getElementById('stmtSupPhone')) document.getElementById('stmtSupPhone').textContent = sup.phone || '-';
  const curDebtIqd = Number(sup.balance) || 0;
  if (document.getElementById('stmtSupBalance')) {
    document.getElementById('stmtSupBalance').textContent = `${Math.round(curDebtIqd).toLocaleString()} د.ع`;
  }

  window._supStmtSupplier = sup;
  window._supStmtEvents = buildPurchaseStatementLedger({
    supplier: sup,
    purchases,
    payments,
    returnsList
  });
  applyPurchaseStatementFilters();
}

function openStmtPaySupplierModal() {
  const sup = window._supStmtSupplier;
  const d = window._supStmtLastData;
  if (!sup) return;
  const debtIqd = Math.max(0, Number(sup.balance !== undefined ? sup.balance : d?.closingIqd) || 0);
  const debtUsd = Math.max(0, Number(d?.closingUsd) || 0);
  if (debtIqd <= 0 && debtUsd <= 0) {
    showToast('ئەم کۆمپانیایە هیچ قەرزێکی لەسەر نییە', 'info');
    return;
  }
  if (document.getElementById('stmtSupPayName')) document.getElementById('stmtSupPayName').textContent = sup.name || '-';
  if (document.getElementById('stmtSupPayDue')) {
    const parts = [`${Math.round(debtIqd).toLocaleString()} د.ع`];
    if (debtUsd > 0) parts.push(`$${debtUsd.toFixed(2)}`);
    document.getElementById('stmtSupPayDue').textContent = parts.join(' | ');
  }
  if (document.getElementById('stmtSupPayCurrency')) document.getElementById('stmtSupPayCurrency').value = 'IQD';
  if (document.getElementById('stmtSupPayAmount')) document.getElementById('stmtSupPayAmount').value = '';
  if (document.getElementById('stmtSupPayNotes')) document.getElementById('stmtSupPayNotes').value = '';
  openModal('stmtSupPayModal');
}

async function submitStmtPaySupplier() {
  const sup = window._supStmtSupplier;
  const d = window._supStmtLastData;
  if (!sup) return;

  const currency = document.getElementById('stmtSupPayCurrency')?.value || 'IQD';
  const amt = Number(document.getElementById('stmtSupPayAmount')?.value) || 0;
  const notes = String(document.getElementById('stmtSupPayNotes')?.value || '').trim() || 'دانەوەی قەرز بە کۆمپانیا';

  if (amt <= 0) {
    showToast('تکایە بڕێکی دروست بنووسە', 'error');
    return;
  }

  const maxIqd = Math.max(0, Number(sup.balance !== undefined ? sup.balance : d?.closingIqd) || 0);
  const maxUsd = Math.max(0, Number(d?.closingUsd) || 0);
  if (currency === 'IQD' && amt > maxIqd) {
    showToast(`نابێت بڕی پارەدان زیاتر بێت لە قەرزی ماوە (${Math.round(maxIqd).toLocaleString()} د.ع)`, 'error');
    return;
  }
  if (currency === 'USD' && amt > maxUsd) {
    showToast(`نابێت بڕی پارەدان زیاتر بێت لە قەرزی دۆلار ($${maxUsd.toFixed(2)})`, 'error');
    return;
  }

  const ratePerDollar = (typeof getExchangeRate === 'function' ? getExchangeRate() : 150000) / 100;
  const iqdEquiv = currency === 'USD' ? Math.round(amt * ratePerDollar) : amt;

  try {
    const result = await posApiCall(`/pos/suppliers/${sup.id}/payments`, 'POST', {
      amount: iqdEquiv,
      notes
    });
    if (!result || !result.success) {
      throw new Error(result?.message || 'هەڵە لە تۆمارکردنی پارەدان');
    }

    const supPayments = getPOSStorage('supplier_payments', []);
    const nowIso = new Date().toISOString();
    supPayments.unshift({
      id: result.data?.id || Date.now(),
      supplier_id: sup.id,
      amount: currency === 'IQD' ? amt : iqdEquiv,
      amount_iqd: currency === 'IQD' ? amt : 0,
      amount_usd: currency === 'USD' ? amt : 0,
      currency,
      date: nowIso,
      paid_at: nowIso,
      notes
    });
    setPOSStorage('supplier_payments', supPayments);

    closeModal('stmtSupPayModal');
    showToast('✅ پارەدان بە کۆمپانیا تۆمارکرا و لە قاسەش هەژمارکرا', 'success');
    await loadSupplierStatement();
  } catch (err) {
    showToast(err.message || 'هەڵە لە تۆمارکردنی پارەدانی کۆمپانیا', 'error');
  }
}

function printPurchaseStatementReport() {
  const d = window._supStmtLastData;
  if (!d || !d.supplier) {
    showToast('تکایە کۆمپانیایەک هەڵبژێرە', 'error');
    return;
  }
  const rangeLabel = (d.dateFrom || d.dateTo) ? `${d.dateFrom || '...'} بۆ ${d.dateTo || '...'}` : 'هەموو کاتەکان';
  const rowsHtml = (d.rows || []).map(r => {
    const plusStr = formatCashStmtAmountHtml(r.plus_iqd, r.plus_usd, '+', '');
    const minusStr = formatCashStmtAmountHtml(r.minus_iqd, r.minus_usd, '-', '');
    const balParts = [`${Math.round(r.running_iqd).toLocaleString()} د.ع`];
    if (Math.abs(r.running_usd) > 0.004) balParts.push(`$${r.running_usd.toFixed(2)}`);
    return `
      <tr>
        <td>${escapeHtml(r.displayDate || r.ymd || '—')}</td>
        <td>${escapeHtml(r.type)}</td>
        <td>${escapeHtml(r.desc)}</td>
        <td>${plusStr}</td>
        <td>${minusStr}</td>
        <td><strong>${balParts.join(' | ')}</strong></td>
      </tr>
    `;
  }).join('') || '<tr><td colspan="6" style="text-align:center">هیچ مامەڵەیەک نییە</td></tr>';

  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">Auto Part</div>
        <div class="a4-invoice-title">کەشف حسابی کڕین — ${escapeHtml(d.supplier.name)}</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>مۆبایل:</strong> ${escapeHtml(d.supplier.phone || '-')}</div>
        <div><strong>ماوە:</strong> ${escapeHtml(rangeLabel)}</div>
        <div><strong>بەرواری چاپ:</strong> ${getBaghdadTodayYMD()}</div>
      </div>
      <div class="a4-invoice-meta" style="margin-top:8px">
        <div><strong>سەرەتا:</strong> ${Math.round(d.openingIqd).toLocaleString()} د.ع | $${d.openingUsd.toFixed(2)}</div>
        <div><strong>کڕین (+):</strong> +${Math.round(d.totalInIqd).toLocaleString()} د.ع | +$${d.totalInUsd.toFixed(2)}</div>
        <div><strong>پارەدان (-):</strong> -${Math.round(d.totalOutIqd).toLocaleString()} د.ع | -$${d.totalOutUsd.toFixed(2)}</div>
        <div><strong>کۆتایی:</strong> ${Math.round(d.closingIqd).toLocaleString()} د.ع | $${d.closingUsd.toFixed(2)}</div>
      </div>
      <table class="a4-invoice-table">
        <thead><tr><th>بەروار</th><th>جۆری جوڵە</th><th>وەسف</th><th>بڕی کڕدراو (+)</th><th>پارەی دراو (-)</th><th>قەرزی ماوە</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}

// =============================================================
// 20. جەردی کڕدراوەکان (Purchases Audit)
// =============================================================
function computePurchaseAuditItems(purchaseItems, returnsList, { dateFrom = '', dateTo = '', supplierId = '', search = '' } = {}) {
  const inRange = rawDate => {
    if (!dateFrom && !dateTo) return true;
    const ymd = toBaghdadYMD(rawDate);
    if (!ymd) return false;
    if (dateFrom && ymd < dateFrom) return false;
    if (dateTo && ymd > dateTo) return false;
    return true;
  };

  const q = String(search || '').trim().toLowerCase();
  const byProduct = new Map();

  (purchaseItems || []).forEach(pi => {
    if (!pi) return;
    if (String(pi.status || '').toLowerCase() === 'cancelled') return;
    if (supplierId && String(pi.supplier_id || '') !== String(supplierId)) return;
    const rawDate = pi.purchased_at || pi.purchase_date || pi.created_at || '';
    if (!inRange(rawDate)) return;

    const qty = Number(pi.quantity) || 0;
    const unitCost = Number(pi.unit_cost) || 0;
    const totalCost = pi.total_cost !== undefined ? (Number(pi.total_cost) || 0) : (qty * unitCost);
    if (qty <= 0 && totalCost <= 0) return;

    const name = pi.product_name || pi.name || 'بەرهەمی نەناسراو';
    const code = pi.part_number || pi.barcode || '-';
    if (q && !`${name} ${code} ${pi.supplier_name || ''}`.toLowerCase().includes(q)) return;

    const key = pi.product_id != null ? String(pi.product_id) : `${name}|${code}`;
    const cur = byProduct.get(key) || {
      product_id: pi.product_id != null ? String(pi.product_id) : '',
      name,
      code,
      qty: 0,
      cost: 0
    };
    cur.qty += qty;
    cur.cost += totalCost;
    byProduct.set(key, cur);
  });

  (returnsList || []).forEach(ret => {
    if (!ret) return;
    if (supplierId && String(ret.supplier_id || '') !== String(supplierId)) return;
    const rawDate = ret.returned_at || ret.created_at || ret.date || '';
    if (!inRange(rawDate)) return;

    const rQty = Number(ret.quantity) || 0;
    const rCost = Number(ret.amount || ret.total_cost || ret.total_amount) || 0;
    if (rQty <= 0 && rCost <= 0) return;

    const pid = ret.product_id != null ? String(ret.product_id) : '';
    const target = pid ? byProduct.get(pid) : null;
    if (target) {
      target.qty = Math.max(0, target.qty - rQty);
      target.cost = Math.max(0, target.cost - rCost);
    }
  });

  return Array.from(byProduct.values())
    .filter(it => it.qty > 0 || it.cost > 0)
    .map(it => ({
      ...it,
      avgCost: it.qty > 0 ? Math.round(it.cost / it.qty) : 0
    }))
    .sort((a, b) => b.qty - a.qty);
}

function populatePurchaseAuditSupplierFilter(items, suppliers) {
  const select = document.getElementById('purchaseAuditSupplierFilter');
  if (!select) return;
  const current = select.value;
  const map = new Map();
  (suppliers || []).forEach(s => {
    if (s && s.id != null) map.set(String(s.id), s.name || `#${s.id}`);
  });
  (items || []).forEach(pi => {
    if (pi && pi.supplier_id != null && !map.has(String(pi.supplier_id))) {
      map.set(String(pi.supplier_id), pi.supplier_name || `#${pi.supplier_id}`);
    }
  });
  const opts = Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  select.innerHTML = '<option value="">هەموو کۆمپانیاکان</option>' +
    opts.map(([id, name]) => `<option value="${escapeHtml(id)}">${escapeHtml(name)}</option>`).join('');
  if (current && map.has(current)) select.value = current;
}

function applyPurchaseAuditFilters() {
  const tbody = document.getElementById('purchaseAuditTableBody');
  const tfoot = document.getElementById('purchaseAuditTableFoot');
  if (!tbody) return;

  const dateFrom = document.getElementById('purchaseAuditDateFrom')?.value || '';
  const dateTo = document.getElementById('purchaseAuditDateTo')?.value || '';
  const supplierId = document.getElementById('purchaseAuditSupplierFilter')?.value || '';
  const search = document.getElementById('purchaseAuditSearch')?.value || '';

  if (dateFrom && dateTo && dateFrom > dateTo) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:#f87171">بەرواری دەستپێک دەبێت پێش بەرواری کۆتایی بێت.</td></tr>';
    if (tfoot) tfoot.innerHTML = '';
    window._purchaseAuditFiltered = [];
    return;
  }

  const rawItems = window._purchaseAuditRawItems || [];
  const returnsList = window._purchaseAuditReturns || [];
  const list = computePurchaseAuditItems(rawItems, returnsList, { dateFrom, dateTo, supplierId, search });
  window._purchaseAuditFiltered = list;

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:#94a3b8">هیچ کاڵایەکی کڕدراو لەم فلتەرەدا نییە.</td></tr>';
    if (tfoot) tfoot.innerHTML = '';
    return;
  }

  let sumQty = 0;
  let sumCost = 0;
  tbody.innerHTML = list.map(it => {
    sumQty += it.qty;
    sumCost += it.cost;
    return `
      <tr>
        <td><strong>${escapeHtml(it.name)}</strong></td>
        <td><code>${escapeHtml(it.code)}</code></td>
        <td class="tabular-nums" style="font-weight:800;color:#60a5fa">${it.qty.toLocaleString()} دانە</td>
        <td class="tabular-nums" style="font-weight:800;color:#4ade80">${Math.round(it.cost).toLocaleString()} د.ع</td>
        <td class="tabular-nums">${it.avgCost.toLocaleString()} د.ع</td>
      </tr>
    `;
  }).join('');

  if (tfoot) {
    const overallAvg = sumQty > 0 ? Math.round(sumCost / sumQty) : 0;
    tfoot.innerHTML = `
      <tr style="font-weight:900;border-top:2px solid var(--ds-border, #2A3550)">
        <td colspan="2">کۆی گشتی (${list.length} کاڵا)</td>
        <td class="tabular-nums" style="color:#60a5fa">${sumQty.toLocaleString()} دانە</td>
        <td class="tabular-nums" style="color:#4ade80">${Math.round(sumCost).toLocaleString()} د.ع</td>
        <td class="tabular-nums">${overallAvg.toLocaleString()} د.ع</td>
      </tr>
    `;
  }
}

function clearPurchaseAuditFilters() {
  if (document.getElementById('purchaseAuditDateFrom')) document.getElementById('purchaseAuditDateFrom').value = '';
  if (document.getElementById('purchaseAuditDateTo')) document.getElementById('purchaseAuditDateTo').value = '';
  if (document.getElementById('purchaseAuditSupplierFilter')) document.getElementById('purchaseAuditSupplierFilter').value = '';
  if (document.getElementById('purchaseAuditSearch')) document.getElementById('purchaseAuditSearch').value = '';
  applyPurchaseAuditFilters();
}

function exportPurchaseAuditToExcel() {
  const list = window._purchaseAuditFiltered || [];
  if (!list.length) {
    showToast('هیچ داتایەک نییە بۆ هەناردەکردن', 'error');
    return;
  }
  if (typeof XLSX === 'undefined') {
    showToast('کتێبخانەی Excel بەردەست نییە', 'error');
    return;
  }
  const sheetRows = list.map(it => ({
    'ناوی بەرهەم': it.name,
    'کۆدی پارچە': it.code,
    'کۆی دانەی کڕدراو': it.qty,
    'کۆی تێچووی کڕین (IQD)': Math.round(it.cost),
    'تێکڕای نرخی کڕین (IQD)': it.avgCost
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  XLSX.utils.book_append_sheet(wb, ws, 'PurchasedItems');
  XLSX.writeFile(wb, `autopart_purchased_items_${getBaghdadTodayYMD()}.xlsx`);
}

function printPurchaseAuditReport() {
  const list = window._purchaseAuditFiltered || [];
  if (!list.length) {
    showToast('هیچ داتایەک نییە بۆ چاپکردن', 'error');
    return;
  }
  const dateFrom = document.getElementById('purchaseAuditDateFrom')?.value || '';
  const dateTo = document.getElementById('purchaseAuditDateTo')?.value || '';
  const supSel = document.getElementById('purchaseAuditSupplierFilter');
  const supLabel = supSel && supSel.selectedIndex >= 0 ? supSel.options[supSel.selectedIndex].textContent : 'هەموو کۆمپانیاکان';
  const rangeLabel = (dateFrom || dateTo) ? `${dateFrom || '...'} بۆ ${dateTo || '...'}` : 'هەموو کاتەکان';

  let sumQty = 0;
  let sumCost = 0;
  const rowsHtml = list.map(it => {
    sumQty += it.qty;
    sumCost += it.cost;
    return `
      <tr>
        <td>${escapeHtml(it.name)}</td>
        <td>${escapeHtml(it.code)}</td>
        <td>${it.qty.toLocaleString()} دانە</td>
        <td>${Math.round(it.cost).toLocaleString()} د.ع</td>
        <td>${it.avgCost.toLocaleString()} د.ع</td>
      </tr>
    `;
  }).join('');

  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">Auto Part</div>
        <div class="a4-invoice-title">جەردی کڕدراوەکان (کاڵای کڕدراو)</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>ماوە:</strong> ${escapeHtml(rangeLabel)}</div>
        <div><strong>کۆمپانیا:</strong> ${escapeHtml(supLabel)}</div>
        <div><strong>بەرواری چاپ:</strong> ${getBaghdadTodayYMD()}</div>
      </div>
      <table class="a4-invoice-table">
        <thead><tr><th>ناوی بەرهەم</th><th>کۆدی پارچە</th><th>کۆی دانەی کڕدراو</th><th>کۆی تێچووی کڕین (IQD)</th><th>تێکڕای نرخی کڕین</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr>
            <td colspan="2"><strong>کۆی گشتی</strong></td>
            <td><strong>${sumQty.toLocaleString()} دانە</strong></td>
            <td><strong>${Math.round(sumCost).toLocaleString()} د.ع</strong></td>
            <td><strong>${(sumQty > 0 ? Math.round(sumCost / sumQty) : 0).toLocaleString()} د.ع</strong></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}

async function loadPurchaseAudit() {
  const tbody = document.getElementById('purchaseAuditTableBody');
  if (!tbody) return;

  const [itemsRes, supRes] = await Promise.all([
    fetch('/api/pos/purchase-items').then(r => r.json()).catch(() => null),
    posApiCall('/pos/suppliers').catch(() => null)
  ]);

  const rawItems = (itemsRes && itemsRes.success && Array.isArray(itemsRes.data)) ? itemsRes.data : [];
  const suppliers = (supRes && supRes.success && Array.isArray(supRes.data)) ? supRes.data : cachedCompanyDebts;
  const returnsList = getPOSStorage('purchase_returns', []);

  window._purchaseAuditRawItems = rawItems;
  window._purchaseAuditReturns = returnsList;
  populatePurchaseAuditSupplierFilter(rawItems, suppliers);
  applyPurchaseAuditFilters();
}

// =============================================================
// 21. ڕاپۆرتی پارە (Financial Statement)
// =============================================================
async function loadMoneyReport() {
  window._cachedMoneyReportData = await fetchSharedFinancialSources();
  renderMoneyReport();
}

function renderMoneyReport() {
  const fromDate = document.getElementById('moneyReportDateFrom')?.value || '';
  const toDate = document.getElementById('moneyReportDateTo')?.value || '';
  const data = window._cachedMoneyReportData || { products: [], sales: [], returnsList: [], installments: [], expenses: [] };

  const summary = computeProfitsData({
    ...data,
    fromDate,
    toDate
  });
  window._lastMoneyReportSummary = { ...summary, fromDate, toDate };

  if (document.getElementById('finReportSales')) {
    document.getElementById('finReportSales').textContent = `${summary.totalRev.toLocaleString()} د.ع`;
  }
  if (document.getElementById('finReportCost')) {
    document.getElementById('finReportCost').textContent = `${summary.totalCost.toLocaleString()} د.ع`;
  }
  if (document.getElementById('finReportGross')) {
    const gEl = document.getElementById('finReportGross');
    gEl.textContent = `${summary.grossProfit >= 0 ? '+' : '-'}${Math.abs(summary.grossProfit).toLocaleString()} د.ع`;
    gEl.style.color = summary.grossProfit >= 0 ? '#60a5fa' : '#f87171';
  }
  if (document.getElementById('finReportExpenses')) {
    document.getElementById('finReportExpenses').textContent = `${summary.totalExp.toLocaleString()} د.ع`;
  }
  const netEl = document.getElementById('finReportNet');
  const netLbl = document.getElementById('finReportNetLabel');
  const isLoss = summary.netProfit < 0;
  if (netLbl) {
    netLbl.textContent = isLoss ? 'زیانی کۆتایی (زیان):' : 'قازانجی سافی کۆتایی (Net Income):';
    netLbl.style.color = isLoss ? '#f87171' : '';
  }
  if (netEl) {
    netEl.textContent = isLoss
      ? `-${Math.abs(summary.netProfit).toLocaleString()} د.ع (زیان)`
      : `+${summary.netProfit.toLocaleString()} د.ع`;
    netEl.style.color = isLoss ? '#f87171' : '#4ade80';
  }
}

function clearMoneyReportFilters() {
  if (document.getElementById('moneyReportDateFrom')) document.getElementById('moneyReportDateFrom').value = '';
  if (document.getElementById('moneyReportDateTo')) document.getElementById('moneyReportDateTo').value = '';
  renderMoneyReport();
}

function printMoneyReport() {
  const s = window._lastMoneyReportSummary;
  if (!s) {
    showToast('هیچ داتایەک نییە بۆ چاپکردن', 'error');
    return;
  }
  const rangeLabel = (s.fromDate || s.toDate) ? `${s.fromDate || '...'} بۆ ${s.toDate || '...'}` : 'هەموو کاتەکان';
  const isLoss = s.netProfit < 0;
  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">Auto Part</div>
        <div class="a4-invoice-title">ڕاپۆرتی گشتی دارایی و داهات (Financial Statement)</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>ماوە:</strong> ${escapeHtml(rangeLabel)}</div>
        <div><strong>بەرواری چاپ:</strong> ${getBaghdadTodayYMD()}</div>
      </div>
      <table class="a4-invoice-table">
        <tbody>
          <tr><td>کۆی گشتی داهاتی فرۆشتن (دوای گەڕانەوە)</td><td><strong>${s.totalRev.toLocaleString()} د.ع</strong></td></tr>
          <tr><td>تێچووی کڕینی کاڵای فرۆشراو (COGS)</td><td><strong>${s.totalCost.toLocaleString()} د.ع</strong></td></tr>
          <tr><td>قازانجی بەر لە مەسروف (Gross Profit)</td><td><strong>${s.grossProfit >= 0 ? '+' : '-'}${Math.abs(s.grossProfit).toLocaleString()} د.ع</strong></td></tr>
          <tr><td>کۆی مەسروفاتی دوکان</td><td><strong>${s.totalExp.toLocaleString()} د.ع</strong></td></tr>
          <tr>
            <td><strong>${isLoss ? 'زیانی کۆتایی (زیان)' : 'قازانجی سافی کۆتایی (Net Income)'}</strong></td>
            <td style="color:${isLoss ? '#dc2626' : '#16a34a'}"><strong>${isLoss ? `-${Math.abs(s.netProfit).toLocaleString()} د.ع (زیان)` : `+${s.netProfit.toLocaleString()} د.ع`}</strong></td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}

// =============================================================
// =============================================================
// 22. جەردکردن (Stocktaking & Reconciliation)
// =============================================================
const STOCKTAKING_DRAFT_KEY = 'autopart_stocktaking_draft';
let _stocktakingProducts = [];
let _stocktakingDraft = {}; // { [productId]: { counted_qty, baseline_sys_qty, reason } }
let _activeStocktakingShelf = '';

function printStocktakingReport() {
  const products = _stocktakingProducts.length ? _stocktakingProducts : getPOSStorage('products', []);
  if (!products.length) {
    showToast('هیچ کاڵایەک نییە بۆ چاپکردن', 'error');
    return;
  }
  const rowsHtml = products.map((p, i) => {
    const entry = _stocktakingDraft[String(p.id)];
    const sysQty = Number(p.quantity) || 0;
    const counted = entry ? entry.counted_qty : '';
    const diff = entry ? (Number(entry.counted_qty) - sysQty) : '';
    return `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(p.name || '')}</td>
        <td>${escapeHtml(p.part_number || p.barcode || '-')}</td>
        <td>${escapeHtml(p.shelf_code || '-')}</td>
        <td>${sysQty}</td>
        <td>${counted === '' ? '—' : counted}</td>
        <td>${diff === '' ? '—' : (diff > 0 ? `+${diff}` : diff)}</td>
      </tr>
    `;
  }).join('');
  const html = `
    <div class="a4-invoice" dir="rtl">
      <div class="a4-invoice-header">
        <div class="a4-invoice-company">Auto Part</div>
        <div class="a4-invoice-title">فۆڕمی جەردکردنی مەخزەن (Stocktaking)</div>
      </div>
      <div class="a4-invoice-meta">
        <div><strong>بەرواری چاپ:</strong> ${getBaghdadTodayYMD()}</div>
        <div><strong>کۆی کاڵاکان:</strong> ${products.length}</div>
      </div>
      <table class="a4-invoice-table">
        <thead><tr><th>#</th><th>ناوی کاڵا</th><th>کۆد</th><th>ڕەفە</th><th>سیستەم</th><th>ژمارەی ڕاستی</th><th>جیاوازی</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
  if (typeof printA4HtmlBlock === 'function') printA4HtmlBlock(html);
  else window.print();
}

function loadStocktakingDraft() {
  try {
    const raw = localStorage.getItem(STOCKTAKING_DRAFT_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveStocktakingDraft() {
  try {
    localStorage.setItem(STOCKTAKING_DRAFT_KEY, JSON.stringify(_stocktakingDraft));
  } catch (e) {}
}

function clearStocktakingDraft() {
  if (Object.keys(_stocktakingDraft).length > 0 && !confirm('ئایا دڵنیایت لە پاککردنەوەی هەموو ژمارە تۆمارکراوەکانی ڕەشنووس؟')) {
    return;
  }
  _stocktakingDraft = {};
  saveStocktakingDraft();
  loadStocktaking();
  showToast('ڕەشنووسی جەردکردن پاککرایەوە', 'info');
}

function clearStocktakingShelfFilter() {
  _activeStocktakingShelf = '';
  const wrap = document.getElementById('stocktakingShelfChipWrap');
  if (wrap) wrap.style.display = 'none';
  filterStocktakingTable();
}

async function loadStocktaking() {
  const tbody = document.getElementById('stocktakingTableBody');
  if (!tbody) return;

  let products = [];
  try {
    const res = await apiCall('/products?limit=10000');
    if (res && res.success && Array.isArray(res.data)) {
      products = res.data;
      setPOSStorage('products', products);
    }
  } catch (e) {
    products = getPOSStorage('products', INITIAL_PRODUCTS);
  }
  if (!products.length) products = getPOSStorage('products', INITIAL_PRODUCTS);
  _stocktakingProducts = products;
  _stocktakingDraft = loadStocktakingDraft();

  tbody.innerHTML = products.map((p) => {
    const code = typeof getProductScanCode === 'function' ? getProductScanCode(p) : (p.barcode || p.part_number || `AP-${p.id}`);
    const shelf = p.location || 'A-01';
    const draftEntry = _stocktakingDraft[String(p.id)];
    const hasCount = draftEntry && draftEntry.counted_qty !== '' && draftEntry.counted_qty !== null && draftEntry.counted_qty !== undefined;
    const baselineSys = hasCount && Number.isFinite(Number(draftEntry.baseline_sys_qty))
      ? Number(draftEntry.baseline_sys_qty)
      : (Number(p.quantity) || 0);
    const inputVal = hasCount ? Number(draftEntry.counted_qty) : '';

    return `
      <tr id="stockRow_${p.id}" data-id="${p.id}" data-sys="${baselineSys}" data-shelf="${escapeHtml(String(shelf).toLowerCase())}" data-search="${escapeHtml(String((p.name || '') + ' ' + code + ' ' + shelf).toLowerCase())}">
        <td><strong>${escapeHtml(p.name || '')}</strong></td>
        <td><code>${escapeHtml(code)}</code></td>
        <td><span class="badge badge-info">${escapeHtml(shelf)}</span></td>
        <td class="tabular-nums" style="font-weight:700">${Number(p.quantity) || 0}</td>
        <td>
          <input type="number" min="0" step="1" class="stock-count-input tabular-nums" id="stockInp_${p.id}" value="${inputVal}" placeholder="نەژمێردراو" oninput="onStocktakingInputChange(${p.id})">
        </td>
        <td id="stockDiff_${p.id}" class="tabular-nums" style="font-weight:800;color:var(--ds-muted)">—</td>
        <td id="stockStatus_${p.id}"><span class="badge" style="background:var(--ds-raised);color:var(--ds-muted);border:1px solid var(--ds-border)">نەژمێردراوە</span></td>
      </tr>
    `;
  }).join('');

  products.forEach(p => {
    if (_stocktakingDraft[String(p.id)]) {
      renderStocktakingRowState(p.id);
    }
  });

  updateStocktakingSummaryCounters();
  filterStocktakingTable();
  setTimeout(() => document.getElementById('stocktakingScanInput')?.focus(), 120);
}

function renderStocktakingRowState(id) {
  const inp = document.getElementById(`stockInp_${id}`);
  const row = document.getElementById(`stockRow_${id}`);
  const diffEl = document.getElementById(`stockDiff_${id}`);
  const statEl = document.getElementById(`stockStatus_${id}`);
  if (!inp || !row || !diffEl || !statEl) return;

  const raw = String(inp.value).trim();
  if (raw === '') {
    diffEl.style.color = 'var(--ds-muted)';
    diffEl.textContent = '—';
    statEl.innerHTML = '<span class="badge" style="background:var(--ds-raised);color:var(--ds-muted);border:1px solid var(--ds-border)">نەژمێردراوە</span>';
    return;
  }

  const sysVal = Number(row.getAttribute('data-sys')) || 0;
  const actualVal = Number(raw);
  const diff = actualVal - sysVal;

  if (diff === 0) {
    diffEl.style.color = 'var(--ds-success)';
    diffEl.textContent = '0 (یەکسانە)';
    statEl.innerHTML = '<span class="badge badge-success">هاوتایە</span>';
  } else if (diff > 0) {
    diffEl.style.color = 'var(--ds-primary)';
    diffEl.textContent = `+${diff} (زیادی)`;
    statEl.innerHTML = '<span class="badge badge-info">زیادی هەیە</span>';
  } else {
    diffEl.style.color = 'var(--ds-danger)';
    diffEl.textContent = `${diff} (کەمی)`;
    statEl.innerHTML = '<span class="badge badge-danger">کەمی هەیە</span>';
  }
}

function updateStocktakingSummaryCounters() {
  const rows = document.querySelectorAll('#stocktakingTableBody tr[data-id]');
  let counted = 0;
  let matched = 0;
  let diffCount = 0;
  let uncounted = 0;

  rows.forEach(row => {
    const id = row.getAttribute('data-id');
    const sysVal = Number(row.getAttribute('data-sys')) || 0;
    const inp = document.getElementById(`stockInp_${id}`);
    const raw = String(inp?.value ?? '').trim();
    if (raw === '') {
      uncounted++;
    } else {
      counted++;
      const actualVal = Number(raw);
      if (actualVal === sysVal) matched++;
      else diffCount++;
    }
  });

  if (document.getElementById('stocktakingTotalItems')) document.getElementById('stocktakingTotalItems').textContent = rows.length;
  if (document.getElementById('stocktakingCounted')) document.getElementById('stocktakingCounted').textContent = counted;
  if (document.getElementById('stocktakingMatched')) document.getElementById('stocktakingMatched').textContent = matched;
  if (document.getElementById('stocktakingDiffs')) document.getElementById('stocktakingDiffs').textContent = diffCount;
  if (document.getElementById('stocktakingUncounted')) document.getElementById('stocktakingUncounted').textContent = uncounted;
}

function filterStocktakingTable() {
  const q = (document.getElementById('stocktakingFilterInput')?.value || '').trim().toLowerCase();
  const shelfFilter = _activeStocktakingShelf.toLowerCase();
  document.querySelectorAll('#stocktakingTableBody tr[data-id]').forEach(row => {
    const hay = row.getAttribute('data-search') || '';
    const shelf = row.getAttribute('data-shelf') || '';
    const matchText = !q || hay.includes(q);
    const matchShelf = !shelfFilter || shelf === shelfFilter;
    row.style.display = (matchText && matchShelf) ? '' : 'none';
  });
}

function onStocktakingScanKeydown(event) {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  const input = document.getElementById('stocktakingScanInput');
  const code = (input?.value || '').trim();
  if (!code) return;
  processStocktakingScan(code);
  if (input) {
    input.value = '';
    input.focus();
  }
}

function startStocktakingScanner() {
  if (typeof startBarcodeScanner !== 'function') return;
  startBarcodeScanner((code) => {
    processStocktakingScan(code);
  });
}

function processStocktakingScan(rawCode) {
  const code = String(rawCode || '').trim();
  if (!code) return;
  const products = _stocktakingProducts.length ? _stocktakingProducts : getPOSStorage('products', INITIAL_PRODUCTS);

  const found = typeof findProductByScanCode === 'function'
    ? findProductByScanCode(products, code)
    : products.find(p =>
        String(p.barcode || '').toLowerCase() === code.toLowerCase() ||
        String(p.part_number || '').toLowerCase() === code.toLowerCase()
      );

  // Check if scanned code is a shelf code (SHELF:... or matches any product's shelf location)
  if (!found) {
    const shelfCandidate = code.replace(/^shelf[:\-]\s*/i, '').trim().toLowerCase();
    const shelfMatches = products.filter(p => String(p.location || '').trim().toLowerCase() === shelfCandidate);
    if (shelfMatches.length > 0) {
      _activeStocktakingShelf = shelfCandidate;
      const chipWrap = document.getElementById('stocktakingShelfChipWrap');
      const chip = document.getElementById('stocktakingShelfChip');
      if (chip) chip.textContent = `ڕەفە: ${shelfMatches[0].location} (${shelfMatches.length} کاڵا)`;
      if (chipWrap) chipWrap.style.display = 'inline-flex';
      filterStocktakingTable();
      showToast(`📍 تەنها کاڵاکانی ڕەفەی "${shelfMatches[0].location}" پیشاندرا`, 'info');
      return;
    }
    showToast(`⚠️ هیچ کاڵا یان ڕەفەیەک نەدۆزرایەوە بۆ کۆدی: ${code}`, 'error');
    return;
  }

  const inp = document.getElementById(`stockInp_${found.id}`);
  const row = document.getElementById(`stockRow_${found.id}`);
  if (!inp || !row) return;

  const rawCur = String(inp.value).trim();
  const nextVal = rawCur === '' ? 1 : ((Number(rawCur) || 0) + 1);
  inp.value = nextVal;
  onStocktakingInputChange(found.id);

  row.style.display = '';
  row.classList.remove('stock-row-scanned');
  void row.offsetWidth;
  row.classList.add('stock-row-scanned');
  row.scrollIntoView({ behavior: 'smooth', block: 'center' });

  showToast(`✅ ${found.name} (+1) -> ژمارەی فیعلی: ${nextVal}`, 'success');
}

function onStocktakingInputChange(id) {
  const inp = document.getElementById(`stockInp_${id}`);
  const row = document.getElementById(`stockRow_${id}`);
  if (!inp || !row) return;

  const raw = String(inp.value).trim();
  const key = String(id);
  if (raw === '') {
    delete _stocktakingDraft[key];
  } else {
    const val = Math.max(0, Math.floor(Number(raw) || 0));
    inp.value = val;
    const existing = _stocktakingDraft[key];
    const baselineSys = existing && Number.isFinite(Number(existing.baseline_sys_qty))
      ? Number(existing.baseline_sys_qty)
      : (Number(row.getAttribute('data-sys')) || 0);
    row.setAttribute('data-sys', String(baselineSys));
    _stocktakingDraft[key] = {
      counted_qty: val,
      baseline_sys_qty: baselineSys,
      reason: existing?.reason || ''
    };
  }
  saveStocktakingDraft();
  renderStocktakingRowState(id);
  updateStocktakingSummaryCounters();
}

function openStocktakingApproveModal() {
  const entries = Object.entries(_stocktakingDraft).filter(([, v]) => v && v.counted_qty !== '' && v.counted_qty !== null && v.counted_qty !== undefined);
  if (!entries.length) {
    showToast('⚠️ هیچ کاڵایەک نەژمێردراوە بۆ پەسەندکردن', 'warning');
    return;
  }

  const tbody = document.getElementById('stocktakingApproveListBody');
  if (!tbody) return;

  tbody.innerHTML = entries.map(([pid, entry]) => {
    const prod = _stocktakingProducts.find(p => String(p.id) === String(pid)) || { name: `#${pid}` };
    const baseline = Number(entry.baseline_sys_qty) || 0;
    const counted = Number(entry.counted_qty) || 0;
    const delta = counted - baseline;
    const deltaLabel = delta === 0 ? '0' : (delta > 0 ? `+${delta}` : `${delta}`);
    const deltaColor = delta === 0 ? 'var(--ds-success)' : (delta > 0 ? 'var(--ds-primary)' : 'var(--ds-danger)');
    return `
      <tr data-pid="${pid}">
        <td><strong>${escapeHtml(prod.name || '')}</strong></td>
        <td class="tabular-nums">${baseline}</td>
        <td class="tabular-nums"><strong>${counted}</strong></td>
        <td class="tabular-nums" style="font-weight:800;color:${deltaColor}">${deltaLabel}</td>
        <td>
          <input type="text" class="stock-approve-reason" data-pid="${pid}" value="${escapeHtml(entry.reason || (delta === 0 ? 'هاوتایە' : ''))}" placeholder="${delta !== 0 ? 'هۆکاری جیاوازی بنووسە (پێویستە)...' : 'هاوتایە'}" ${delta !== 0 ? 'required' : ''} style="width:100%;min-height:36px">
        </td>
      </tr>
    `;
  }).join('');

  if (document.getElementById('stocktakingSessionNote')) document.getElementById('stocktakingSessionNote').value = '';
  openModal('stocktakingApproveModal');
}

async function confirmApproveStocktaking(event) {
  event.preventDefault();
  const reasonInputs = [...document.querySelectorAll('.stock-approve-reason')];
  const items = [];

  for (const inp of reasonInputs) {
    const pid = Number(inp.dataset.pid);
    const entry = _stocktakingDraft[String(pid)];
    if (!entry) continue;
    const baseline = Number(entry.baseline_sys_qty) || 0;
    const counted = Number(entry.counted_qty) || 0;
    const delta = counted - baseline;
    const reason = (inp.value || '').trim();
    if (delta !== 0 && !reason) {
      showToast('⚠️ تکایە هۆکار بنووسە بۆ هەموو کاڵا جیاوازەکان', 'warning');
      inp.focus();
      return;
    }
    entry.reason = reason;
    items.push({
      product_id: pid,
      counted_qty: counted,
      baseline_sys_qty: baseline,
      reason: reason || 'هاوتایە'
    });
  }
  saveStocktakingDraft();

  if (!items.length) return;
  let countedBy = 'Admin';
  try {
    const u = JSON.parse(localStorage.getItem('autopart_auth_user') || '{}');
    countedBy = u.fullName || u.username || 'Admin';
  } catch (e) {}

  const btn = document.getElementById('stocktakingConfirmBtn');
  if (btn) btn.disabled = true;
  try {
    const res = await fetch('/api/pos/stocktaking/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        counted_by: countedBy,
        notes: document.getElementById('stocktakingSessionNote')?.value.trim() || '',
        items
      })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      showToast(json.message || 'هەڵە لە پەسەندکردنی جەردکردن', 'error');
      return;
    }
    _stocktakingDraft = {};
    saveStocktakingDraft();
    closeModal('stocktakingApproveModal');
    showToast(`✅ ${json.message || 'جەردکردن بە سەرکەوتوویی پەسەند کرا'}`, 'success');
    await loadStocktaking();
    if (typeof loadDashboard === 'function') loadDashboard();
  } catch (e) {
    showToast('هەڵە لە پەیوەندی بە سێرڤەر', 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function openStocktakingHistoryModal() {
  const tbody = document.getElementById('stocktakingHistoryBody');
  if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:20px">باردەکرێت...</td></tr>';
  openModal('stocktakingHistoryModal');
  try {
    const res = await fetch('/api/pos/stocktaking/history');
    const json = await res.json().catch(() => ({}));
    const rows = (json && json.success && Array.isArray(json.data)) ? json.data : [];
    if (!tbody) return;
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--ds-muted)">هیچ مێژوویەکی جەرد نییە</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => {
      const d = Number(r.delta_qty) || 0;
      const dStr = d === 0 ? '0' : (d > 0 ? `+${d}` : `${d}`);
      const dColor = d === 0 ? 'var(--ds-success)' : (d > 0 ? 'var(--ds-primary)' : 'var(--ds-danger)');
      return `
        <tr>
          <td class="tabular-nums">${escapeHtml(r.created_at || '-')}</td>
          <td>${escapeHtml(r.counted_by || 'Admin')}</td>
          <td><strong>${escapeHtml(r.product_name || '')}</strong></td>
          <td class="tabular-nums">${Number(r.old_qty) || 0}</td>
          <td class="tabular-nums"><strong>${Number(r.new_qty) || 0}</strong></td>
          <td class="tabular-nums" style="font-weight:800;color:${dColor}">${dStr}</td>
          <td>${escapeHtml(r.reason || '-')}</td>
        </tr>
      `;
    }).join('');
  } catch (e) {
    if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--ds-danger)">هەڵە لە هێنانی مێژوو</td></tr>';
  }
}

function reconcileStocktaking() {
  openStocktakingApproveModal();
}

// =============================================================
// 23. بەکارهێنەری سیستم (System Users)
// =============================================================
function loadSystemUsers() {
  const tbody = document.getElementById('systemUsersTableBody');
  if (!tbody) return;

  const users = getPOSStorage('system_users', [
    { id: 1, username: 'admin', fullName: 'ئەدمینی سەرەکی', role: 'admin', status: 'active', createdAt: '2026-01-01' },
    { id: 2, username: 'cashier1', fullName: 'کارمەندی فرۆشتن', role: 'cashier', status: 'active', createdAt: '2026-02-15' }
  ]);

  tbody.innerHTML = users.map(u => `
    <tr>
      <td><strong>${u.username}</strong></td>
      <td>${u.fullName}</td>
      <td><span class="pos-badge ${u.role === 'admin' ? 'info' : 'warning'}">${u.role === 'admin' ? 'بەڕێوەبەر (Admin)' : 'کاشێر (Cashier)'}</span></td>
      <td><span class="pos-badge success">🟢 چالاکە</span></td>
      <td>${u.createdAt}</td>
      <td>
        ${u.username !== 'admin' ? `<button class="btn btn-outline btn-sm" onclick="deleteUser(${u.id})">سڕینەوە</button>` : '<span style="color:#64748b;font-size:12px">پارێزراوە</span>'}
      </td>
    </tr>
  `).join('');
}

function openAddUserModal() {
  openModal('posAddUserModal');
}

function submitNewUser() {
  const u = document.getElementById('newUsername')?.value.trim();
  const f = document.getElementById('newUserFullName')?.value.trim();
  const p = document.getElementById('newUserPassword')?.value;
  const r = document.getElementById('newUserRole')?.value || 'cashier';

  if (!u || !f || !p) {
    showToast('⚠️ تکایە هەموو خانەکان پڕبکەرەوە', 'warning');
    return;
  }

  const users = getPOSStorage('system_users', []);
  users.push({
    id: Date.now(),
    username: u,
    fullName: f,
    role: r,
    status: 'active',
    createdAt: new Date().toISOString().slice(0, 10)
  });
  setPOSStorage('system_users', users);

  closeModal('posAddUserModal');
  showToast('✅ بەکارهێنەری نوێ زیادکرا', 'success');
  loadSystemUsers();
}

function deleteUser(id) {
  let users = getPOSStorage('system_users', []);
  users = users.filter(u => u.id !== id);
  setPOSStorage('system_users', users);
  showToast('بەکارهێنەر سڕایەوە', 'info');
  loadSystemUsers();
}

// =============================================================
// 24. پاشەکەوتی داتاکان (Data Backup & Restore)
// =============================================================
function triggerPosBackup() {
  showToast('💾 ئامادەکردنی باکئەپی داتاکان...', 'info');

  const backup = {
    system: 'Auto Part POS V6.0.1',
    date: new Date().toISOString(),
    data: {
      products: getPOSStorage('products', INITIAL_PRODUCTS),
      categories: getPOSStorage('categories', INITIAL_CATEGORIES),
      companies: getPOSStorage('companies', INITIAL_COMPANIES),
      sales: getPOSStorage('sales', cachedInvoicesList),
      expenses: getPOSStorage('pos_expenses', []),
      debtors: getPOSStorage('debtors_records', []),
      safe_transfers: getPOSStorage('safe_transfers', []),
      installments: getPOSStorage('installment_contracts', [])
    }
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `autopart_backup_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  setTimeout(() => showToast('✅ باکئەپ بە سەرکەوتوویی دابەزی', 'success'), 600);
}

function handleRestoreBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed.data) {
        if (parsed.data.products) setPOSStorage('products', parsed.data.products);
        if (parsed.data.categories) setPOSStorage('categories', parsed.data.categories);
        if (parsed.data.companies) setPOSStorage('companies', parsed.data.companies);
        if (parsed.data.sales) setPOSStorage('sales', parsed.data.sales);
        if (parsed.data.expenses) setPOSStorage('pos_expenses', parsed.data.expenses);
        if (parsed.data.debtors) setPOSStorage('debtors_records', parsed.data.debtors);

        showToast('✅ داتاکان لە باکئەپەوە بە سەرکەوتوویی گەڕێندرانەوە!', 'success');
        setTimeout(() => window.location.reload(), 1000);
      } else {
        showToast('⚠️ فایلی باکئەپ شێوازی دروست نییە', 'error');
      }
    } catch (err) {
      showToast('هەڵە لە خوێندنەوەی باکئەپ: ' + err.message, 'error');
    }
  };
  reader.readAsText(file);
}

// =============================================================
// SAFE POS EXPENSES LOGIC (پارە سەرفکردن)
// =============================================================
let safeExpensesData = [];

function initSafePosExpenses() {
  const dInput = document.getElementById('safeExpenseDate');
  if (dInput && !dInput.value) {
    dInput.value = new Date().toISOString().slice(0, 10);
  }
}

function onSafeExpenseIqdChange(iqdVal) {
  const iqd = parseFloat(iqdVal) || 0;
  const rate100 = (typeof getExchangeRate === 'function') ? getExchangeRate() : 169600;
  const ratePerDollar = rate100 / 100;
  const usdInput = document.getElementById('safeExpenseUsd');
  if (usdInput && iqd > 0 && ratePerDollar > 0) {
    usdInput.value = (iqd / ratePerDollar).toFixed(2);
  } else if (usdInput && iqd === 0) {
    usdInput.value = '';
  }
}

function onSafeExpenseUsdChange(usdVal) {
  const usd = parseFloat(usdVal) || 0;
  const rate100 = (typeof getExchangeRate === 'function') ? getExchangeRate() : 169600;
  const ratePerDollar = rate100 / 100;
  const iqdInput = document.getElementById('safeExpenseIqd');
  if (iqdInput && usd > 0 && ratePerDollar > 0) {
    iqdInput.value = Math.round(usd * ratePerDollar);
  } else if (iqdInput && usd === 0) {
    iqdInput.value = '';
  }
}

function setSafeExpenseCategory(catName) {
  const catSelect = document.getElementById('safeExpenseCategory');
  if (catSelect) catSelect.value = catName;
}

async function loadSafeExpenses() {
  try {
    const showAll = document.getElementById('safeExpenseShowAll')?.checked;
    const fFrom = document.getElementById('safeExpenseFilterFrom')?.value;
    const fTo = document.getElementById('safeExpenseFilterTo')?.value;
    const fCat = document.getElementById('safeExpenseFilterCategory')?.value;

    let url = `/api/expenses?`;
    if (showAll) {
      url += `show_all=true`;
    } else {
      if (fFrom) url += `from_date=${fFrom}&`;
      if (fTo) url += `to_date=${fTo}&`;
    }
    if (fCat && fCat !== 'هەمووی') {
      url += `category=${encodeURIComponent(fCat)}&`;
    }

    const res = await fetch(url);
    const json = await res.json();

    if (json && json.success) {
      safeExpensesData = json.data || [];
      renderSafeExpensesTable(safeExpensesData, json.summary);
      return;
    }
  } catch (err) {
    // offline / local storage fallback
  }

  safeExpensesData = getPOSStorage('pos_expenses', [
    { id: 1, expense_date: new Date().toISOString(), category: 'کرێی کارەبا و مۆلیدە', amount_iqd: 45000, amount_usd: 30, note: 'کارەبای کۆگا', user_name: 'Admin' },
    { id: 2, expense_date: new Date(Date.now() - 86400000).toISOString(), category: 'چای و خواردنەوە', amount_iqd: 15000, amount_usd: 10, note: 'خواردنەوەی ڕۆژانە', user_name: 'Admin' }
  ]);
  renderSafeExpensesTable(safeExpensesData);
}

function renderSafeExpensesTable(list, summary) {
  const tbody = document.getElementById('safeExpensesTableBody');
  if (!tbody) return;

  if (!list || list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:28px;color:#64748b">هیچ مەسروفاتێک نەدۆزرایەوە</td></tr>`;
    if (document.getElementById('safeTotalIqd')) document.getElementById('safeTotalIqd').textContent = '0 د.ع';
    if (document.getElementById('safeTotalUsd')) document.getElementById('safeTotalUsd').textContent = '$ 0.00';
    return;
  }

  let totalIqd = 0;
  let totalUsd = 0;

  tbody.innerHTML = list.map(item => {
    const iqd = parseFloat(item.amount_iqd || item.amount || 0);
    const usd = parseFloat(item.amount_usd || 0);
    totalIqd += iqd;
    totalUsd += usd;

    const dateStr = item.expense_date ? String(item.expense_date).slice(0, 10) : '';

    return `
      <tr>
        <td style="text-align:center">
          <button class="btn btn-danger btn-sm" onclick="deleteSafeExpense(${item.id})" title="سڕینەوە"><i data-lucide="trash-2"></i> <span>سڕینەوە</span></button>
        </td>
        <td><strong>${item.user_name || 'Admin'}</strong></td>
        <td class="tabular-nums" style="color:var(--ds-success);font-weight:700">$ ${usd.toFixed(2)}</td>
        <td class="tabular-nums" style="color:var(--ds-primary);font-weight:700">${iqd.toLocaleString()} د.ع</td>
        <td class="tabular-nums">${dateStr}</td>
        <td>${item.note || item.notes || item.description || '-'}</td>
        <td><span class="badge badge-info">${item.category || 'خەرجی گشتی'}</span></td>
      </tr>
    `;
  }).join('');

  if (summary) {
    totalIqd = summary.total_iqd || totalIqd;
    totalUsd = summary.total_usd || totalUsd;
  }

  if (document.getElementById('safeTotalIqd')) document.getElementById('safeTotalIqd').textContent = `${Math.round(totalIqd).toLocaleString()} د.ع`;
  if (document.getElementById('safeTotalUsd')) document.getElementById('safeTotalUsd').textContent = `$ ${totalUsd.toFixed(2)}`;
}

async function saveSafeExpense() {
  const dateVal = document.getElementById('safeExpenseDate')?.value || new Date().toISOString().slice(0, 10);
  const noteVal = document.getElementById('safeExpenseNote')?.value || '';
  const catVal = document.getElementById('safeExpenseCategory')?.value || 'خەرجی گشتی';
  const iqdVal = parseFloat(document.getElementById('safeExpenseIqd')?.value) || 0;
  const usdVal = parseFloat(document.getElementById('safeExpenseUsd')?.value) || 0;

  if (iqdVal <= 0 && usdVal <= 0) {
    showToast('⚠️ تکایە بڕی پارە بە دینار یان دۆلار بنووسە', 'warning');
    return;
  }

  const rate100 = (typeof getExchangeRate === 'function') ? getExchangeRate() : 169600;
  const ratePerDollar = rate100 / 100;

  const payload = {
    id: Date.now(),
    expense_date: dateVal,
    category: catVal,
    note: noteVal,
    amount_iqd: iqdVal > 0 ? iqdVal : Math.round(usdVal * ratePerDollar),
    amount_usd: usdVal > 0 ? usdVal : Number((iqdVal / ratePerDollar).toFixed(2)),
    user_name: 'Admin'
  };

  try {
    const res = await fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (json.success) {
      showToast('💾 مەسروفات بە سەرکەوتوویی پاشەکەوت کرا', 'success');
    }
  } catch (err) {
    // Offline / Local save
  }

  const list = getPOSStorage('pos_expenses', safeExpensesData);
  list.unshift(payload);
  setPOSStorage('pos_expenses', list);
  safeExpensesData = list;
  renderSafeExpensesTable(safeExpensesData);

  showToast('💾 مەسروفات پاشەکەوت کرا', 'success');
  if (document.getElementById('safeExpenseNote')) document.getElementById('safeExpenseNote').value = '';
  if (document.getElementById('safeExpenseIqd')) document.getElementById('safeExpenseIqd').value = '';
  if (document.getElementById('safeExpenseUsd')) document.getElementById('safeExpenseUsd').value = '';
}

function deleteSafeExpense(id) {
  if (!confirm('ئایا دڵنیایت لە سڕینەوەی ئەم مەسروفە؟')) return;
  safeExpensesData = safeExpensesData.filter(x => x.id !== id);
  setPOSStorage('pos_expenses', safeExpensesData);
  renderSafeExpensesTable(safeExpensesData);
  showToast('مەسروف سڕایەوە', 'info');
}

function resetSafeExpenseFilters() {
  const today = getBaghdadTodayYMD();
  if (document.getElementById('safeExpenseFilterFrom')) document.getElementById('safeExpenseFilterFrom').value = today;
  if (document.getElementById('safeExpenseFilterTo')) document.getElementById('safeExpenseFilterTo').value = today;
  if (document.getElementById('safeExpenseFilterCategory')) document.getElementById('safeExpenseFilterCategory').value = 'هەمووی';
  if (document.getElementById('safeExpenseShowAll')) document.getElementById('safeExpenseShowAll').checked = false;
  loadSafeExpenses();
}

function printSafeExpensesReport() {
  window.print();
}

// =============================================================================
// Daily Closing Report (Z-Report) — ڕاپۆرتی داخستنی ڕۆژانە
// =============================================================================
let lastDailyClosingData = null;

function openDailyClosingReport(dateStr) {
  const today = getBaghdadTodayYMD();
  const dateInput = document.getElementById('dailyClosingDate');
  if (dateInput) dateInput.value = dateStr || dateInput.value || today;
  const iqdInput = document.getElementById('dcActualIqd');
  const usdInput = document.getElementById('dcActualUsd');
  if (iqdInput) iqdInput.value = '';
  if (usdInput) usdInput.value = '';
  if (typeof openModal === 'function') openModal('dailyClosingModal');
  loadDailyClosingReport();
}

function computeLocalDailyClosing(targetDate) {
  const products = getPOSStorage('products', typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS : []);
  const sales = getPOSStorage('sales', typeof cachedInvoicesList !== 'undefined' ? cachedInvoicesList : []);
  const expenses = getPOSStorage('pos_expenses', []);
  const costMap = {};
  products.forEach(p => { costMap[p.id] = Number(p.buy_price_iqd) || 0; });

  const sameDay = (raw) => {
    if (!raw) return false;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10) === targetDate;
    return d.toISOString().slice(0, 10) === targetDate;
  };

  let salesCount = 0;
  let itemsSold = 0;
  let salesTotal = 0;
  let salesCash = 0;
  let newDebts = 0;
  let cogs = 0;

  sales.forEach(s => {
    if (!sameDay(s.sale_date || s.created_at)) return;
    salesCount += 1;
    const qty = Number(s.quantity) || 1;
    itemsSold += qty;
    const total = Number(s.total_price) || 0;
    const paid = s.paid_amount !== undefined ? Number(s.paid_amount) : total;
    salesTotal += total;
    salesCash += paid;
    if (total > paid) newDebts += (total - paid);
    const unitCost = costMap[s.product_id];
    cogs += unitCost !== undefined ? (unitCost * qty) : (total * 0.7);
  });

  let expensesTotal = 0;
  let expensesCount = 0;
  expenses.forEach(e => {
    if (!sameDay(e.spent_at || e.date || e.created_at)) return;
    expensesCount += 1;
    expensesTotal += Number(e.amount_iqd || e.amount) || 0;
  });

  const grossProfit = Math.round(salesTotal - cogs);
  const netProfit = Math.round(grossProfit - expensesTotal);
  const expectedCashDrawer = Math.round(salesCash - expensesTotal);

  return {
    date: targetDate,
    sales_count: salesCount,
    items_sold: itemsSold,
    sales_total: Math.round(salesTotal),
    sales_cash_received: Math.round(salesCash),
    new_debts: Math.round(newDebts),
    cogs: Math.round(cogs),
    gross_profit: grossProfit,
    expenses_total: Math.round(expensesTotal),
    expenses_count: expensesCount,
    net_profit: netProfit,
    debt_collections: 0,
    supplier_payments: 0,
    purchases_paid: 0,
    refunds: 0,
    expected_cash_drawer: expectedCashDrawer
  };
}

async function loadDailyClosingReport() {
  const dateInput = document.getElementById('dailyClosingDate');
  const targetDate = (dateInput && dateInput.value) || new Date().toISOString().slice(0, 10);
  let data = null;

  try {
    const url = `/api/pos/daily-closing?date=${encodeURIComponent(targetDate)}`;
    const res = typeof apiFetch === 'function' ? await apiFetch(url) : await fetch(url).then(r => r.json());
    if (res && res.success && res.data) {
      data = res.data;
    }
  } catch (err) {
    // Fallback to local POS cache if offline
  }

  const localData = computeLocalDailyClosing(targetDate);
  if (!data || (data.sales_count === 0 && localData.sales_count > 0 && data.expenses_count === 0 && localData.expenses_count > 0)) {
    data = localData;
  } else if (data && data.sales_count === 0 && localData.sales_count > 0) {
    data = localData;
  }

  lastDailyClosingData = data;
  renderDailyClosingData(data);
}

function renderDailyClosingData(d) {
  const fmt = (n) => `${Math.round(Number(n) || 0).toLocaleString()} د.ع`;
  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };

  setTxt('dcSalesTotal', fmt(d.sales_total));
  setTxt('dcSalesMeta', `${d.sales_count} وەسڵ • کاش: ${fmt(d.sales_cash_received)}`);

  const netPrefix = d.net_profit >= 0 ? '+' : '';
  setTxt('dcNetProfit', `${netPrefix}${fmt(d.net_profit)}`);
  setTxt('dcGrossProfit', `قازانجی گشتی: ${fmt(d.gross_profit)}`);

  setTxt('dcExpensesTotal', fmt(d.expenses_total));
  setTxt('dcExpensesMeta', `${d.expenses_count || 0} تۆمار`);

  setTxt('dcNewDebts', fmt(d.new_debts));
  setTxt('dcDebtCollections', `وەرگرتنەوەی قەرز: ${fmt(d.debt_collections)}`);

  const expectedEl = document.getElementById('dcExpectedDrawer');
  if (expectedEl) {
    expectedEl.textContent = fmt(d.expected_cash_drawer);
    expectedEl.dataset.raw = Math.round(Number(d.expected_cash_drawer) || 0);
  }

  const extraOut = (Number(d.supplier_payments) || 0) + (Number(d.purchases_paid) || 0) + (Number(d.refunds) || 0);
  let breakdown = `کاشی فرۆشتن: ${fmt(d.sales_cash_received)} + وەرگرتنەوەی قەرز: ${fmt(d.debt_collections)} − خەرجی: ${fmt(d.expenses_total)}`;
  if (extraOut > 0) breakdown += ` − پارەدانی تر/گەڕاوە: ${fmt(extraOut)}`;
  setTxt('dcDrawerBreakdown', breakdown);

  onDailyClosingCountChange();
}

function onDailyClosingCountChange() {
  const expected = Number(document.getElementById('dcExpectedDrawer')?.dataset.raw) || 0;
  const actIqd = Number(document.getElementById('dcActualIqd')?.value) || 0;
  const actUsd = Number(document.getElementById('dcActualUsd')?.value) || 0;
  const diffEl = document.getElementById('dcCountDiff');
  if (!diffEl) return;

  if (actIqd === 0 && actUsd === 0) {
    diffEl.className = 'daily-closing-diff';
    diffEl.textContent = 'بڕی ناو سندوق بنووسە بۆ بەراوردکردن لەگەڵ سندوقی چاوەڕوانکراو';
    return;
  }

  const rate100 = typeof getExchangeRate === 'function' ? getExchangeRate() : 150000;
  const counted = actIqd + Math.round(actUsd * (rate100 / 100));
  const diff = counted - expected;

  if (diff === 0) {
    diffEl.className = 'daily-closing-diff is-match';
    diffEl.textContent = `✅ سندوق تەواو و هاوتایە (${counted.toLocaleString()} د.ع)`;
  } else if (diff > 0) {
    diffEl.className = 'daily-closing-diff is-over';
    diffEl.textContent = `➕ زیادی هەیە لە سندوق: +${diff.toLocaleString()} د.ع (ژمێردراو: ${counted.toLocaleString()} د.ع)`;
  } else {
    diffEl.className = 'daily-closing-diff is-short';
    diffEl.textContent = `⚠️ کەمی هەیە لە سندوق: ${diff.toLocaleString()} د.ع (ژمێردراو: ${counted.toLocaleString()} د.ع)`;
  }
}

function printDailyClosingReport() {
  const d = lastDailyClosingData;
  if (!d) return;
  const fmt = (n) => `${Math.round(Number(n) || 0).toLocaleString()} د.ع`;
  const w = window.open('', '_blank', 'width=420,height=640');
  if (!w) { window.print(); return; }
  w.document.write(`<!DOCTYPE html><html dir="rtl" lang="ckb"><head><meta charset="utf-8"><title>Daily Closing Report - ${d.date}</title>
    <style>
      body{font-family:Tahoma,Arial,sans-serif;padding:18px;color:#0f172a;font-size:13px}
      h2{text-align:center;margin:0 0 6px}
      .sub{text-align:center;color:#475569;margin-bottom:14px;font-size:12px}
      .row{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px dashed #cbd5e1}
      .total{font-weight:800;font-size:15px;border-top:2px solid #0f172a;border-bottom:none;margin-top:8px;padding-top:10px}
    </style></head><body>
    <h2>📊 ڕاپۆرتی داخستنی ڕۆژانە</h2>
    <div class="sub">بەروار: ${d.date} | کاتی چاپ: ${new Date().toLocaleTimeString()}</div>
    <div class="row"><span>فرۆشتنی ئەمڕۆ (${d.sales_count} وەسڵ):</span><strong>${fmt(d.sales_total)}</strong></div>
    <div class="row"><span>کاشی وەرگیراو لە فرۆشتن:</span><strong>${fmt(d.sales_cash_received)}</strong></div>
    <div class="row"><span>قەرزی نوێی ئەمڕۆ:</span><strong>${fmt(d.new_debts)}</strong></div>
    <div class="row"><span>وەرگرتنەوەی قەرز:</span><strong>${fmt(d.debt_collections)}</strong></div>
    <div class="row"><span>قازانجی گشتی (Gross):</span><strong>${fmt(d.gross_profit)}</strong></div>
    <div class="row"><span>خەرجییەکانی ئەمڕۆ (${d.expenses_count || 0}):</span><strong>-${fmt(d.expenses_total)}</strong></div>
    <div class="row"><span>قازانجی سافی ئەمڕۆ (Net):</span><strong>${fmt(d.net_profit)}</strong></div>
    <div class="row total"><span>سندوقی کاشی چاوەڕوانکراو:</span><strong>${fmt(d.expected_cash_drawer)}</strong></div>
    <script>window.onload=function(){window.print();}<\/script>
    </body></html>`);
  w.document.close();
}

// =============================================================================
// CUSTOMIZABLE DASHBOARD TILES (Drag/Touch, Size, Color, Hide/Show, Per-User)
// =============================================================================
const DASHBOARD_COLOR_OPTIONS = [
  { id: 'blue', label: 'شین' },
  { id: 'navy', label: 'نیلی' },
  { id: 'green', label: 'سەوز' },
  { id: 'orange', label: 'پرتەقاڵی' },
  { id: 'red', label: 'سوور' },
  { id: 'brown', label: 'قاوەیی' },
  { id: 'purple', label: 'مۆر' },
  { id: 'teal', label: 'فیروزەیی' }
];

const DASHBOARD_SIZE_OPTIONS = [
  { id: 'small', label: 'بچووک' },
  { id: 'medium', label: 'مامناوەند' },
  { id: 'big', label: 'گەورە' }
];

let _dashboardDefaultTiles = null;
let _dashboardDefaultGroups = null;
let _dashboardEditMode = false;
let _tileDragState = null;

function getDashboardLayoutStorageKey() {
  let userKey = 'guest';
  try {
    const raw = localStorage.getItem('autopart_auth_user');
    if (raw) {
      const u = JSON.parse(raw);
      const idPart = u && (u.username || u.id || u.email);
      if (idPart) userKey = String(idPart).toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    }
  } catch (e) {
    // Fallback to guest
  }
  return `autopart_dashboard_layout_${userKey}`;
}

function extractTileColor(card) {
  const match = [...card.classList].find(c => c.startsWith('pos-color-'));
  return match ? match.replace('pos-color-', '') : 'blue';
}

function extractTileId(card, idx) {
  if (card.dataset.tileId) return card.dataset.tileId;
  const onclickAttr = card.getAttribute('onclick') || '';
  const m = onclickAttr.match(/handlePosModule\(['"]([^'"]+)['"]\)/);
  return m ? m[1] : `tile_${idx}`;
}

function ensureDashboardDefaults() {
  const container = document.querySelector('.safe-pos-launcher-container');
  const grids = [...document.querySelectorAll('.safe-pos-grid')];
  if (!container || grids.length === 0) return null;

  if (!_dashboardDefaultTiles) {
    const cards = [...document.querySelectorAll('.safe-pos-grid > .safe-pos-card')];
    _dashboardDefaultTiles = cards.map((card, idx) => {
      const id = extractTileId(card, idx);
      card.dataset.tileId = id;
      const color = extractTileColor(card);
      card.dataset.defaultColor = color;
      const size = card.classList.contains('tile-size-big') ? 'big' : (card.classList.contains('tile-size-small') ? 'small' : 'medium');
      card.dataset.defaultSize = size;
      const group = card.closest('.safe-pos-grid')?.dataset.group || 'sales';
      card.dataset.defaultGroup = group;
      return { id, group, color, size, hidden: false };
    });
  }

  if (!_dashboardDefaultGroups) {
    const sections = [...document.querySelectorAll('.dashboard-tile-group')];
    _dashboardDefaultGroups = sections.map(sec => {
      const id = sec.dataset.group || 'sales';
      const titleSpan = sec.querySelector('.dashboard-group-heading > span');
      const title = titleSpan ? titleSpan.textContent.trim() : id;
      const defaultColorMap = { sales: 'blue', stock: 'green', debts: 'orange', reports: 'purple', system: 'brown' };
      const color = sec.dataset.groupColor || defaultColorMap[id] || 'blue';
      sec.dataset.defaultGroupTitle = title;
      sec.dataset.defaultGroupColor = color;
      return { id, title, color };
    });
  }

  if (!container.dataset.customizerBound) {
    container.dataset.customizerBound = '1';

    // Inject edit controls into each group heading
    document.querySelectorAll('.dashboard-tile-group').forEach(sec => {
      const heading = sec.querySelector('.dashboard-group-heading');
      if (!heading || heading.querySelector('.group-edit-controls')) return;
      const controls = document.createElement('div');
      controls.className = 'group-edit-controls';
      controls.innerHTML = `
        <input type="text" class="group-title-edit-input" value="${escapeHtml(sec.dataset.defaultGroupTitle || '')}" title="ناوی بەش بگۆڕە">
        <button type="button" class="group-move-btn" data-dir="-1" title="بردنە سەرەوە">▲</button>
        <button type="button" class="group-move-btn" data-dir="1" title="بردنە خوارەوە">▼</button>
        <div class="group-edit-colors">
          ${DASHBOARD_COLOR_OPTIONS.map(c => `<button type="button" class="group-color-dot pos-color-${c.id}" data-color="${c.id}" title="${c.label}"></button>`).join('')}
        </div>
      `;

      const titleInput = controls.querySelector('.group-title-edit-input');
      titleInput.addEventListener('input', () => {
        const span = heading.querySelector(':scope > span');
        if (span) span.textContent = titleInput.value.trim() || sec.dataset.defaultGroupTitle || '';
        saveDashboardLayout();
      });

      controls.querySelectorAll('.group-move-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const wrap = sec.parentElement;
          if (!wrap) return;
          const dir = Number(btn.dataset.dir);
          if (dir < 0 && sec.previousElementSibling) {
            wrap.insertBefore(sec, sec.previousElementSibling);
          } else if (dir > 0 && sec.nextElementSibling) {
            wrap.insertBefore(sec.nextElementSibling, sec);
          }
          saveDashboardLayout();
        });
      });

      controls.querySelectorAll('.group-color-dot').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          setGroupColor(sec, btn.dataset.color);
          saveDashboardLayout();
        });
      });

      heading.appendChild(controls);
    });

    // In edit mode, block module navigation when clicking cards (but allow edit-overlay buttons)
    container.addEventListener('click', (e) => {
      if (!_dashboardEditMode) return;
      if (e.target.closest('.tile-edit-overlay button')) return;
      const card = e.target.closest('.safe-pos-card');
      if (!card) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    // Inject edit controls into each card
    document.querySelectorAll('.safe-pos-grid > .safe-pos-card').forEach(card => {
      if (card.querySelector('.tile-edit-overlay')) return;
      const overlay = document.createElement('div');
      overlay.className = 'tile-edit-overlay';
      overlay.setAttribute('dir', 'rtl');
      overlay.innerHTML = `
        <div class="tile-edit-top">
          <span class="tile-drag-handle" title="ڕاکێشە بۆ گۆڕینی شوێن">⠿</span>
          <button type="button" class="tile-vis-btn" title="شاردنەوە / پیشاندان"></button>
        </div>
        <div class="tile-edit-sizes">
          ${DASHBOARD_SIZE_OPTIONS.map(s => `<button type="button" class="tile-size-btn" data-size="${s.id}">${s.label}</button>`).join('')}
        </div>
        <div class="tile-edit-colors">
          ${DASHBOARD_COLOR_OPTIONS.map(c => `<button type="button" class="tile-color-dot pos-color-${c.id}" data-color="${c.id}" title="${c.label}"></button>`).join('')}
        </div>
      `;

      overlay.querySelector('.tile-vis-btn').addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isHidden = card.dataset.tileHidden === '1';
        card.dataset.tileHidden = isHidden ? '0' : '1';
        syncCardEditControls(card);
        saveDashboardLayout();
      });

      overlay.querySelectorAll('.tile-size-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          setCardSize(card, btn.dataset.size);
          syncCardEditControls(card);
          saveDashboardLayout();
        });
      });

      overlay.querySelectorAll('.tile-color-dot').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          setCardColor(card, btn.dataset.color);
          syncCardEditControls(card);
          saveDashboardLayout();
        });
      });

      card.appendChild(overlay);
      attachTilePointerDrag(card);
    });
  }

  return grids[0];
}

function setCardSize(card, size) {
  card.classList.remove('tile-size-small', 'tile-size-medium', 'tile-size-big');
  const valid = ['small', 'medium', 'big'].includes(size) ? size : 'medium';
  card.classList.add(`tile-size-${valid}`);
  card.dataset.tileSize = valid;
}

function setCardColor(card, color) {
  DASHBOARD_COLOR_OPTIONS.forEach(c => card.classList.remove(`pos-color-${c.id}`));
  const valid = DASHBOARD_COLOR_OPTIONS.some(c => c.id === color) ? color : (card.dataset.defaultColor || 'blue');
  card.classList.add(`pos-color-${valid}`);
  card.dataset.tileColor = valid;
}

function syncCardEditControls(card) {
  const isHidden = card.dataset.tileHidden === '1';
  card.classList.toggle('is-tile-hidden', isHidden);
  const visBtn = card.querySelector('.tile-vis-btn');
  if (visBtn) {
    visBtn.textContent = isHidden ? '🙈 شاردراوە' : '👁️ دیار';
  }
  const size = card.dataset.tileSize || 'medium';
  card.querySelectorAll('.tile-size-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.size === size);
  });
  const color = card.dataset.tileColor || extractTileColor(card);
  card.querySelectorAll('.tile-color-dot').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.color === color);
  });
}

function attachTilePointerDrag(card) {
  card.addEventListener('pointerdown', (e) => {
    if (!_dashboardEditMode) return;
    if (e.target.closest('.tile-edit-overlay button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    try { card.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }

    _tileDragState = {
      card,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false
    };
    card.classList.add('is-dragging');
  });

  card.addEventListener('pointermove', (e) => {
    if (!_tileDragState || _tileDragState.card !== card || _tileDragState.pointerId !== e.pointerId) return;
    if (Math.abs(e.clientX - _tileDragState.startX) > 4 || Math.abs(e.clientY - _tileDragState.startY) > 4) {
      _tileDragState.moved = true;
    }

    card.style.pointerEvents = 'none';
    const elUnder = document.elementFromPoint(e.clientX, e.clientY);
    card.style.pointerEvents = '';

    const targetCard = elUnder ? elUnder.closest('.safe-pos-card') : null;
    const targetGrid = targetCard ? targetCard.parentElement : (elUnder ? elUnder.closest('.safe-pos-grid') : null);
    if (!targetGrid) return;

    if (targetCard && targetCard !== card) {
      if (targetCard.parentElement === card.parentElement) {
        const cards = [...targetGrid.querySelectorAll(':scope > .safe-pos-card')];
        const fromIdx = cards.indexOf(card);
        const toIdx = cards.indexOf(targetCard);
        if (fromIdx < toIdx) {
          targetGrid.insertBefore(card, targetCard.nextSibling);
        } else {
          targetGrid.insertBefore(card, targetCard);
        }
      } else {
        targetGrid.insertBefore(card, targetCard);
      }
    } else if (!targetCard && targetGrid !== card.parentElement) {
      targetGrid.appendChild(card);
    }
  });

  const endDrag = (e) => {
    if (!_tileDragState || _tileDragState.card !== card || _tileDragState.pointerId !== e.pointerId) return;
    card.classList.remove('is-dragging');
    const didMove = _tileDragState.moved;
    _tileDragState = null;
    if (didMove) saveDashboardLayout();
  };

  card.addEventListener('pointerup', endDrag);
  card.addEventListener('pointercancel', endDrag);
}

function setGroupColor(sec, color) {
  DASHBOARD_COLOR_OPTIONS.forEach(c => sec.classList.remove(`group-color-${c.id}`));
  const valid = DASHBOARD_COLOR_OPTIONS.some(c => c.id === color) ? color : (sec.dataset.defaultGroupColor || 'blue');
  sec.classList.add(`group-color-${valid}`);
  sec.dataset.groupColor = valid;
  sec.querySelectorAll('.group-color-dot').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.color === valid);
  });
}

function saveDashboardLayout() {
  const cards = [...document.querySelectorAll('.safe-pos-grid > .safe-pos-card')];
  if (!cards.length) return;
  const items = cards.map(card => ({
    id: card.dataset.tileId,
    group: card.closest('.safe-pos-grid')?.dataset.group || card.dataset.defaultGroup || 'sales',
    size: card.dataset.tileSize || card.dataset.defaultSize || 'medium',
    color: card.dataset.tileColor || extractTileColor(card),
    hidden: card.dataset.tileHidden === '1'
  }));
  const groups = [...document.querySelectorAll('.dashboard-tile-group')].map(sec => ({
    id: sec.dataset.group,
    title: sec.querySelector('.dashboard-group-heading > span')?.textContent.trim() || sec.dataset.defaultGroupTitle || '',
    color: sec.dataset.groupColor || sec.dataset.defaultGroupColor || 'blue'
  }));
  try {
    localStorage.setItem(getDashboardLayoutStorageKey(), JSON.stringify({ items, groups }));
  } catch (e) {
    // Ignore storage quota errors
  }
}

function applyDashboardLayout() {
  const firstGrid = ensureDashboardDefaults();
  if (!firstGrid || !_dashboardDefaultTiles) return;

  const groupsWrap = document.querySelector('.dashboard-groups-wrap');
  const groupById = {};
  document.querySelectorAll('.dashboard-tile-group').forEach(sec => {
    if (sec.dataset.group) groupById[sec.dataset.group] = sec;
  });

  const gridByGroup = {};
  document.querySelectorAll('.safe-pos-grid').forEach(g => {
    if (g.dataset.group) gridByGroup[g.dataset.group] = g;
  });

  const cardById = {};
  document.querySelectorAll('.safe-pos-grid > .safe-pos-card').forEach(card => {
    cardById[card.dataset.tileId] = card;
  });

  let saved = null;
  try {
    const raw = localStorage.getItem(getDashboardLayoutStorageKey());
    if (raw) saved = JSON.parse(raw);
  } catch (e) {
    saved = null;
  }

  // Apply group order, title, and color
  const savedGroups = saved && Array.isArray(saved.groups) ? saved.groups : null;
  if (groupsWrap && _dashboardDefaultGroups) {
    if (savedGroups && savedGroups.length > 0) {
      const seenGroups = new Set();
      savedGroups.forEach(g => {
        const sec = groupById[g.id];
        if (!sec) return;
        seenGroups.add(g.id);
        groupsWrap.appendChild(sec);
        const span = sec.querySelector('.dashboard-group-heading > span');
        const input = sec.querySelector('.group-title-edit-input');
        const nextTitle = g.title || sec.dataset.defaultGroupTitle || '';
        if (span) span.textContent = nextTitle;
        if (input) input.value = nextTitle;
        setGroupColor(sec, g.color || sec.dataset.defaultGroupColor);
      });
      _dashboardDefaultGroups.forEach(def => {
        if (!seenGroups.has(def.id) && groupById[def.id]) {
          const sec = groupById[def.id];
          groupsWrap.appendChild(sec);
          setGroupColor(sec, def.color);
        }
      });
    } else {
      _dashboardDefaultGroups.forEach(def => {
        const sec = groupById[def.id];
        if (!sec) return;
        groupsWrap.appendChild(sec);
        const span = sec.querySelector('.dashboard-group-heading > span');
        const input = sec.querySelector('.group-title-edit-input');
        if (span) span.textContent = def.title;
        if (input) input.value = def.title;
        setGroupColor(sec, def.color);
      });
    }
  }

  const savedItems = saved && Array.isArray(saved.items) ? saved.items : null;
  if (savedItems && savedItems.length > 0) {
    const seen = new Set();
    savedItems.forEach(item => {
      const card = cardById[item.id];
      if (!card) return;
      seen.add(item.id);
      const targetGrid = gridByGroup[item.group || card.dataset.defaultGroup] || firstGrid;
      targetGrid.appendChild(card);
      setCardSize(card, item.size || card.dataset.defaultSize || 'medium');
      setCardColor(card, item.color || card.dataset.defaultColor);
      card.dataset.tileHidden = item.hidden ? '1' : '0';
      syncCardEditControls(card);
    });
    _dashboardDefaultTiles.forEach(def => {
      if (!seen.has(def.id) && cardById[def.id]) {
        const card = cardById[def.id];
        const targetGrid = gridByGroup[def.group] || firstGrid;
        targetGrid.appendChild(card);
        setCardSize(card, def.size);
        setCardColor(card, def.color);
        card.dataset.tileHidden = '0';
        syncCardEditControls(card);
      }
    });
  } else {
    _dashboardDefaultTiles.forEach(def => {
      const card = cardById[def.id];
      if (!card) return;
      const targetGrid = gridByGroup[def.group] || firstGrid;
      targetGrid.appendChild(card);
      setCardSize(card, def.size);
      setCardColor(card, def.color);
      card.dataset.tileHidden = '0';
      syncCardEditControls(card);
    });
  }

  const searchInput = document.getElementById('dashboardTileSearch');
  filterDashboardTiles(searchInput ? searchInput.value : '');
}

function openDashboardEditFromSettings() {
  const menu = document.getElementById('accountMenu');
  const toggle = document.getElementById('accountMenuToggle');
  if (menu) menu.classList.remove('open');
  if (toggle) toggle.setAttribute('aria-expanded', 'false');
  if (typeof switchSafePosTab === 'function') {
    switchSafePosTab('main');
  } else if (typeof switchPage === 'function') {
    switchPage('dashboard');
  }
  toggleDashboardEditMode();
}

function toggleDashboardEditMode(forceState) {
  const firstGrid = ensureDashboardDefaults();
  if (!firstGrid) return;

  _dashboardEditMode = typeof forceState === 'boolean' ? forceState : !_dashboardEditMode;
  document.querySelectorAll('.safe-pos-grid').forEach(g => g.classList.toggle('is-edit-mode', _dashboardEditMode));
  const groupsWrap = document.querySelector('.dashboard-groups-wrap');
  if (groupsWrap) groupsWrap.classList.toggle('is-edit-mode', _dashboardEditMode);

  const btn = document.getElementById('toggleDashboardEditBtn');
  const banner = document.getElementById('dashboardEditBanner');
  if (btn) {
    btn.classList.toggle('is-active', _dashboardEditMode);
    btn.innerHTML = _dashboardEditMode
      ? '<i data-lucide="check"></i><span>تەواوکردنی دەستکاری</span>'
      : '<i data-lucide="layout-grid"></i><span>دەستکاریکردن</span>';
  }
  if (banner) {
    banner.style.display = _dashboardEditMode ? 'flex' : 'none';
  }

  const searchInput = document.getElementById('dashboardTileSearch');
  filterDashboardTiles(searchInput ? searchInput.value : '');
}

function resetDashboardLayout() {
  try {
    localStorage.removeItem(getDashboardLayoutStorageKey());
  } catch (e) {
    // Ignore
  }
  applyDashboardLayout();
  if (typeof showToast === 'function') {
    showToast('ڕێکخستنی داشبۆرد گەڕێندرایەوە بۆ دۆخی بنەڕەتی', 'info');
  }
}

function filterDashboardTiles(query) {
  const term = String(query || '').toLowerCase().trim();
  document.querySelectorAll('.dashboard-tile-group').forEach(section => {
    let visibleCount = 0;
    section.querySelectorAll('.safe-pos-card').forEach(card => {
      const label = (card.querySelector('.card-label')?.textContent || card.title || '').toLowerCase();
      const matchesSearch = !term || label.includes(term);
      const isHidden = card.dataset.tileHidden === '1';
      const shouldShow = matchesSearch && (_dashboardEditMode || !isHidden);
      card.style.display = shouldShow ? '' : 'none';
      if (shouldShow) visibleCount++;
    });
    section.style.display = (visibleCount > 0 || _dashboardEditMode) ? '' : 'none';
  });
}

document.addEventListener('DOMContentLoaded', () => {
  applyDashboardLayout();
});
