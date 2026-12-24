// Shared UI System Helpers (Lucide icons + semantic state templates)
(function () {
  let rafScheduled = false;

  function renderLucideIcons(root) {
    if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
    try {
      window.lucide.createIcons({
        attrs: { class: 'lucide-icon', 'stroke-width': '1.85' },
        ...(root ? { root } : {})
      });
    } catch (err) {
      // Ignore partial DOM icon errors
    }
  }

  function scheduleIconPass() {
    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(() => {
      rafScheduled = false;
      renderLucideIcons();
    });
  }

  function dsStateHtml({ type = 'empty', icon = 'inbox', title = '', message = '' } = {}) {
    const cls = `ds-state ds-state-${type}`;
    const iconHtml = type === 'loading'
      ? '<div class="ds-spinner" aria-hidden="true"></div>'
      : `<div class="ds-state-icon"><i data-lucide="${icon}"></i></div>`;
    return `
      <div class="${cls}" role="${type === 'error' ? 'alert' : 'status'}">
        ${iconHtml}
        ${title ? `<div class="ds-state-title">${title}</div>` : ''}
        ${message ? `<div class="ds-state-desc">${message}</div>` : ''}
      </div>
    `;
  }

  window.renderLucideIcons = renderLucideIcons;
  window.dsStateHtml = dsStateHtml;

  document.addEventListener('DOMContentLoaded', () => {
    renderLucideIcons();
    if (typeof MutationObserver !== 'undefined' && document.body) {
      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.addedNodes && m.addedNodes.length > 0) {
            scheduleIconPass();
            break;
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  });
})();
