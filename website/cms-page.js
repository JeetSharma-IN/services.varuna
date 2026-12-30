(() => {
  'use strict';
  const api = String(window.VARUNA_CONFIG?.apiBase || '').replace(/\/$/, '');
  const params = new URLSearchParams(location.search);
  const slug = params.get('slug') || '';
  const title = document.getElementById('cmsTitle');
  const excerpt = document.getElementById('cmsExcerpt');
  const content = document.getElementById('cmsContent');
  const status = document.getElementById('cmsStatus');
  function addTextBlock(parent, tag, text) { const el = document.createElement(tag); el.textContent = text; parent.appendChild(el); }
  function renderPlainMarkdown(source) {
    // Deliberately supports a small safe Markdown subset. It never injects HTML.
    const lines = String(source || '').split(/\r?\n/);
    let list = null;
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { list = null; continue; }
      const heading = /^(#{1,3})\s+(.+)$/.exec(line);
      const bullet = /^[-*]\s+(.+)$/.exec(line);
      if (heading) { list = null; addTextBlock(content, `h${heading[1].length + 1}`, heading[2]); }
      else if (bullet) { if (!list) { list = document.createElement('ul'); content.appendChild(list); } addTextBlock(list, 'li', bullet[1]); }
      else { list = null; addTextBlock(content, 'p', line); }
    }
  }
  if (!api || !slug || !/^[a-z0-9-]{2,120}$/.test(slug)) {
    title.textContent = 'Page unavailable'; status.textContent = 'This page is not configured or its address is invalid.'; return;
  }
  fetch(`${api}/api/v1/public/pages/${encodeURIComponent(slug)}`, { headers: { Accept: 'application/json' } })
    .then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.message || 'This page is not available.'); return data; })
    .then(page => { title.textContent = page.title; excerpt.textContent = page.excerpt || ''; document.title = page.seoTitle || page.title; renderPlainMarkdown(page.contentMarkdown); })
    .catch(error => { title.textContent = 'Page unavailable'; status.textContent = error.message || 'Please contact Varuna for assistance.'; });
})();
