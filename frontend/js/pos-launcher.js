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
    dInput.value = new Date().toISOString().slice(0, 10);
  }
  initSalesAuditDates();
  initPosCardMorphListener();
}

function initSalesAuditDates() {
  const fromInput = document.getElementById('salesAuditDateFrom');
  const toInput = document.getElementById('salesAuditDateTo');
  if (!fromInput || !toInput) return;

  if (typeof fromInput.dataset.initialized === 'undefined') {
    fromInput.dataset.initialized = '1';
    const now = new Date();
    fromInput.value = formatSalesAuditDate(new Date(now.getFullYear(), now.getMonth(), 1));
    toInput.value = formatSalesAuditDate(now);
  }
}

function formatSalesAuditDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function setSalesAuditRange(range) {
  const fromInput = document.getElementById('salesAuditDateFrom');
  const toInput = document.getElementById('salesAuditDateTo');
  if (!fromInput || !toInput) return;

  const now = new Date();
  let from = new Date(now);
  let to = new Date(now);

  if (range === 'today') {
    // Use today as both boundaries.
  } else if (range === 'week') {
    const daysSinceSaturday = (now.getDay() + 1) % 7;
    from.setDate(now.getDate() - daysSinceSaturday);
    to.setDate(from.getDate() + 6);
  } else if (range === 'last-week') {
    const daysSinceSaturday = (now.getDay() + 1) % 7;
    from.setDate(now.getDate() - daysSinceSaturday - 7);
    to = new Date(from);
    to.setDate(from.getDate() + 6);
  } else if (range === 'month') {
    from = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (range === 'year') {
    from = new Date(now.getFullYear(), 0, 1);
  }

  fromInput.value = formatSalesAuditDate(from);
  toInput.value = formatSalesAuditDate(to);
  loadSalesAudit();
}

function clearSalesAuditRange() {
  const fromInput = document.getElementById('salesAuditDateFrom');
  const toInput = document.getElementById('salesAuditDateTo');
  if (!fromInput || !toInput) return;
  fromInput.value = '';
  toInput.value = '';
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

  // If still empty, populate realistic sales sample
  if (cachedInvoicesList.length === 0) {
    cachedInvoicesList = [
      { id: 101, sale_date: new Date().toISOString(), customer_name: 'ئاکۆ عومەر', product_name: 'پەدی بریکی پێشەوە تۆیۆتا', quantity: 2, unit_price: 55000, total_price: 110000, paid_amount: 110000, notes: 'کاش' },
      { id: 102, sale_date: new Date(Date.now() - 86400000).toISOString(), customer_name: 'سەردار محمد', product_name: 'فلتەری هەوا کۆرۆڵا', quantity: 4, unit_price: 11000, total_price: 44000, paid_amount: 20000, notes: 'قەرزدار' },
      { id: 103, sale_date: new Date(Date.now() - 172800000).toISOString(), customer_name: 'ڕێباز عەلی', product_name: 'پلاکی مەکینە بۆش', quantity: 4, unit_price: 15000, total_price: 60000, paid_amount: 60000, notes: 'کاش' }
    ];
    setPOSStorage('sales', cachedInvoicesList);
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
  const today = new Date().toISOString().slice(0, 10);
  const pf = document.getElementById('purchDateFrom');
  const pt = document.getElementById('purchDateTo');
  if (pf) pf.value = today;
  if (pt) pt.value = today;
  renderPurchaseInvoicesTable(false);
}

function formatPurchaseDateYMD(raw) {
  if (!raw) return '-';
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '-' : d.toISOString().slice(0, 10);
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
    const today = new Date().toISOString().slice(0, 10);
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
        <div><strong>بەرواری چاپ:</strong> ${new Date().toISOString().slice(0, 10)}</div>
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
  const defaults = [
    { id: 1, name: 'سەردار محمد', phone: '07501234567', address: 'هەولێر - تەیراوە', section: 'گشتی', guarantor: 'کاروان', debt: 24000 },
    { id: 2, name: 'شوان کاروان قادر', phone: '07709876543', address: 'سلێمانی - ڕزگاری', section: 'جوملە', guarantor: 'ئاکۆ', debt: 350000 },
    { id: 3, name: 'محمد علی احمد', phone: '07505554433', address: 'هەولێر - بەختیاری', section: 'تاک', guarantor: '', debt: 150000 },
    { id: 4, name: 'هێمن عمر سەعید', phone: '07514443322', address: 'دهۆک - سەنتەر', section: 'گەراج و وەستا', guarantor: 'ئومێد', debt: 485000 },
    { id: 5, name: 'وەستا ڕزگار', phone: '07702221100', address: 'هەولێر - سەناعەی باکوور', section: 'گەراج و وەستا', guarantor: 'کەمال', debt: 0 }
  ];
  const stored = getPOSStorage('debtors_records', null);
  if (!Array.isArray(stored) || stored.length === 0) {
    setPOSStorage('debtors_records', defaults);
    return defaults;
  }
  return stored;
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
  const debtors = getPOSStorage('debtors_records', [
    { id: 1, name: 'سەردار محمد', debt: 24000 },
    { id: 2, name: 'شوان کاروان قادر', debt: 350000 },
    { id: 3, name: 'محمد علی احمد', debt: 150000 }
  ]);

  if (select) {
    select.innerHTML = '<option value="">-- کڕیارێک هەڵبژێرە --</option>' +
      debtors.map(d => `<option value="${d.id}" data-debt="${d.debt}">${d.name} (قەرز: ${d.debt.toLocaleString()} د.ع)</option>`).join('');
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

  // Save history
  const history = getPOSStorage('debt_collections', []);
  history.unshift({
    id: Date.now(),
    date: new Date().toISOString(),
    customer_id: id,
    customer_name: custName,
    amount: amt,
    method,
    notes
  });
  setPOSStorage('debt_collections', history);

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
function loadInstallmentAlerts() {
  const tbody = document.getElementById('installmentAlertsTableBody');
  if (!tbody) return;

  const alerts = [
    { customer: 'محمد علی احمد', phone: '07505554433', amount: 150000, date: '2026-11-28', days: '3 ڕۆژ ماوە', status: 'warning' },
    { customer: 'شوان کاروان قادر', phone: '07709876543', amount: 200000, date: '2026-11-20', days: 'دواکەوتووە (5 ڕۆژ)', status: 'danger' },
    { customer: 'بەرهەم جەمیل', phone: '07501112233', amount: 100000, date: '2026-12-05', days: '10 ڕۆژ ماوە', status: 'info' }
  ];

  tbody.innerHTML = alerts.map(a => `
    <tr>
      <td><strong>${a.customer}</strong></td>
      <td>${a.phone}</td>
      <td style="color:#2563eb;font-weight:800">${a.amount.toLocaleString()} د.ع</td>
      <td>${a.date}</td>
      <td><strong style="color:${a.status === 'danger' ? '#dc2626' : '#d97706'}">${a.days}</strong></td>
      <td><span class="pos-badge ${a.status}">${a.status === 'danger' ? '⚠️ دواکەوتووە' : '⏳ نزیکە'}</span></td>
      <td><button class="btn btn-primary btn-sm" onclick="showToast('وەسڵی قیست کرایەوە', 'success')">💳 وەرگرتن</button></td>
    </tr>
  `).join('');
}

function loadInstallmentDashboard() {
  const tbody = document.getElementById('installmentContractsTableBody');
  if (!tbody) return;

  const contracts = getPOSStorage('installment_contracts', [
    { id: 1, customer: 'محمد علی احمد', item: 'تایەر و باتری بۆش', total: 1800000, down: 300000, monthly: 150000, progress: 60, remaining: 600000 },
    { id: 2, customer: 'شوان کاروان قادر', item: 'دەبڵ و جامپەری تۆیۆتا', total: 1200000, down: 200000, monthly: 200000, progress: 40, remaining: 600000 },
    { id: 3, customer: 'بەرهەم جەمیل', item: 'دیسک و پلێت کیا', total: 600000, down: 100000, monthly: 100000, progress: 80, remaining: 100000 }
  ]);

  tbody.innerHTML = contracts.map(c => `
    <tr>
      <td><strong>${c.customer}</strong></td>
      <td>${c.item}</td>
      <td>${c.total.toLocaleString()} د.ع</td>
      <td>${c.down.toLocaleString()} د.ع</td>
      <td style="color:#2563eb;font-weight:700">${c.monthly.toLocaleString()} د.ع</td>
      <td style="min-width:120px">
        <div style="font-size:11px;font-weight:700">${c.progress}% دراوە</div>
        <div class="inst-progress-bar"><div class="inst-progress-fill" style="width:${c.progress}%"></div></div>
      </td>
      <td style="color:#dc2626;font-weight:800">${c.remaining.toLocaleString()} د.ع</td>
      <td><button class="btn btn-outline btn-sm" onclick="showToast('گرێبەستی قیست', 'info')">📄 گرێبەست</button></td>
    </tr>
  `).join('');
}

function openAddInstallmentModal() {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  if (document.getElementById('instStartDate')) document.getElementById('instStartDate').value = d.toISOString().slice(0, 10);
  calcMonthlyInstallment();
  openModal('posAddInstallmentModal');
}

function calcMonthlyInstallment() {
  const tot = Number(document.getElementById('instTotalPrice')?.value) || 0;
  const down = Number(document.getElementById('instDownPayment')?.value) || 0;
  const months = Math.max(1, Number(document.getElementById('instMonths')?.value) || 6);

  const rem = Math.max(0, tot - down);
  const monthly = Math.round(rem / months);

  const prev = document.getElementById('instMonthlyPreview');
  if (prev) prev.textContent = `${monthly.toLocaleString()} د.ع / مانگانە (${months} قیست)`;
}

function submitInstallmentContract() {
  const cust = document.getElementById('instCustName')?.value.trim();
  const item = document.getElementById('instItemName')?.value.trim();
  const tot = Number(document.getElementById('instTotalPrice')?.value) || 0;
  const down = Number(document.getElementById('instDownPayment')?.value) || 0;
  const months = Number(document.getElementById('instMonths')?.value) || 6;

  if (!cust || !item || tot <= 0) {
    showToast('⚠️ تکایە ناوی کڕیار، کاڵا و کۆی نرخ بنووسە', 'warning');
    return;
  }

  const monthly = Math.round((tot - down) / months);
  const contracts = getPOSStorage('installment_contracts', []);
  contracts.unshift({
    id: Date.now(),
    customer: cust,
    item,
    total: tot,
    down,
    monthly,
    progress: Math.round((down / tot) * 100),
    remaining: tot - down
  });
  setPOSStorage('installment_contracts', contracts);

  closeModal('posAddInstallmentModal');
  showToast('✅ گرێبەستی قیست بە سەرکەوتوویی تۆمارکرا', 'success');
  loadInstallmentDashboard();
}

function loadInstallmentReport() {
  const tbody = document.getElementById('installmentReportTableBody');
  if (!tbody) return;
  const contracts = getPOSStorage('installment_contracts', []);

  tbody.innerHTML = contracts.map(c => `
    <tr>
      <td><strong>${c.customer}</strong></td>
      <td>${c.total.toLocaleString()} د.ع</td>
      <td style="color:#16a34a;font-weight:700">${(c.total - c.remaining).toLocaleString()} د.ع</td>
      <td style="color:#dc2626;font-weight:800">${c.remaining.toLocaleString()} د.ع</td>
      <td>${c.monthly.toLocaleString()} د.ع (مانگانە)</td>
      <td><span class="pos-badge success">چالاکە</span></td>
    </tr>
  `).join('');
}

// =============================================================
// 13. قاسە (Safe & Cash Register)
// =============================================================
function loadSafePage() {
  const sales = getPOSStorage('sales', cachedInvoicesList);
  const expenses = getPOSStorage('pos_expenses', []);
  const transfers = getPOSStorage('safe_transfers', []);

  let totalInflow = 0;
  let totalOutflow = 0;

  sales.forEach(s => {
    totalInflow += Number(s.paid_amount !== undefined ? s.paid_amount : s.total_price) || 0;
  });

  expenses.forEach(e => {
    totalOutflow += Number(e.amount_iqd || e.amount) || 0;
  });

  transfers.forEach(t => {
    if (t.type === 'in') totalInflow += Number(t.amount_iqd) || 0;
    if (t.type === 'out') totalOutflow += Number(t.amount_iqd) || 0;
  });

  const baseIqd = 4500000;
  const currentSafeIqd = baseIqd + totalInflow - totalOutflow;

  const rate100 = (typeof getExchangeRate === 'function') ? getExchangeRate() : 169600;
  const rate1 = rate100 / 100;
  const currentSafeUsd = (currentSafeIqd / (rate1 || 1500)).toFixed(2);

  if (document.getElementById('safeViewBalanceIqd')) document.getElementById('safeViewBalanceIqd').textContent = `${Math.round(currentSafeIqd).toLocaleString()} د.ع`;
  if (document.getElementById('safeViewBalanceUsd')) document.getElementById('safeViewBalanceUsd').textContent = `$ ${Number(currentSafeUsd).toLocaleString()}`;
  if (document.getElementById('safeTodayInflow')) document.getElementById('safeTodayInflow').textContent = `+${totalInflow.toLocaleString()} د.ع`;
  if (document.getElementById('safeTodayOutflow')) document.getElementById('safeTodayOutflow').textContent = `-${totalOutflow.toLocaleString()} د.ع`;
  if (document.getElementById('safeTodayNet')) document.getElementById('safeTodayNet').textContent = `${(totalInflow - totalOutflow).toLocaleString()} د.ع`;

  renderSafeLedgerTable(transfers);
}

function openSafeTransferModal(type) {
  const titleEl = document.getElementById('posSafeTransferTitle');
  const typeInp = document.getElementById('posSafeTransferType');
  if (typeInp) typeInp.value = type;
  if (titleEl) titleEl.textContent = type === 'in' ? '➕ داخڵکردنی کاش بۆ ناو قاسە' : '➖ ڕاکێشانی کاش لە قاسە';
  openModal('posSafeTransferModal');
}

function submitSafeTransfer() {
  const type = document.getElementById('posSafeTransferType')?.value || 'in';
  const iqd = Number(document.getElementById('posSafeTransferIqd')?.value) || 0;
  const usd = Number(document.getElementById('posSafeTransferUsd')?.value) || 0;
  const notes = document.getElementById('posSafeTransferNotes')?.value || (type === 'in' ? 'تەغزیەی قاسە' : 'ڕاکێشان');

  if (iqd <= 0 && usd <= 0) {
    showToast('⚠️ تکایە بڕی پارە دیاری بکە', 'warning');
    return;
  }

  const rate100 = (typeof getExchangeRate === 'function') ? getExchangeRate() : 169600;
  const rate1 = rate100 / 100;
  const calcIqd = iqd > 0 ? iqd : Math.round(usd * rate1);
  const calcUsd = usd > 0 ? usd : Number((iqd / rate1).toFixed(2));

  const transfers = getPOSStorage('safe_transfers', []);
  transfers.unshift({
    id: Date.now(),
    date: new Date().toISOString(),
    type,
    amount_iqd: calcIqd,
    amount_usd: calcUsd,
    user: 'Admin',
    notes
  });
  setPOSStorage('safe_transfers', transfers);

  closeModal('posSafeTransferModal');
  showToast('💾 جوڵەی قاسە بە سەرکەوتوویی تۆمارکرا', 'success');
  loadSafePage();
}

function renderSafeLedgerTable(transfers) {
  const tbody = document.getElementById('safeLedgerTableBody');
  if (!tbody) return;

  if (transfers.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#64748b">هیچ جوڵەیەکی دەستی تۆمارنەکراوە</td></tr>';
    return;
  }

  tbody.innerHTML = transfers.map(t => `
    <tr>
      <td>${String(t.date).slice(0, 16).replace('T', ' ')}</td>
      <td><span class="pos-badge ${t.type === 'in' ? 'success' : 'danger'}">${t.type === 'in' ? 'داخڵکردن (+)' : 'ڕاکێشان (-)'}</span></td>
      <td style="color:${t.type === 'in' ? '#16a34a' : '#dc2626'};font-weight:800">${t.amount_iqd.toLocaleString()} د.ع</td>
      <td>$ ${t.amount_usd.toFixed(2)}</td>
      <td><strong>${t.user || 'Admin'}</strong></td>
      <td>${t.notes}</td>
    </tr>
  `).join('');
}

// =============================================================
// 14. قازانجەکان (Profits & Margins)
// =============================================================
function loadProfitsReport() {
  const products = getPOSStorage('products', INITIAL_PRODUCTS);
  const sales = getPOSStorage('sales', cachedInvoicesList);
  const expenses = getPOSStorage('pos_expenses', []);

  let totalRev = 0;
  let totalCost = 0;
  let totalExp = 0;

  expenses.forEach(e => totalExp += Number(e.amount_iqd || e.amount) || 0);

  const productStats = {};
  products.forEach(p => {
    productStats[p.id] = {
      name: p.name,
      buy: Number(p.buy_price_iqd) || 0,
      sell: Number(p.sell_price_iqd) || 0,
      sold: 0
    };
  });

  sales.forEach(s => {
    const rev = Number(s.total_price) || 0;
    totalRev += rev;
    const pid = s.product_id || 1;
    if (productStats[pid]) {
      productStats[pid].sold += Number(s.quantity) || 1;
      totalCost += (productStats[pid].buy * (Number(s.quantity) || 1));
    } else {
      totalCost += (rev * 0.7); // approximate 30% margin if unlinked
    }
  });

  const grossProfit = totalRev - totalCost;
  const netProfit = grossProfit - totalExp;

  if (document.getElementById('profTotalRevenue')) document.getElementById('profTotalRevenue').textContent = `${totalRev.toLocaleString()} د.ع`;
  if (document.getElementById('profTotalCost')) document.getElementById('profTotalCost').textContent = `${Math.round(totalCost).toLocaleString()} د.ع`;
  if (document.getElementById('profGrossProfit')) document.getElementById('profGrossProfit').textContent = `+${Math.round(grossProfit).toLocaleString()} د.ع`;
  if (document.getElementById('profTotalExpenses')) document.getElementById('profTotalExpenses').textContent = `-${Math.round(totalExp).toLocaleString()} د.ع`;
  if (document.getElementById('profNetProfit')) document.getElementById('profNetProfit').textContent = `${netProfit >= 0 ? '+' : ''}${Math.round(netProfit).toLocaleString()} د.ع`;

  const tbody = document.getElementById('profitsProductTableBody');
  if (tbody) {
    const list = Object.values(productStats).filter(x => x.sold > 0);
    if (list.length === 0) {
      // Mock rows for preview
      tbody.innerHTML = `
        <tr><td>فلتەری هەوا کۆرۆڵا</td><td>14</td><td>7,500 د.ع</td><td>11,000 د.ع</td><td>3,500 د.ع</td><td style="color:#16a34a;font-weight:800">+49,000 د.ع</td><td>31.8%</td></tr>
        <tr><td>پەدی بریکی لاندکرۆزەر</td><td>6</td><td>38,000 د.ع</td><td>55,000 د.ع</td><td>17,000 د.ع</td><td style="color:#16a34a;font-weight:800">+102,000 د.ع</td><td>30.9%</td></tr>
        <tr><td>پلاکی مەکینە بۆش</td><td>20</td><td>10,000 د.ع</td><td>15,000 د.ع</td><td>5,000 د.ع</td><td style="color:#16a34a;font-weight:800">+100,000 د.ع</td><td>33.3%</td></tr>
      `;
    } else {
      tbody.innerHTML = list.map(item => {
        const unitP = item.sell - item.buy;
        const totP = unitP * item.sold;
        const margin = item.sell > 0 ? ((unitP / item.sell) * 100).toFixed(1) : 0;
        return `
          <tr>
            <td><strong>${item.name}</strong></td>
            <td>${item.sold} دانە</td>
            <td>${item.buy.toLocaleString()} د.ع</td>
            <td>${item.sell.toLocaleString()} د.ع</td>
            <td>${unitP.toLocaleString()} د.ع</td>
            <td style="color:#16a34a;font-weight:800">+${totP.toLocaleString()} د.ع</td>
            <td>${margin}%</td>
          </tr>
        `;
      }).join('');
    }
  }
}

// =============================================================
// 15. کاڵا کەمبووەکان (Low Stock Items)
// =============================================================
function loadLowStockItems() {
  const tbody = document.getElementById('lowStockTableBody');
  if (!tbody) return;

  const products = getPOSStorage('products', INITIAL_PRODUCTS);
  const lowItems = products.filter(p => (Number(p.quantity) || 0) <= (Number(p.min_stock) || 5));

  if (lowItems.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:24px;color:#16a34a;font-weight:700">✅ مەخزەن پڕە و هیچ کاڵایەک لە کەمیدا نییە</td></tr>';
    return;
  }

  tbody.innerHTML = lowItems.map(p => {
    const qty = Number(p.quantity) || 0;
    const isOut = qty === 0;
    return `
      <tr>
        <td><strong>${p.name}</strong></td>
        <td>${p.category_name || 'پارچە'}</td>
        <td><code>${p.part_number || '-'}</code></td>
        <td>${p.location || 'A-01'}</td>
        <td style="color:${isOut ? '#dc2626' : '#d97706'};font-size:16px;font-weight:900">${qty} دانە</td>
        <td>${p.min_stock || 5} دانە</td>
        <td><span class="pos-badge ${isOut ? 'danger' : 'warning'}">${isOut ? '🚫 تەواوبووە' : '📉 لە کەمیدایە'}</span></td>
        <td><button class="btn btn-primary btn-sm" onclick="switchPage('purchases')">📥 داواکردنی کڕین</button></td>
      </tr>
    `;
  }).join('');
}

// =============================================================
// 16. جۆردی فرۆشراوەکان (Sales Audit)
// =============================================================
async function loadSalesAudit() {
  const tbody = document.getElementById('salesAuditTableBody');
  if (!tbody) return;

  initSalesAuditDates();
  const dateFrom = document.getElementById('salesAuditDateFrom')?.value || '';
  const dateTo = document.getElementById('salesAuditDateTo')?.value || '';

  if (dateFrom && dateTo && dateFrom > dateTo) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#dc2626">بەرواری دەستپێک دەبێت پێش بەرواری کۆتایی بێت.</td></tr>';
    document.getElementById('salesAuditTotalQty').textContent = '0 دانە';
    document.getElementById('salesAuditTotalRevenue').textContent = '0 د.ع';
    document.getElementById('salesAuditTotalPaid').textContent = '0 د.ع';
    salesAuditChartItems = [];
    renderSalesAuditChart([]);
    hideSalesAuditDetails();
    return;
  }

  let sales = getPOSStorage('sales', []);
  try {
    const res = await fetch('/api/sales');
    const json = await res.json();
    if (res.ok && json.success && Array.isArray(json.data)) {
      sales = json.data;
      setPOSStorage('sales', sales);
    }
  } catch (e) {
    // Keep local/cached sales when the API is unavailable.
  }

  const filtered = sales.filter(sale => {
    if (!dateFrom && !dateTo) return true;
    const rawDate = sale.sale_date || sale.created_at || sale.date || '';
    const saleDate = String(rawDate).slice(0, 10);
    if (!saleDate) return false;
    if (dateFrom && saleDate < dateFrom) return false;
    if (dateTo && saleDate > dateTo) return false;
    return true;
  });

  const byProduct = new Map();
  let totalQty = 0;
  let totalRevenue = 0;
  let totalPaid = 0;

  filtered.forEach(sale => {
    const qty = Number(sale.quantity) || 0;
    const unitPrice = Number(sale.unit_price) || 0;
    const discount = Number(sale.discount) || 0;
    const saleRevenue = sale.total_price !== undefined
      ? (Number(sale.total_price) || 0)
      : Math.max(0, (qty * unitPrice) - discount);
    const paid = sale.paid_amount !== undefined
      ? (Number(sale.paid_amount) || 0)
      : saleRevenue;

    totalQty += qty;
    totalRevenue += saleRevenue;
    totalPaid += paid;

    const productName = sale.product_name || sale.stock_name || sale.name || 'بەرهەمی نەناسراو';
    const productCode = sale.part_number || sale.qr_code || '—';
    const key = `${sale.product_id || ''}|${productName}|${productCode}`;
    const current = byProduct.get(key) || {
      name: productName,
      code: productCode,
      sold: 0,
      revenue: 0
    };
    current.sold += qty;
    current.revenue += saleRevenue;
    byProduct.set(key, current);
  });

  const list = Array.from(byProduct.values())
    .sort((a, b) => b.sold - a.sold)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  document.getElementById('salesAuditTotalQty').textContent = `${totalQty.toLocaleString()} دانە`;
  document.getElementById('salesAuditTotalRevenue').textContent = `${totalRevenue.toLocaleString()} د.ع`;
  document.getElementById('salesAuditTotalPaid').textContent = `${totalPaid.toLocaleString()} د.ع`;

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#64748b">لە ئەم ماوەیەدا فرۆشتن نییە.</td></tr>';
    salesAuditChartItems = [];
    renderSalesAuditChart([]);
    hideSalesAuditDetails();
    return;
  }

  salesAuditChartItems = list;
  renderSalesAuditChart(list);

  tbody.innerHTML = list.map((item, idx) => `
    <tr onmouseenter="if(salesAuditChartItems[${idx}]) showSalesAuditDetails(salesAuditChartItems[${idx}])">
      <td><strong>#${item.rank}</strong></td>
      <td><strong>${item.name}</strong></td>
      <td><code>${item.code}</code></td>
      <td style="font-weight:800;color:#2563eb">${item.sold} دانە</td>
      <td style="font-weight:800;color:#16a34a">${item.revenue.toLocaleString()} د.ع</td>
      <td><span class="pos-badge success">پڕفرۆش</span></td>
    </tr>
  `).join('');
}

// =============================================================
// 17. کەشف حساب پارە (Cash Statement)
// =============================================================
function loadCashStatement() {
  const tbody = document.getElementById('cashStatementTableBody');
  if (!tbody) return;

  const rows = [
    { date: '2026-11-25 09:30', type: 'فرۆشتن', desc: 'داهاتی فرۆشتنی کاشی پسوڵە #101', in: 110000, out: 0, balance: 4610000 },
    { date: '2026-11-25 11:15', type: 'مەسروفات', desc: 'کرێی کارەبا و مۆلیدە', in: 0, out: 45000, balance: 4565000 },
    { date: '2026-11-25 14:00', type: 'وەرگرتنەوەی قەرز', desc: 'پارەی وەرگیراو لە کڕیار شوان', in: 150000, out: 0, balance: 4715000 },
    { date: '2026-11-25 16:30', type: 'دانەوە بە کۆمپانیا', desc: 'پارەی دراو بە کۆمپانیای ئەڵمان پارت', in: 0, out: 300000, balance: 4415000 }
  ];

  tbody.innerHTML = rows.map(r => `
    <tr>
      <td>${r.date}</td>
      <td><span class="pos-badge ${r.in > 0 ? 'success' : 'danger'}">${r.type}</span></td>
      <td>${r.desc}</td>
      <td style="color:#16a34a;font-weight:700">${r.in > 0 ? `+${r.in.toLocaleString()} د.ع` : '-'}</td>
      <td style="color:#dc2626;font-weight:700">${r.out > 0 ? `-${r.out.toLocaleString()} د.ع` : '-'}</td>
      <td style="font-weight:900;color:#1e3a8a">${r.balance.toLocaleString()} د.ع</td>
    </tr>
  `).join('');
}

// =============================================================
// 18. کەشف حساب کریار (Customer Statement)
// =============================================================
function initCustomerStatementPage() {
  const select = document.getElementById('stmtCustomerSelect');
  const debtors = getPOSStorage('debtors_records', [
    { id: 1, name: 'سەردار محمد', phone: '07501234567', debt: 24000 },
    { id: 2, name: 'شوان کاروان قادر', phone: '07709876543', debt: 350000 },
    { id: 3, name: 'محمد علی احمد', phone: '07505554433', debt: 150000 }
  ]);

  if (select) {
    select.innerHTML = '<option value="">-- کڕیارێک هەڵبژێرە --</option>' +
      debtors.map(d => `<option value="${d.id}" data-phone="${d.phone}" data-debt="${d.debt}" data-name="${d.name}">${d.name}</option>`).join('');
  }
}

function loadCustomerStatement() {
  const select = document.getElementById('stmtCustomerSelect');
  const opt = select?.options[select.selectedIndex];
  if (!opt || !select.value) return;

  const name = opt.getAttribute('data-name');
  const phone = opt.getAttribute('data-phone');
  const debt = Number(opt.getAttribute('data-debt')) || 0;

  if (document.getElementById('stmtCustPhone')) document.getElementById('stmtCustPhone').textContent = phone || '-';
  if (document.getElementById('stmtCustBalance')) document.getElementById('stmtCustBalance').textContent = `${debt.toLocaleString()} د.ع`;
  if (document.getElementById('stmtPrintDetails')) {
    document.getElementById('stmtPrintDetails').innerHTML = `کڕیار: <strong>${name}</strong> | مۆبایل: ${phone} | بەروار: ${new Date().toISOString().slice(0, 10)}`;
  }

  const tbody = document.getElementById('customerStatementTableBody');
  if (!tbody) return;

  const rows = [
    { date: '2026-10-15', type: 'پسوڵەی فرۆشتن', desc: 'کڕینی پادی بریک و فلتەر', plus: debt + 50000, minus: 0, balance: debt + 50000 },
    { date: '2026-11-01', type: 'پارەدان (کاش)', desc: 'دانەوەی بەشێک لە قەرز', plus: 0, minus: 50000, balance: debt }
  ];

  tbody.innerHTML = rows.map(r => `
    <tr>
      <td>${r.date}</td>
      <td><strong>${r.type}</strong></td>
      <td>${r.desc}</td>
      <td style="color:#2563eb;font-weight:700">${r.plus > 0 ? r.plus.toLocaleString() + ' د.ع' : '-'}</td>
      <td style="color:#16a34a;font-weight:700">${r.minus > 0 ? r.minus.toLocaleString() + ' د.ع' : '-'}</td>
      <td style="color:#dc2626;font-weight:900">${r.balance.toLocaleString()} د.ع</td>
    </tr>
  `).join('');
}

// =============================================================
// 19. کەشف حساب کرین (Purchase Statement)
// =============================================================
function initPurchaseStatementPage() {
  const select = document.getElementById('stmtSupplierSelect');
  const suppliers = getPOSStorage('companies', INITIAL_COMPANIES);

  if (select) {
    select.innerHTML = '<option value="">-- کۆمپانیایەک هەڵبژێرە --</option>' +
      suppliers.map(s => `<option value="${s.id}" data-name="${s.name}">${s.name}</option>`).join('');
  }
}

function loadSupplierStatement() {
  const select = document.getElementById('stmtSupplierSelect');
  const tbody = document.getElementById('supplierStatementTableBody');
  if (!tbody || !select?.value) return;

  const supId = Number(select.value);
  const sup = cachedCompanyDebts.find(s => Number(s.id) === supId);
  const opening = Number(sup?.opening_balance_iqd) || 0;
  const purchases = getPOSStorage('pos_purchases', []).filter(p => Number(p.supplier_id) === supId && p.status !== 'cancelled');
  const payments = getPOSStorage('supplier_payments', []).filter(p => Number(p.supplier_id) === supId);

  const events = [];
  if (opening > 0) {
    events.push({
      date: sup?.opening_balance_date || '-',
      desc: `قەرزی سەرەتایی${sup?.opening_balance_note ? ' — ' + sup.opening_balance_note : ''}`,
      plus: opening,
      minus: 0
    });
  }
  purchases.forEach(p => {
    events.push({
      date: String(p.purchased_at || p.created_at || '').slice(0, 10),
      desc: `وەسڵی کڕین #PUR-${p.id}`,
      plus: Number(p.total_amount) || 0,
      minus: Number(p.paid_amount) || 0
    });
  });
  payments.forEach(p => {
    events.push({
      date: String(p.paid_at || p.created_at || '').slice(0, 10),
      desc: p.notes || 'دانەوەی قەرز بە کۆمپانیا',
      plus: 0,
      minus: Number(p.amount) || 0
    });
  });

  if (!events.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--ds-muted)">هیچ مامەڵەیەک تۆمارنەکراوە</td></tr>';
    return;
  }

  let running = 0;
  tbody.innerHTML = events.map(r => {
    running += (r.plus - r.minus);
    return `
      <tr>
        <td class="tabular-nums">${escapeHtml(r.date)}</td>
        <td>${escapeHtml(r.desc)}</td>
        <td class="tabular-nums" style="color:var(--ds-primary);font-weight:700">${r.plus > 0 ? r.plus.toLocaleString() + ' د.ع' : '-'}</td>
        <td class="tabular-nums" style="color:var(--ds-success);font-weight:700">${r.minus > 0 ? r.minus.toLocaleString() + ' د.ع' : '-'}</td>
        <td class="tabular-nums" style="color:${running > 0 ? 'var(--ds-danger)' : 'var(--ds-success)'};font-weight:900">${running.toLocaleString()} د.ع</td>
      </tr>
    `;
  }).join('');
}

// =============================================================
// 20. جەردی کڕدراوەکان (Purchases Audit)
// =============================================================
function loadPurchaseAudit() {
  const tbody = document.getElementById('purchaseAuditTableBody');
  if (!tbody) return;

  const products = getPOSStorage('products', INITIAL_PRODUCTS);
  tbody.innerHTML = products.slice(0, 8).map(p => {
    const qty = 20 + Math.floor(Math.random() * 30);
    const cost = qty * (p.buy_price_iqd || 10000);
    return `
      <tr>
        <td><strong>${p.name}</strong></td>
        <td><code>${p.part_number || '-'}</code></td>
        <td style="font-weight:800;color:#2563eb">${qty} دانە</td>
        <td style="font-weight:800;color:#16a34a">${cost.toLocaleString()} د.ع</td>
        <td>${(p.buy_price_iqd || 10000).toLocaleString()} د.ع</td>
      </tr>
    `;
  }).join('');
}

// =============================================================
// 21. ڕاپۆرتی پارە (Financial Statement)
// =============================================================
function loadMoneyReport() {
  const rev = 24500000;
  const cost = 16200000;
  const gross = rev - cost;
  const exp = 1450000;
  const net = gross - exp;

  if (document.getElementById('finReportSales')) document.getElementById('finReportSales').textContent = `${rev.toLocaleString()} د.ع`;
  if (document.getElementById('finReportCost')) document.getElementById('finReportCost').textContent = `${cost.toLocaleString()} د.ع`;
  if (document.getElementById('finReportGross')) document.getElementById('finReportGross').textContent = `${gross.toLocaleString()} د.ع`;
  if (document.getElementById('finReportExpenses')) document.getElementById('finReportExpenses').textContent = `${exp.toLocaleString()} د.ع`;
  if (document.getElementById('finReportNet')) document.getElementById('finReportNet').textContent = `+${net.toLocaleString()} د.ع`;
}

// =============================================================
// =============================================================
// 22. جەردکردن (Stocktaking & Reconciliation)
// =============================================================
const STOCKTAKING_DRAFT_KEY = 'autopart_stocktaking_draft';
let _stocktakingProducts = [];
let _stocktakingDraft = {}; // { [productId]: { counted_qty, baseline_sys_qty, reason } }
let _activeStocktakingShelf = '';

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
  const today = new Date().toISOString().slice(0, 10);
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
  const today = new Date().toISOString().slice(0, 10);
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
