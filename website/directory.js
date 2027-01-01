/* VARUNA V20.0 — Server-Paginated Care Directory, Skeletons & Horizontal Showcase Rows */
(() => {
  'use strict';

  const API = String(window.VARUNA_CONFIG?.apiBase || '').replace(/\/$/, '');
  const PAGE_SIZE = 12;

  const PAGE_PATHS = {
    hospitals: '/api/v1/public/hospitals/page',
    doctors: '/api/v1/public/doctors/page',
    specialities: '/api/v1/public/specialities/page'
  };

  const LEGACY_PATHS = {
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

  function refreshScrollLayout() {
    if (window.ScrollTrigger && typeof window.ScrollTrigger.refresh === 'function') {
      window.requestAnimationFrame(() => {
        try { window.ScrollTrigger.refresh(); } catch { /* ignore */ }
      });
    }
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
    window.location.href = `medical-assist.html?topic=${encodeURIComponent(prefillText)}#medical-enquiry`;
    return false;
  }

  function buildPlaceholder(isDoctor) {
    const ph = el('div', 'directory-card-placeholder');
    const logo = document.createElement('img');
    logo.src = 'assets/varuna-logo/varuna-mark-128.webp';
    logo.alt = '';
    logo.loading = 'lazy';
    ph.append(logo, el('span', '', isDoctor ? 'VERIFIED SPECIALIST' : 'PARTNER HOSPITAL'));
    return ph;
  }

  function buildSkeletonCards(count, featured = false) {
    const nodes = [];
    for (let i = 0; i < count; i += 1) {
      const card = el('div', featured ? 'featured-card is-skeleton' : 'directory-card is-skeleton');
      card.setAttribute('aria-hidden', 'true');
      card.append(
        el('div', featured ? 'skel-media is-featured' : 'skel-media'),
        el('div', 'skel-body')
      );
      const body = card.lastChild;
      body.append(
        el('div', 'skel-line skel-sm'),
        el('div', 'skel-line skel-lg'),
        el('div', 'skel-line skel-md')
      );
      nodes.push(card);
    }
    return nodes;
  }

  function buildMediaHeader(imageUrl, label, badgeText, isDoctor, compact = false) {
    const cls = compact
      ? (isDoctor ? 'featured-card-media is-doctor' : 'featured-card-media')
      : (isDoctor ? 'directory-card-media is-doctor' : 'directory-card-media');
    const wrap = el('div', cls);
    const resolved = resolveImageUrl(imageUrl);
    if (resolved) {
      const img = document.createElement('img');
      img.className = compact ? 'featured-card-media-img' : 'directory-card-media-img';
      img.src = resolved;
      img.alt = label || 'Varuna directory image';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => {
        img.remove();
        wrap.prepend(buildPlaceholder(isDoctor));
      }, { once: true });
      wrap.append(img);
    } else {
      wrap.append(buildPlaceholder(isDoctor));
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
      const specs = String(item.specialitiesSummary).split(',').map(s => s.trim()).filter(Boolean).slice(0, 4);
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
      prefillEnquiryOnPage(`I would like a non-clinical treatment estimate and coordination details for ${item.name} (${item.city || 'India'}).\n\nPreferred travel dates & requirements: `);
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
      prefillEnquiryOnPage(`I would like to coordinate a consultation / second-opinion logistics with ${details}.\n\nOrigin country & tentative dates: `);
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
      prefillEnquiryOnPage(`I am looking for treatment coordination & hospital estimates in India for: ${item.name}.\n\nOrigin country, preferred city & tentative dates: `);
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

  function buildFeaturedCard(kind, item) {
    const isDoc = kind === 'doctors';
    const card = el('article', 'featured-card');
    const badge = isDoc
      ? (Number(item.experienceYears) > 0 ? `${item.experienceYears}+ Yrs` : 'Verified')
      : (item.bedCount ? `${item.bedCount}+ Beds` : (item.establishedYear ? `Est. ${item.establishedYear}` : 'Partner'));
    card.append(buildMediaHeader(item.imageUrl, isDoc ? item.fullName : item.name, badge, isDoc, true));

    const body = el('div', 'featured-card-body');
    const kicker = isDoc ? (item.specialty || 'Medical Specialist') : [item.city, item.state].filter(Boolean).join(', ');
    body.append(el('div', 'directory-meta', kicker || 'India'));
    body.append(el('h3', '', isDoc ? item.fullName : item.name));

    const sub = isDoc
      ? [item.hospital, item.city].filter(Boolean).join(' · ')
      : (item.accreditation || item.specialitiesSummary || 'Multi-Specialty Care');
    body.append(el('p', 'featured-card-sub', sub));

    const foot = el('div', 'featured-card-foot');
    const cta = el('button', 'directory-cta', isDoc ? 'Consult ↓' : 'Free Estimate ↓');
    cta.type = 'button';
    cta.addEventListener('click', () => {
      if (isDoc) {
        const details = [item.fullName, item.specialty, item.hospital].filter(Boolean).join(' — ');
        prefillEnquiryOnPage(`I would like to coordinate a consultation with ${details}.\n\nOrigin country & tentative dates: `);
      } else {
        prefillEnquiryOnPage(`I would like a non-clinical treatment estimate for ${item.name} (${item.city || 'India'}).\n\nPreferred travel dates & requirements: `);
      }
    });
    foot.append(cta);
    body.append(foot);
    card.append(body);
    return card;
  }

  function showEmpty(host, countEl, message) {
    host.replaceChildren(el('div', 'directory-empty', message));
    if (countEl) countEl.textContent = '0 records';
  }

  async function fetchJsonWithRetry(url, attempt = 1) {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < 3) {
        await new Promise(r => setTimeout(r, 2000 * attempt));
        return fetchJsonWithRetry(url, attempt + 1);
      }
      return res;
    } catch (err) {
      if (attempt < 3) {
        await new Promise(r => setTimeout(r, 2000 * attempt));
        return fetchJsonWithRetry(url, attempt + 1);
      }
      throw err;
    }
  }

  const legacyCache = {};

  async function fetchLegacyPaged(kind, { page = 0, size = PAGE_SIZE, city = '', specialty = '', q = '' }) {
    if (!legacyCache[kind]) {
      const legacyRes = await fetchJsonWithRetry(`${API}${LEGACY_PATHS[kind]}`);
      if (!legacyRes.ok) throw new Error('Directory service is currently unavailable.');
      const all = await legacyRes.json();
      legacyCache[kind] = Array.isArray(all) ? all : [];
    }
    const rows = legacyCache[kind];
    const cities = [...new Set(rows.map(r => (r.city || '').trim()).filter(Boolean))].sort();
    const specs = kind === 'doctors' ? [...new Set(rows.map(r => (r.specialty || '').trim()).filter(Boolean))].sort() : [];
    const ql = q.trim().toLowerCase();
    const filtered = rows.filter(item => {
      if (city && String(item.city || '').trim().toLowerCase() !== city.toLowerCase()) return false;
      if (specialty && String(item.specialty || '').trim().toLowerCase() !== specialty.toLowerCase()) return false;
      return !ql || JSON.stringify(item).toLowerCase().includes(ql);
    });
    const start = page * size;
    const slice = filtered.slice(start, start + size);
    return {
      items: slice,
      page,
      size,
      totalElements: filtered.length,
      totalPages: Math.ceil(filtered.length / size),
      hasMore: start + slice.length < filtered.length,
      cities,
      specialties: specs
    };
  }

  async function fetchDirectoryPage(kind, opts = {}) {
    const { page = 0, size = PAGE_SIZE, city = '', specialty = '', q = '' } = opts;
    if (!API) return null;
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    if (city) params.set('city', city);
    if (specialty && kind === 'doctors') params.set('specialty', specialty);
    if (q) params.set('q', q);

    const res = await fetchJsonWithRetry(`${API}${PAGE_PATHS[kind]}?${params.toString()}`);
    if (res.ok) {
      return await res.json();
    }
    // Seamless resilience: fall back to the unpaged endpoint if /page is unavailable or restarting
    if (res.status === 404 || res.status === 405 || res.status >= 500) {
      return fetchLegacyPaged(kind, opts);
    }
    throw new Error('Directory service is currently unavailable.');
  }

  function buildCard(kind, item, onSelectSpeciality) {
    if (kind === 'hospitals') return buildHospitalCard(item);
    if (kind === 'doctors') return buildDoctorCard(item);
    return buildSpecialityCard(item, onSelectSpeciality);
  }

  function createPagedDirectory(container, kind, opts = {}) {
    const sectionHost = container.closest('[data-care-panel], section');
    const toolbar = sectionHost?.querySelector('.directory-toolbar');
    const countEl = opts.countEl || sectionHost?.querySelector('[data-directory-count]');
    const queryInput = opts.searchInput || sectionHost?.querySelector('[data-directory-search]');
    const countBadge = opts.countBadge;

    let currentPage = 0;
    let loadedCount = 0;
    let totalElements = 0;
    let totalUnfiltered = null;
    let selectedCity = opts.initialCity || '';
    let selectedSpec = opts.initialSpecialty || '';
    let searchTerm = opts.initialSearch || '';
    let debounceTimer = 0;
    let requestSeq = 0;
    let isInitialized = false;

    let filterGroup = sectionHost?.querySelector('.directory-filters');
    if (filterGroup) filterGroup.remove();
    filterGroup = el('div', 'directory-filters');

    let citySelect = null;
    let specSelect = null;
    let clearBtn = null;

    if (toolbar && (kind === 'hospitals' || kind === 'doctors')) {
      citySelect = el('select', 'directory-select');
      citySelect.setAttribute('aria-label', 'Filter by city');
      citySelect.append(el('option', '', 'All Cities'));
      citySelect.options[0].value = '';
      filterGroup.append(citySelect);

      if (kind === 'doctors') {
        specSelect = el('select', 'directory-select');
        specSelect.setAttribute('aria-label', 'Filter by speciality');
        specSelect.append(el('option', '', 'All Specialities'));
        specSelect.options[0].value = '';
        filterGroup.append(specSelect);
      }

      clearBtn = el('button', 'directory-clear-btn hidden', 'Reset');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        selectedCity = '';
        selectedSpec = '';
        searchTerm = '';
        if (citySelect) citySelect.value = '';
        if (specSelect) specSelect.value = '';
        if (queryInput) queryInput.value = '';
        syncClearBtn();
        loadPage(0, false);
      });
      filterGroup.append(clearBtn);

      if (countEl && countEl.parentNode === toolbar) {
        toolbar.insertBefore(filterGroup, countEl);
      } else {
        toolbar.append(filterGroup);
      }
    }

    let moreWrap = sectionHost?.querySelector(`.directory-more-wrap[data-more-for="${kind}"]`);
    if (moreWrap) moreWrap.remove();
    moreWrap = el('div', 'directory-more-wrap');
    moreWrap.dataset.moreFor = kind;
    container.insertAdjacentElement('afterend', moreWrap);

    function syncClearBtn() {
      if (!clearBtn) return;
      const hasAny = Boolean(selectedCity || selectedSpec || searchTerm);
      clearBtn.classList.toggle('hidden', !hasAny);
    }

    function populateSelect(selectEl, allLabel, values, currentVal) {
      if (!selectEl || !Array.isArray(values) || !values.length) return;
      selectEl.replaceChildren();
      const first = document.createElement('option');
      first.value = '';
      first.textContent = allLabel;
      selectEl.append(first);
      values.forEach(v => {
        const opt = document.createElement('option');
        opt.value = v;
        opt.textContent = v;
        selectEl.append(opt);
      });
      if (currentVal) {
        const match = values.find(v => v.toLowerCase() === currentVal.toLowerCase());
        selectEl.value = match || '';
      }
    }

    function renderMoreButton(hasMore) {
      moreWrap.replaceChildren();
      if (!hasMore) return;
      const remaining = Math.max(0, totalElements - loadedCount);
      const nextBatch = Math.min(PAGE_SIZE, remaining || PAGE_SIZE);
      const btn = el('button', 'btn btn-outline directory-more-btn', `Show More (${remaining} remaining) ↓`);
      btn.type = 'button';
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        btn.textContent = `Loading next ${nextBatch}…`;
        await loadPage(currentPage + 1, true);
      });
      moreWrap.append(btn);
    }

    async function loadPage(page = 0, append = false) {
      const seq = ++requestSeq;
      if (!API) {
        showEmpty(container, countEl, 'Connect the VARUNA OS API in website/api-config.js to display live verified records.');
        if (countBadge) countBadge.textContent = '0';
        return;
      }

      if (!append) {
        if (countEl) countEl.textContent = 'Loading verified records…';
        container.replaceChildren(...buildSkeletonCards(6, false));
        moreWrap.replaceChildren();
      }

      try {
        const data = await fetchDirectoryPage(kind, {
          page,
          size: PAGE_SIZE,
          city: selectedCity,
          specialty: selectedSpec,
          q: searchTerm
        });
        if (seq !== requestSeq || !data) return;

        isInitialized = true;
        currentPage = Number(data.page || 0);
        totalElements = Number(data.totalElements || 0);

        const isUnfiltered = !selectedCity && !selectedSpec && !searchTerm;
        if (isUnfiltered && totalUnfiltered === null) {
          totalUnfiltered = totalElements;
        }
        if (countBadge && totalUnfiltered !== null) {
          countBadge.textContent = String(totalUnfiltered);
        } else if (countBadge && isUnfiltered) {
          countBadge.textContent = String(totalElements);
        }

        if (page === 0) {
          if (citySelect && Array.isArray(data.cities) && data.cities.length) {
            populateSelect(citySelect, `All Cities (${data.cities.length})`, data.cities, selectedCity);
          }
          if (specSelect && Array.isArray(data.specialties) && data.specialties.length) {
            populateSelect(specSelect, `All Specialities (${data.specialties.length})`, data.specialties, selectedSpec);
          }
        }

        const items = Array.isArray(data.items) ? data.items : [];
        if (!append && !items.length) {
          const hasFilter = Boolean(selectedCity || selectedSpec || searchTerm);
          const label = kind === 'hospitals' ? 'hospitals' : (kind === 'doctors' ? 'doctors' : 'specialities');
          const emptyMsg = hasFilter
            ? `No matching ${label} found for your filter. Try clearing the search or choosing another city/speciality.`
            : `No published ${label} yet. Add and publish ${label} inside Varuna Staff Desk and they appear here automatically.`;
          showEmpty(container, countEl, emptyMsg);
          moreWrap.replaceChildren();
          refreshScrollLayout();
          return;
        }

        const cards = items.map(item => buildCard(kind, item, opts.onSelectSpeciality));
        if (append) {
          container.append(...cards);
          loadedCount += items.length;
        } else {
          container.replaceChildren(...cards);
          loadedCount = items.length;
        }

        if (countEl) {
          countEl.textContent = `Showing ${loadedCount} of ${totalElements} verified records`;
        }
        renderMoreButton(Boolean(data.hasMore));
        refreshScrollLayout();
      } catch (err) {
        if (seq !== requestSeq) return;
        if (!append) {
          showEmpty(container, countEl, err.message || 'Could not load directory right now.');
          refreshScrollLayout();
        } else {
          renderMoreButton(true);
        }
      }
    }

    citySelect?.addEventListener('change', () => {
      selectedCity = citySelect.value;
      syncClearBtn();
      loadPage(0, false);
    });

    specSelect?.addEventListener('change', () => {
      selectedSpec = specSelect.value;
      syncClearBtn();
      loadPage(0, false);
    });

    if (queryInput && searchTerm) queryInput.value = searchTerm;
    queryInput?.addEventListener('input', () => {
      window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        searchTerm = queryInput.value.trim();
        syncClearBtn();
        loadPage(0, false);
      }, 240);
    });

    syncClearBtn();

    return {
      loadInitial: () => (isInitialized ? Promise.resolve() : loadPage(0, false)),
      applySpecialty: specName => {
        selectedSpec = specName || '';
        selectedCity = '';
        searchTerm = '';
        if (citySelect) citySelect.value = '';
        if (queryInput) queryInput.value = '';
        if (specSelect) {
          const exists = [...specSelect.options].some(o => o.value.toLowerCase() === selectedSpec.toLowerCase());
          if (!exists && selectedSpec) {
            const opt = document.createElement('option');
            opt.value = selectedSpec;
            opt.textContent = selectedSpec;
            specSelect.append(opt);
          }
          specSelect.value = selectedSpec;
        }
        syncClearBtn();
        return loadPage(0, false);
      }
    };
  }

  /* Horizontal manual-scroll showcase rows on medical-assist.html (Row 1: Doctors, Row 2: Hospitals) */
  async function initFeaturedShowcaseRows(activateExplorerTab, onTotalKnown) {
    const section = document.querySelector('#featuredNetworkSection');
    if (!section) return;

    const docTrack = section.querySelector('[data-featured-track="doctors"]');
    const hospTrack = section.querySelector('[data-featured-track="hospitals"]');

    function syncRowArrows(kind, track) {
      const prevBtn = section.querySelector(`[data-scroll-row="${kind}"][data-scroll-dir="-1"]`);
      const nextBtn = section.querySelector(`[data-scroll-row="${kind}"][data-scroll-dir="1"]`);
      if (!track || !prevBtn || !nextBtn) return;
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      prevBtn.disabled = track.scrollLeft <= 4;
      nextBtn.disabled = maxScroll <= 4 || track.scrollLeft >= maxScroll - 4;
    }

    section.querySelectorAll('[data-scroll-row]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetKind = btn.dataset.scrollRow;
        const dir = Number(btn.dataset.scrollDir || 1);
        const track = section.querySelector(`[data-featured-track="${targetKind}"]`);
        if (!track) return;
        const step = Math.max(300, Math.round(track.clientWidth * 0.78));
        track.scrollBy({ left: dir * step, behavior: 'smooth' });
      });
    });

    [['doctors', docTrack], ['hospitals', hospTrack]].forEach(([k, tr]) => {
      if (!tr) return;
      tr.addEventListener('scroll', () => syncRowArrows(k, tr), { passive: true });
      window.addEventListener('resize', () => syncRowArrows(k, tr), { passive: true });
    });

    section.querySelectorAll('[data-jump-directory-tab]').forEach(btn => {
      btn.addEventListener('click', ev => {
        const tab = btn.dataset.jumpDirectoryTab;
        const target = document.querySelector('#care-directory');
        if (!target || !activateExplorerTab) return;
        ev.preventDefault();
        activateExplorerTab(tab);
        const top = target.getBoundingClientRect().top + window.scrollY - 104;
        window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'smooth' });
      });
    });

    if (!API) {
      if (docTrack) docTrack.replaceChildren(el('div', 'directory-empty', 'Connect the Varuna API to preview verified specialists.'));
      if (hospTrack) hospTrack.replaceChildren(el('div', 'directory-empty', 'Connect the Varuna API to preview partner hospitals.'));
      return;
    }

    if (docTrack) docTrack.replaceChildren(...buildSkeletonCards(4, true));
    if (hospTrack) hospTrack.replaceChildren(...buildSkeletonCards(4, true));

    const loadRow = async (kind, trackEl, countNode) => {
      if (!trackEl) return;
      try {
        const data = await fetchDirectoryPage(kind, { page: 0, size: 10 });
        const items = Array.isArray(data?.items) ? data.items : [];
        if (data?.totalElements != null) {
          if (countNode) countNode.textContent = `${data.totalElements} verified`;
          onTotalKnown?.(kind, data.totalElements);
        }
        if (!items.length) {
          trackEl.replaceChildren(el('div', 'directory-empty', `No published ${kind} yet.`));
          syncRowArrows(kind, trackEl);
          return;
        }
        trackEl.replaceChildren(...items.map(item => buildFeaturedCard(kind, item)));
        window.requestAnimationFrame(() => syncRowArrows(kind, trackEl));
      } catch (err) {
        trackEl.replaceChildren(el('div', 'directory-empty', err.message || `Could not load ${kind} right now.`));
        syncRowArrows(kind, trackEl);
      }
    };

    await Promise.all([
      loadRow('doctors', docTrack, section.querySelector('[data-featured-count="doctors"]')),
      loadRow('hospitals', hospTrack, section.querySelector('[data-featured-count="hospitals"]'))
    ]);
    // Crucial: recalculate GSAP ScrollTrigger positions for the pinned deck below #featured-network
    refreshScrollLayout();
  }

  async function initCareExplorer() {
    const explorer = document.querySelector('#careDirectoryExplorer');
    if (!explorer) return false;

    const tabs = [...explorer.querySelectorAll('[data-care-tab]')];
    const panels = [...explorer.querySelectorAll('[data-care-panel]')];
    const controllers = {};

    function activateTab(name) {
      tabs.forEach(t => t.setAttribute('aria-selected', String(t.dataset.careTab === name)));
      panels.forEach(p => p.classList.toggle('hidden', p.dataset.carePanel !== name));
      if (controllers[name]) {
        controllers[name].loadInitial().catch(e => console.error(e));
      } else {
        refreshScrollLayout();
      }
    }

    tabs.forEach(t => t.addEventListener('click', () => activateTab(t.dataset.careTab)));

    const onSelectSpeciality = specName => {
      activateTab('doctors');
      controllers.doctors?.applySpecialty(specName);
    };

    for (const kind of ['hospitals', 'doctors', 'specialities']) {
      const host = explorer.querySelector(`[data-directory-list="${kind}"]`);
      const badge = explorer.querySelector(`[data-tab-count="${kind}"]`);
      if (!host) continue;
      controllers[kind] = createPagedDirectory(host, kind, {
        countBadge: badge,
        onSelectSpeciality: kind === 'specialities' ? onSelectSpeciality : null
      });
    }

    // Reuse total counts returned by the featured rows for tab badges (cuts initial API calls from 5 to 3)
    const setTabBadge = (kind, total) => {
      const badge = explorer.querySelector(`[data-tab-count="${kind}"]`);
      if (badge && total != null) badge.textContent = String(total);
    };

    await Promise.all([
      controllers.hospitals?.loadInitial(),
      initFeaturedShowcaseRows(activateTab, setTabBadge),
      (async () => {
        const specBadge = explorer.querySelector('[data-tab-count="specialities"]');
        if (!specBadge || !API) return;
        try {
          const meta = await fetchDirectoryPage('specialities', { page: 0, size: 1 });
          if (meta && meta.totalElements != null) specBadge.textContent = String(meta.totalElements);
        } catch { /* non-blocking */ }
      })()
    ]);
    return true;
  }

  async function initStandaloneDirectory() {
    if (document.querySelector('#careDirectoryExplorer')) return;
    const host = document.querySelector('[data-directory-list]');
    if (!host) return;
    const kind = host.dataset.directoryList;
    if (!PAGE_PATHS[kind]) return;

    const params = new URLSearchParams(window.location.search);
    const initialSpec = kind === 'doctors' ? (params.get('speciality') || params.get('specialty') || '') : '';
    const initialCity = params.get('city') || '';
    const initialSearch = params.get('q') || '';

    const ctrl = createPagedDirectory(host, kind, {
      initialCity,
      initialSpecialty: initialSpec,
      initialSearch
    });
    await ctrl.loadInitial();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initCareExplorer().catch(e => console.error(e));
    initStandaloneDirectory().catch(e => console.error(e));
  });
})();
