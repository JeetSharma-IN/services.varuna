/* VARUNA V11.0 — Care Directory Renderer */
(() => {
  'use strict';

  const API = String(window.VARUNA_CONFIG?.apiBase || '').replace(/\/$/, '');

  const PATHS = {
    hospitals: '/api/v1/public/hospitals',
    doctors: '/api/v1/public/doctors',
    specialities: '/api/v1/public/specialities'
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function safeExternalUrl(url) {
    if (!url) return '';
    try {
      const u = new URL(url);
      return u.protocol === 'https:' ? u.toString() : '';
    } catch {
      return '';
    }
  }

  function resolveImageUrl(url) {
    if (!url) return '';
    const trimmed = String(url).trim();
    if (trimmed.startsWith('/api/v1/public/media/')) {
      return API ? `${API}${trimmed}` : '';
    }
    return safeExternalUrl(trimmed);
  }

  function prefillEnquiryOnPage(prefillText) {
    const form = document.querySelector('#medicalEnquiryForm');
    if (form) {
      const msg = form.querySelector('textarea[name="message"]');
      if (msg) msg.value = prefillText;
      const top = form.getBoundingClientRect().top + window.scrollY - 104;
      window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'smooth' });
      window.setTimeout(() => {
        form.querySelector('input[name="name"]')?.focus({ preventScroll: true });
      }, 420);
      return true;
    }
    // From standalone hospitals/doctors/specialities pages, route straight to medical-assist.html enquiry desk
    window.location.href = `medical-assist.html?topic=${encodeURIComponent(prefillText)}#medical-enquiry`;
    return false;
  }

  function buildMediaHeader(imageUrl, label, badgeText, isDoctor) {
    const wrap = el('div', isDoctor ? 'directory-card-media is-doctor' : 'directory-card-media');
    const resolved = resolveImageUrl(imageUrl);
    if (resolved) {
      const bg = document.createElement('img');
      bg.className = 'directory-card-media-bg';
      bg.src = resolved;
      bg.alt = '';
      bg.setAttribute('aria-hidden', 'true');
      bg.loading = 'lazy';
      bg.decoding = 'async';

      const img = document.createElement('img');
      img.className = 'directory-card-media-img';
      img.src = resolved;
      img.alt = label || 'Varuna directory image';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => {
        bg.remove();
        img.remove();
        const ph = el('div', 'directory-card-placeholder');
        const logo = document.createElement('img');
        logo.src = 'assets/varuna-logo/varuna-mark-128.webp';
        logo.alt = '';
        logo.loading = 'lazy';
        ph.append(logo, el('span', '', isDoctor ? 'VERIFIED SPECIALIST' : 'PARTNER HOSPITAL'));
        wrap.prepend(ph);
      }, { once: true });
      wrap.append(bg, img);
    } else {
      const ph = el('div', 'directory-card-placeholder');
      const logo = document.createElement('img');
      logo.src = 'assets/varuna-logo/varuna-mark-128.webp';
      logo.alt = '';
      logo.loading = 'lazy';
      ph.append(logo, el('span', '', isDoctor ? 'VERIFIED SPECIALIST' : 'PARTNER HOSPITAL'));
      wrap.append(ph);
    }
    if (badgeText) {
      wrap.append(el('span', 'directory-media-pill', badgeText));
    }
    return wrap;
  }

  function buildHospitalCard(item) {
    const card = el('article', 'directory-card');
    const sinceText = item.establishedYear ? `Since ${item.establishedYear}` : (item.accreditation || 'Verified Partner');
    card.append(buildMediaHeader(item.imageUrl, item.name, sinceText, false));

    const body = el('div', 'directory-card-body');
    const loc = [item.city, item.state, item.country].filter(Boolean).join(', ');
    body.append(el('div', 'directory-meta', loc || 'India'));
    body.append(el('h3', '', item.name));

    if (item.address) {
      body.append(el('div', 'directory-address', `${item.address}${item.city && !item.address.toLowerCase().includes(item.city.toLowerCase()) ? `, ${item.city}` : ''}`));
    }

    const badges = el('div', 'directory-badges');
    if (item.establishedYear) badges.append(el('span', 'directory-badge directory-badge-accent', `Est. ${item.establishedYear}`));
    if (item.bedCount) badges.append(el('span', 'directory-badge', `${item.bedCount}+ Beds`));
    if (item.accreditation) badges.append(el('span', 'directory-badge', item.accreditation));
    if (item.internationalPatientDesk) badges.append(el('span', 'directory-badge', 'Int’l Patient Desk'));
    if (badges.childNodes.length) body.append(badges);

    if (item.specialitiesSummary) {
      const specs = String(item.specialitiesSummary).split(',').map(s => s.trim()).filter(Boolean).slice(0, 5);
      if (specs.length) {
        const specWrap = el('div', 'directory-badges');
        specs.forEach(s => specWrap.append(el('span', 'directory-badge', s)));
        body.append(specWrap);
      }
    }

    if (item.overview) {
      body.append(el('p', '', item.overview));
    }

    const foot = el('div', 'directory-card-foot');
    const cta = el('button', 'directory-cta', 'Get Free Estimate ↓');
    cta.type = 'button';
    cta.addEventListener('click', () => {
      prefillEnquiryOnPage(`I would like a non-clinical treatment estimate and coordination details for ${item.name} (${item.city || 'India'}).

Preferred travel dates & requirements: `);
    });
    foot.append(cta);

    const extUrl = safeExternalUrl(item.websiteUrl);
    if (extUrl) {
      const a = el('a', 'directory-secondary-link', 'Website ↗');
      a.href = extUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      foot.append(a);
    }
    body.append(foot);
    card.append(body);
    return card;
  }

  function buildDoctorCard(item) {
    const card = el('article', 'directory-card');
    const pill = Number(item.experienceYears) > 0 ? `${item.experienceYears}+ Years Exp.` : (item.specialty || 'Verified Specialist');
    card.append(buildMediaHeader(item.imageUrl, item.fullName, pill, true));

    const body = el('div', 'directory-card-body');
    body.append(el('div', 'directory-meta', item.specialty || 'Medical Specialist'));
    body.append(el('h3', '', item.fullName));

    if (item.qualifications) {
      body.append(el('div', 'directory-address', item.qualifications));
    }

    const affil = [item.hospital, item.city].filter(Boolean).join(' · ');
    if (affil) body.append(el('p', '', affil));

    const badges = el('div', 'directory-badges');
    if (item.languages) badges.append(el('span', 'directory-badge', item.languages));
    if (item.registrationNumber) badges.append(el('span', 'directory-badge', `Reg: ${item.registrationNumber}`));
    if (badges.childNodes.length) body.append(badges);

    if (item.biography) body.append(el('p', '', item.biography));

    const foot = el('div', 'directory-card-foot');
    const cta = el('button', 'directory-cta', 'Request Consultation ↓');
    cta.type = 'button';
    cta.addEventListener('click', () => {
      const details = [item.fullName, item.specialty, item.hospital].filter(Boolean).join(' — ');
      prefillEnquiryOnPage(`I would like to coordinate a consultation / second-opinion logistics with ${details}.

Origin country & tentative dates: `);
    });
    foot.append(cta);

    const profUrl = safeExternalUrl(item.officialProfileUrl);
    if (profUrl) {
      const a = el('a', 'directory-secondary-link', 'Profile ↗');
      a.href = profUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      foot.append(a);
    }
    body.append(foot);
    card.append(body);
    return card;
  }

  function buildSpecialityCard(item, onSelectSpeciality) {
    const card = el('article', 'directory-card');
    const body = el('div', 'directory-card-body');
    body.append(el('div', 'directory-meta', 'MEDICAL SPECIALITY'));
    body.append(el('h3', '', item.name));
    body.append(el('p', '', item.description || 'Coordinated hospital introductions, specialist opinions, and travel logistics across India.'));

    const foot = el('div', 'directory-card-foot');
    const estBtn = el('button', 'directory-cta', 'Get Estimate ↓');
    estBtn.type = 'button';
    estBtn.addEventListener('click', () => {
      prefillEnquiryOnPage(`I am looking for treatment coordination & hospital estimates in India for: ${item.name}.

Origin country, preferred city & tentative dates: `);
    });
    foot.append(estBtn);

    if (onSelectSpeciality) {
      const docBtn = el('button', 'directory-secondary-link', 'View Doctors →');
      docBtn.type = 'button';
      docBtn.addEventListener('click', () => onSelectSpeciality(item.name));
      foot.append(docBtn);
    } else {
      const docLink = el('a', 'directory-secondary-link', 'View Doctors →');
      docLink.href = `doctors.html?speciality=${encodeURIComponent(item.name)}`;
      foot.append(docLink);
    }

    body.append(foot);
    card.append(body);
    return card;
  }

  function showEmpty(host, countEl, message) {
    host.replaceChildren(el('div', 'directory-empty', message));
    if (countEl) countEl.textContent = '0 records';
  }

  async function fetchList(kind, attempt = 1) {
    if (!API) return null;
    try {
      const res = await fetch(`${API}${PATHS[kind]}`, { headers: { Accept: 'application/json' } });
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < 3) {
        await new Promise(r => setTimeout(r, 2500 * attempt));
        return fetchList(kind, attempt + 1);
      }
      if (!res.ok) throw new Error('Directory service is currently unavailable.');
      const rows = await res.json();
      return Array.isArray(rows) ? rows : [];
    } catch (err) {
      if (attempt < 3) {
        await new Promise(r => setTimeout(r, 2500 * attempt));
        return fetchList(kind, attempt + 1);
      }
      throw err;
    }
  }

  function mountList(container, kind, rows, opts = {}) {
    const countEl = opts.countEl || container.closest('[data-care-panel], section')?.querySelector('[data-directory-count]');
    const queryInput = opts.searchInput || container.closest('[data-care-panel], section')?.querySelector('[data-directory-search]');
    const countBadge = opts.countBadge;

    if (countBadge) countBadge.textContent = String(rows.length);

    if (!rows.length) {
      const label = kind === 'hospitals' ? 'hospitals' : (kind === 'doctors' ? 'doctors' : 'specialities');
      showEmpty(container, countEl, `No published ${label} yet. Add and publish ${label} inside VARUNA OS Operations Console and they appear here automatically.`);
      return;
    }

    let selectedCity = '';
    let selectedSpec = '';

    const sectionHost = container.closest('[data-care-panel], section');
    const toolbar = sectionHost?.querySelector('.directory-toolbar');
    const existingBar = sectionHost?.querySelector('.directory-filter-bar');
    if (existingBar) existingBar.remove();

    const cities = [...new Set(rows.map(r => (r.city || '').trim()).filter(Boolean))].sort();
    const specs = kind === 'doctors'
      ? [...new Set(rows.map(r => (r.specialty || '').trim()).filter(Boolean))].sort()
      : [];

    function renderFilterBar() {
      if (!toolbar || (cities.length < 2 && specs.length < 2)) return;
      let bar = sectionHost.querySelector('.directory-filter-bar');
      if (!bar) {
        bar = el('div', 'directory-filter-bar');
        toolbar.insertAdjacentElement('afterend', bar);
      }
      bar.textContent = '';

      if (cities.length >= 2) {
        bar.append(el('span', 'directory-filter-label', 'City:'));
        ['', ...cities].forEach(c => {
          const btn = el('button', selectedCity === c ? 'directory-filter-pill is-active' : 'directory-filter-pill', c || 'All Cities');
          btn.type = 'button';
          btn.addEventListener('click', () => {
            selectedCity = c;
            renderFilterBar();
            draw(queryInput ? queryInput.value : '');
          });
          bar.append(btn);
        });
      }

      if (specs.length >= 2) {
        bar.append(el('span', 'directory-filter-label', 'Speciality:'));
        ['', ...specs].forEach(s => {
          const btn = el('button', selectedSpec === s ? 'directory-filter-pill is-active' : 'directory-filter-pill', s || 'All Specialities');
          btn.type = 'button';
          btn.addEventListener('click', () => {
            selectedSpec = s;
            renderFilterBar();
            draw(queryInput ? queryInput.value : '');
          });
          bar.append(btn);
        });
      }
    }

    const draw = term => {
      const q = String(term || '').trim().toLowerCase();
      const filtered = rows.filter(item => {
        if (selectedCity && String(item.city || '').trim().toLowerCase() !== selectedCity.toLowerCase()) return false;
        if (selectedSpec && String(item.specialty || '').trim().toLowerCase() !== selectedSpec.toLowerCase()) return false;
        return !q || JSON.stringify(item).toLowerCase().includes(q);
      });
      if (countEl) countEl.textContent = `Showing ${filtered.length} of ${rows.length} verified records`;
      if (!filtered.length) {
        container.replaceChildren(el('div', 'directory-empty', 'No matching records found. Try clearing a filter or searching another keyword.'));
        return;
      }
      const cards = filtered.map(item => {
        if (kind === 'hospitals') return buildHospitalCard(item);
        if (kind === 'doctors') return buildDoctorCard(item);
        return buildSpecialityCard(item, opts.onSelectSpeciality);
      });
      container.replaceChildren(...cards);
    };

    const initialFilter = opts.initialFilter || '';
    if (queryInput && initialFilter) queryInput.value = initialFilter;
    renderFilterBar();
    draw(initialFilter);

    queryInput?.addEventListener('input', () => draw(queryInput.value));
  }

  async function initCareExplorer() {
    const explorer = document.querySelector('#careDirectoryExplorer');
    if (!explorer) return false;

    const tabs = [...explorer.querySelectorAll('[data-care-tab]')];
    const panels = [...explorer.querySelectorAll('[data-care-panel]')];

    function activateTab(name) {
      tabs.forEach(t => t.setAttribute('aria-selected', String(t.dataset.careTab === name)));
      panels.forEach(p => p.classList.toggle('hidden', p.dataset.carePanel !== name));
    }

    tabs.forEach(t => t.addEventListener('click', () => activateTab(t.dataset.careTab)));

    const onSelectSpeciality = specName => {
      activateTab('doctors');
      const docSearch = explorer.querySelector('[data-care-panel="doctors"] [data-directory-search]');
      if (docSearch) {
        docSearch.value = specName;
        docSearch.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };

    for (const kind of ['hospitals', 'doctors', 'specialities']) {
      const host = explorer.querySelector(`[data-directory-list="${kind}"]`);
      const badge = explorer.querySelector(`[data-tab-count="${kind}"]`);
      if (!host) continue;
      if (!API) {
        showEmpty(host, null, 'Connect the VARUNA OS API in website/api-config.js to display live verified hospitals, doctors, and specialities.');
        if (badge) badge.textContent = '0';
        continue;
      }
      try {
        const rows = await fetchList(kind);
        mountList(host, kind, rows || [], { countBadge: badge, onSelectSpeciality: kind === 'specialities' ? onSelectSpeciality : null });
      } catch (err) {
        showEmpty(host, null, err.message || 'Could not load directory right now.');
      }
    }
    return true;
  }

  async function initStandaloneDirectory() {
    if (document.querySelector('#careDirectoryExplorer')) return;
    const host = document.querySelector('[data-directory-list]');
    if (!host) return;
    const kind = host.dataset.directoryList;
    if (!PATHS[kind]) return;

    if (!API) {
      showEmpty(host, document.querySelector('[data-directory-count]'), 'Connect the VARUNA OS API in website/api-config.js to load live verified records.');
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const initialFilter = kind === 'doctors' ? (params.get('speciality') || '') : '';

    try {
      const rows = await fetchList(kind);
      mountList(host, kind, rows || [], { initialFilter });
    } catch (err) {
      showEmpty(host, document.querySelector('[data-directory-count]'), err.message || 'Could not load directory right now.');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initCareExplorer().catch(e => console.error(e));
    initStandaloneDirectory().catch(e => console.error(e));
  });
})();
