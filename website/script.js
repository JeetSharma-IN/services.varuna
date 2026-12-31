/* VRYZONICS V8.5 — Modular, XSS-safe frontend with zero ScrollTrigger/smooth-scroll conflicts. */
(() => {
  'use strict';

  const API_BASE = String(window.VARUNA_CONFIG?.apiBase || '').replace(/\/$/, '');
  const CONFIG = {
    // The endpoint is active only when api-config.js contains the deployed API origin.
    enquiryEndpoint: API_BASE ? `${API_BASE}/api/v1/public/enquiries` : '',
    consentPolicyVersion: '2026-12-v1',
    // Indicative display conversion rates from USD for the Medical Journey Cost Planner
    fxFromUsd: {
      USD: { rate: 1, symbol: '$', locale: 'en-US', label: 'USD ($)' },
      INR: { rate: 85, symbol: '₹', locale: 'en-IN', label: 'INR (₹)' },
      GBP: { rate: 0.79, symbol: '£', locale: 'en-GB', label: 'GBP (£)' },
      EUR: { rate: 0.92, symbol: '€', locale: 'de-DE', label: 'EUR (€)' }
    }
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const docEl = document.documentElement;
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Shared programmatic scroll coordinator — prevents ScrollTrigger snap from fighting clicks
  let activeScrollTween = null;
  let isProgrammaticScroll = false;
  let releaseSnapTimer = 0;

  function smoothScrollToY(targetY, duration = 0.72) {
    const clampedY = Math.max(0, Math.round(targetY));
    window.clearTimeout(releaseSnapTimer);
    if (activeScrollTween) {
      activeScrollTween.kill();
      activeScrollTween = null;
    }

    if (reduceMotionQuery.matches || !window.gsap || !window.ScrollToPlugin) {
      isProgrammaticScroll = true;
      window.scrollTo(0, clampedY);
      releaseSnapTimer = window.setTimeout(() => { isProgrammaticScroll = false; }, 120);
      return;
    }

    isProgrammaticScroll = true;
    activeScrollTween = gsap.to(window, {
      scrollTo: { y: clampedY, autoKill: true },
      duration,
      ease: 'power3.inOut',
      overwrite: 'auto',
      onInterrupt: () => {
        activeScrollTween = null;
        isProgrammaticScroll = false;
      },
      onComplete: () => {
        activeScrollTween = null;
        // Brief settle buffer so ScrollTrigger's end-of-scroll snap never re-triggers
        releaseSnapTimer = window.setTimeout(() => { isProgrammaticScroll = false; }, 160);
      }
    });
  }

  /* ------------------------------------------------------------------
     1. THEME CONTROLLER (Persists across pages, respects OS preference)
     ------------------------------------------------------------------ */
  function initTheme() {
    const toggle = $('#themeToggle');
    const label = $('#themeLabel');
    const themeMeta = $('meta[name="theme-color"]');
    let transitionTimer = 0;

    function getInitialTheme() {
      if (docEl.dataset.theme === 'dark' || docEl.dataset.theme === 'light') {
        return docEl.dataset.theme;
      }
      try {
        const stored = localStorage.getItem('varuna-theme') || localStorage.getItem('vryzonics-theme');
        if (stored === 'dark' || stored === 'light') return stored;
      } catch { /* Storage unavailable */ }
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    function applyTheme(theme, animate) {
      const isDark = theme === 'dark';
      window.clearTimeout(transitionTimer);
      if (animate && !reduceMotionQuery.matches) {
        docEl.classList.add('theme-transition');
        transitionTimer = window.setTimeout(() => docEl.classList.remove('theme-transition'), 420);
      }

      docEl.dataset.theme = isDark ? 'dark' : 'light';
      if (themeMeta) themeMeta.setAttribute('content', isDark ? '#0e0c0c' : '#f8f5ef');
      if (toggle) {
        toggle.setAttribute('aria-pressed', String(isDark));
        const nextLabel = isDark ? 'Switch to light theme' : 'Switch to dark theme';
        toggle.setAttribute('aria-label', nextLabel);
        toggle.title = nextLabel;
      }
      if (label) label.textContent = isDark ? 'DARK' : 'LIGHT';

      try {
        localStorage.setItem('varuna-theme', isDark ? 'dark' : 'light');
      } catch { /* Ignore storage errors in private mode */ }
    }

    applyTheme(getInitialTheme(), false);

    toggle?.addEventListener('click', () => {
      applyTheme(docEl.dataset.theme === 'dark' ? 'light' : 'dark', true);
    });
  }

  /* ------------------------------------------------------------------
     2. DYNAMIC ISLAND NAVIGATION + SERVICES DROPDOWN
     ------------------------------------------------------------------ */
  function initNavigation() {
    const header = $('.site-header');
    const menuToggle = $('#menuToggle');
    const mainNav = $('#mainNav');
    const dropdown = $('#servicesDropdown');
    const dropdownBtn = $('#servicesDropdownBtn');
    const progressFill = $('#scrollProgress');

    function closeDropdown() {
      if (!dropdown || !dropdownBtn) return;
      dropdown.classList.remove('is-open');
      dropdownBtn.setAttribute('aria-expanded', 'false');
    }

    function closeMenu(restoreFocus = false) {
      if (!menuToggle || !mainNav) return;
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'Open navigation');
      mainNav.classList.remove('open');
      document.body.classList.remove('menu-open');
      closeDropdown();
      if (restoreFocus) menuToggle.focus();
    }

    menuToggle?.addEventListener('click', () => {
      const opening = menuToggle.getAttribute('aria-expanded') !== 'true';
      menuToggle.setAttribute('aria-expanded', String(opening));
      menuToggle.setAttribute('aria-label', opening ? 'Close navigation' : 'Open navigation');
      mainNav?.classList.toggle('open', opening);
      document.body.classList.toggle('menu-open', opening);
    });

    dropdownBtn?.addEventListener('click', event => {
      event.stopPropagation();
      const willOpen = !dropdown?.classList.contains('is-open');
      dropdown?.classList.toggle('is-open', willOpen);
      dropdownBtn.setAttribute('aria-expanded', String(willOpen));
    });

    $$('.main-nav a').forEach(link => {
      link.addEventListener('click', () => closeMenu(false));
    });

    document.addEventListener('click', event => {
      if (dropdown?.classList.contains('is-open') && !event.target.closest('#servicesDropdown')) {
        closeDropdown();
      }
      if (mainNav?.classList.contains('open') && !event.target.closest('.site-header')) {
        closeMenu(false);
      }
    });

    window.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (dropdown?.classList.contains('is-open')) {
        closeDropdown();
        dropdownBtn?.focus();
      } else if (mainNav?.classList.contains('open')) {
        closeMenu(true);
      }
    });

    const desktopQuery = window.matchMedia('(min-width: 960px)');
    desktopQuery.addEventListener?.('change', e => {
      if (e.matches) closeMenu(false);
    });

    const currentFile = window.location.pathname.split('/').filter(Boolean).pop() || 'index.html';
    const serviceFiles = ['medical-assist.html', 'hospitals.html', 'doctors.html', 'specialities.html', 'patient-journey.html'];
    const dirFiles = ['hospitals.html', 'doctors.html', 'specialities.html', 'patient-journey.html', 'cms-page.html'];
    if (dirFiles.includes(currentFile)) $('#cmsNavDropdownBtn')?.classList.add('has-active');
    if (serviceFiles.includes(currentFile) && dropdownBtn) {
      dropdownBtn.classList.add('has-active');
    }
    $$('.main-nav a').forEach(link => {
      const target = (link.getAttribute('href') || '').split(/[?#]/)[0].split('/').pop();
      if (target && target === currentFile) {
        link.setAttribute('aria-current', 'page');
      }
    });

    let scrollQueued = false;
    function updateScrollUI() {
      const y = window.scrollY || window.pageYOffset;
      header?.classList.toggle('is-scrolled', y > 24);
      if (progressFill) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.max(0, Math.min(1, y / max)) : 0;
        progressFill.style.transform = `scaleX(${ratio})`;
      }
      scrollQueued = false;
    }

    window.addEventListener('scroll', () => {
      if (!scrollQueued) {
        window.requestAnimationFrame(updateScrollUI);
        scrollQueued = true;
      }
    }, { passive: true });
    window.addEventListener('resize', updateScrollUI, { passive: true });
    updateScrollUI();

    // All in-page anchor links route through GSAP ScrollToPlugin (side-rail links handled by initSideRailNav)
    $$('a[href^="#"]:not(.side-rail-link)').forEach(anchor => {
      anchor.addEventListener('click', event => {
        const id = anchor.getAttribute('href');
        if (!id || id === '#') return;
        const target = $(id);
        if (!target) return;
        event.preventDefault();
        const top = id === '#top' ? 0 : (target.getBoundingClientRect().top + window.scrollY - 96);
        smoothScrollToY(top, 0.78);
      });
    });

    const yearEl = $('#year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  }

  /* ------------------------------------------------------------------
     3. HERO FLOWCHART: SVG BRANCH HIGHLIGHT + MOBILE TAP-TO-EXPAND
     ------------------------------------------------------------------ */
  function initHeroFlowchart() {
    const network = $('.hero-network');
    const cards = $$('.network-card');
    if (!network || !cards.length) return;

    function setActiveBranch(branchId) {
      if (branchId) network.dataset.activeBranch = branchId;
      else delete network.dataset.activeBranch;
    }

    cards.forEach(card => {
      const branch = card.dataset.branch || '';
      const btn = $('.network-detail-toggle', card);

      card.addEventListener('mouseenter', () => setActiveBranch(branch));
      card.addEventListener('mouseleave', () => setActiveBranch(''));
      card.addEventListener('focusin', () => setActiveBranch(branch));
      card.addEventListener('focusout', () => setActiveBranch(''));

      if (!btn) return;
      btn.addEventListener('click', () => {
        const isOpen = card.classList.contains('is-expanded');
        cards.forEach(other => {
          other.classList.remove('is-expanded');
          const otherBtn = $('.network-detail-toggle', other);
          if (otherBtn) {
            otherBtn.setAttribute('aria-expanded', 'false');
            otherBtn.textContent = 'Details +';
          }
        });
        if (!isOpen) {
          card.classList.add('is-expanded');
          btn.setAttribute('aria-expanded', 'true');
          btn.textContent = 'Hide −';
          setActiveBranch(branch);
        } else {
          setActiveBranch('');
        }
      });
    });
  }

  /* ------------------------------------------------------------------
     4. SCROLL REVEALS (Ordinary content only; pinned deck slides excluded)
     ------------------------------------------------------------------ */
  function initReveals() {
    docEl.classList.add('js-enabled');
    const items = $$('.reveal-up:not([data-deck-card])');
    if (!items.length) return;

    if (reduceMotionQuery.matches || !('IntersectionObserver' in window)) {
      items.forEach(el => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -28px 0px' });

    items.forEach(el => observer.observe(el));
  }

  /* ------------------------------------------------------------------
     5. PINNED SCROLL-DRIVEN SERVICE DECKS (GSAP 3.15.1 + ScrollTrigger + ScrollToPlugin)
        - Zero rubber-banding: custom snapTo respects isProgrammaticScroll
        - Zero innerHTML: pure createElement / textContent
        - Supports mouse wheel, pip click, arrows, and Left/Right keyboard navigation
     ------------------------------------------------------------------ */
  function buildDeckControls(deck, cards) {
    const toolbar = document.createElement('div');
    toolbar.className = 'deck-controls';
    toolbar.setAttribute('role', 'group');
    toolbar.setAttribute('aria-label', 'Service showcase controls');

    const names = cards.map(card => {
      const heading = card.querySelector('h3');
      return (heading?.textContent || card.getAttribute('aria-label') || 'Service').trim().replace(/\s+/g, ' ');
    });

    const currentWrap = document.createElement('div');
    currentWrap.className = 'deck-current';
    currentWrap.setAttribute('aria-live', 'polite');
    currentWrap.setAttribute('aria-atomic', 'true');

    const currentNum = document.createElement('span');
    currentNum.className = 'deck-current-num';
    currentNum.textContent = '01';

    const currentTotal = document.createElement('span');
    currentTotal.className = 'deck-current-total';
    currentTotal.textContent = `/ ${String(cards.length).padStart(2, '0')}`;

    const currentTitle = document.createElement('span');
    currentTitle.className = 'deck-current-title';
    currentTitle.textContent = names[0];

    currentWrap.append(currentNum, currentTotal, currentTitle);

    const meter = document.createElement('div');
    meter.className = 'deck-meter';
    meter.setAttribute('aria-hidden', 'true');
    const meterFill = document.createElement('span');
    meterFill.className = 'deck-meter-fill';
    meter.append(meterFill);

    const pager = document.createElement('div');
    pager.className = 'deck-pager';
    pager.setAttribute('aria-label', 'Select slide');

    const pipButtons = names.map((name, idx) => {
      const pip = document.createElement('button');
      pip.type = 'button';
      pip.className = 'deck-pip';
      pip.textContent = String(idx + 1).padStart(2, '0');
      pip.setAttribute('aria-label', `Show slide ${idx + 1}: ${name}`);
      pager.append(pip);
      return pip;
    });

    const arrows = document.createElement('div');
    arrows.className = 'deck-arrows';

    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'deck-arrow';
    prev.setAttribute('aria-label', 'Previous slide');
    prev.textContent = '←';

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'deck-arrow';
    next.setAttribute('aria-label', 'Next slide');
    next.textContent = '→';

    arrows.append(prev, next);
    toolbar.append(currentWrap, meter, pager, arrows);
    deck.insertBefore(toolbar, deck.firstChild);

    return { toolbar, currentNum, currentTitle, meterFill, pipButtons, prev, next, names };
  }

  function initScrollDecks() {
    if (!window.gsap || !window.ScrollTrigger || typeof window.gsap.matchMedia !== 'function') return;
    if (window.ScrollToPlugin) {
      gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
    } else {
      gsap.registerPlugin(ScrollTrigger);
    }

    // Subtle hero entrance (hero items do not use .reveal-up so zero animation conflict)
    if (!reduceMotionQuery.matches) {
      const heroTargets = $$('[data-hero-animate]');
      if (heroTargets.length) {
        gsap.from(heroTargets, {
          y: 12,
          opacity: 0,
          duration: 0.42,
          stagger: 0.04,
          ease: 'power2.out',
          clearProps: 'opacity,transform'
        });
      }
    }

    const mm = gsap.matchMedia();
    mm.add('(min-width: 960px) and (min-height: 660px) and (prefers-reduced-motion: no-preference)', () => {
      const decks = $$('[data-scroll-deck]');
      if (!decks.length) return;

      document.body.classList.add('has-scroll-decks');
      const instances = [];

      decks.forEach((deck, deckIndex) => {
        const cards = $$('[data-deck-card]', deck);
        if (cards.length < 2) return;

        const controls = buildDeckControls(deck, cards);
        const labels = cards.map((_, i) => `slide-${i}`);
        let activeIndex = -1;

        gsap.set(cards, { autoAlpha: 0, x: 0, y: 0, scale: 0.985, pointerEvents: 'none' });
        gsap.set(cards[0], { autoAlpha: 1, x: 0, y: 0, scale: 1, pointerEvents: 'auto' });

        const tl = gsap.timeline();
        tl.addLabel(labels[0], 0);

        const dwell = 0.18;
        const exitDur = 0.26;
        const enterDur = 0.34;

        for (let i = 1; i < cards.length; i += 1) {
          const prevImg = cards[i - 1].querySelector('.showcase-visual img');
          if (prevImg) {
            tl.to(prevImg, { scale: 1.04, duration: dwell, ease: 'none' });
          } else {
            tl.to({}, { duration: dwell });
          }

          // Sequential handoff prevents simultaneous headline ghosting mid-scroll
          tl.to(cards[i - 1], {
            autoAlpha: 0,
            x: -20,
            scale: 0.985,
            pointerEvents: 'none',
            duration: exitDur,
            ease: 'power2.in'
          });

          tl.fromTo(
            cards[i],
            { autoAlpha: 0, x: 24, scale: 1.008, pointerEvents: 'none' },
            { autoAlpha: 1, x: 0, scale: 1, pointerEvents: 'auto', duration: enterDur, ease: 'power3.out' },
            '>-0.03'
          );

          tl.addLabel(labels[i], '>');
        }

        // Precompute exact normalized snap progress points [0 .. 1] for each slide label
        const totalDuration = tl.duration() || 1;
        const snapPoints = labels.map(label => tl.labels[label] / totalDuration);

        function nearestIndex() {
          const t = tl.time();
          let best = 0;
          let minDist = Infinity;
          labels.forEach((label, idx) => {
            const d = Math.abs(t - tl.labels[label]);
            if (d < minDist) {
              minDist = d;
              best = idx;
            }
          });
          return best;
        }

        function syncUI() {
          const idx = nearestIndex();
          const progress = tl.duration() ? tl.time() / tl.duration() : 0;
          controls.meterFill.style.transform = `scaleX(${Math.max(0, Math.min(1, progress))})`;

          if (idx === activeIndex) return;
          activeIndex = idx;
          controls.currentNum.textContent = String(idx + 1).padStart(2, '0');
          controls.currentTitle.textContent = controls.names[idx];
          controls.pipButtons.forEach((pip, pIdx) => {
            if (pIdx === idx) pip.setAttribute('aria-current', 'step');
            else pip.removeAttribute('aria-current');
          });
          controls.prev.disabled = idx === 0;
          controls.next.disabled = idx === cards.length - 1;
          cards.forEach((card, cIdx) => {
            const hidden = cIdx !== idx;
            card.setAttribute('aria-hidden', String(hidden));
            card.inert = hidden;
          });
        }

        tl.eventCallback('onUpdate', syncUI);
        syncUI();

        const trigger = ScrollTrigger.create({
          id: `vryzonics-deck-${deckIndex}`,
          trigger: deck,
          animation: tl,
          pin: deck,
          pinSpacing: true,
          start: 'top top+=98',
          end: () => `+=${Math.max(500, Math.min(680, Math.round(window.innerHeight * 0.7))) * (cards.length - 1)}`,
          scrub: 0.35,
          snap: {
            snapTo: value => {
              // Never fight programmatic GSAP ScrollTo jumps
              if (isProgrammaticScroll) return value;
              return gsap.utils.snap(snapPoints, value);
            },
            duration: { min: 0.18, max: 0.38 },
            delay: 0.08,
            ease: 'power2.out',
            inertia: false
          },
          anticipatePin: 1,
          fastScrollEnd: true,
          invalidateOnRefresh: true
        });

        function jumpTo(index) {
          const clamped = Math.max(0, Math.min(cards.length - 1, index));
          const targetY = trigger.labelToScroll(labels[clamped]);
          smoothScrollToY(targetY, 0.62);
        }

        controls.pipButtons.forEach((pip, idx) => pip.addEventListener('click', () => jumpTo(idx)));
        controls.prev.addEventListener('click', () => jumpTo(activeIndex - 1));
        controls.next.addEventListener('click', () => jumpTo(activeIndex + 1));

        // Keyboard Left/Right support inside deck toolbar
        const onDeckKeydown = event => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            jumpTo(activeIndex + 1);
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault();
            jumpTo(activeIndex - 1);
          }
        };
        controls.toolbar.addEventListener('keydown', onDeckKeydown);

        instances.push({ cards, controls, onDeckKeydown });
      });

      const refresh = () => window.requestAnimationFrame(() => ScrollTrigger.refresh());
      if (document.fonts?.ready) document.fonts.ready.then(refresh).catch(refresh);
      window.addEventListener('load', refresh, { once: true });

      return () => {
        document.body.classList.remove('has-scroll-decks');
        instances.forEach(({ cards, controls, onDeckKeydown }) => {
          controls.toolbar.removeEventListener('keydown', onDeckKeydown);
          controls.toolbar.remove();
          cards.forEach(card => {
            card.removeAttribute('aria-hidden');
            card.inert = false;
          });
        });
      };
    });
  }

  /* ------------------------------------------------------------------
     6. INTERACTIVE MEDICAL JOURNEY COST PLANNER (USD / INR / GBP / EUR)
        Compliance-safe: never invents hospital treatment pricing.
     ------------------------------------------------------------------ */
  function initMedicalCostPlanner() {
    const planner = $('#medicalCostPlanner');
    if (!planner) return;

    let currency = 'USD';

    const hospitalInput = $('#plannerHospital');
    const nightsRange = $('#plannerNights');
    const nightsOut = $('#plannerNightsOut');
    const attendantsSelect = $('#plannerAttendants');
    const stayTierSelect = $('#plannerStayTier');
    const flightsInput = $('#plannerFlights');
    const transfersToggle = $('#plannerTransfers');

    const outHospital = $('#summaryHospital');
    const outStay = $('#summaryStay');
    const outTransfers = $('#summaryTransfers');
    const outFlights = $('#summaryFlights');
    const outTotal = $('#summaryTotal');
    const sendBtn = $('#sendPlanToEnquiry');
    const currencyBtns = $$('.currency-btn', planner);

    const segHospital = $('.seg-hospital', planner);
    const segStay = $('.seg-stay', planner);
    const segTransfers = $('.seg-transfers', planner);
    const segFlights = $('.seg-flights', planner);

    const STAY_RANGES_USD = {
      comfort: [45, 75],
      apartment: [75, 125],
      premium: [140, 240]
    };

    function fx() {
      return CONFIG.fxFromUsd[currency] || CONFIG.fxFromUsd.USD;
    }

    function formatMoney(amountUsd) {
      const { rate, symbol, locale } = fx();
      const val = Math.round(amountUsd * rate);
      return `${symbol}${val.toLocaleString(locale)}`;
    }

    function formatRange(lowUsd, highUsd) {
      return `${formatMoney(lowUsd)} – ${formatMoney(highUsd)}`;
    }

    function clampNum(val, min, max) {
      const n = Number(val);
      if (!Number.isFinite(n) || n < min) return min;
      return Math.min(n, max);
    }

    function calculate() {
      const { rate } = fx();
      const rawHospital = clampNum(hospitalInput?.value || 0, 0, 50000000);
      const rawFlights = clampNum(flightsInput?.value || 0, 0, 10000000);
      const hospitalUsd = rawHospital / rate;
      const flightsUsd = rawFlights / rate;

      const nights = clampNum(nightsRange?.value || 10, 3, 45);
      const attendants = clampNum(attendantsSelect?.value || 1, 0, 3);
      const tier = stayTierSelect?.value || 'comfort';
      const includeTransfers = Boolean(transfersToggle?.checked);

      if (nightsOut) nightsOut.textContent = `${nights} nights`;

      const [baseLow, baseHigh] = STAY_RANGES_USD[tier] || STAY_RANGES_USD.comfort;
      const roomMultiplier = attendants >= 2 ? 1.55 : 1;
      const stayLow = nights * baseLow * roomMultiplier;
      const stayHigh = nights * baseHigh * roomMultiplier;

      const transferLow = includeTransfers ? 120 + (nights * 12) : 0;
      const transferHigh = includeTransfers ? 220 + (nights * 22) : 0;

      const totalLow = hospitalUsd + flightsUsd + stayLow + transferLow;
      const totalHigh = hospitalUsd + flightsUsd + stayHigh + transferHigh;

      if (outHospital) {
        outHospital.textContent = hospitalUsd > 0 ? formatMoney(hospitalUsd) : 'Quoted directly by hospital';
      }
      if (outStay) outStay.textContent = formatRange(stayLow, stayHigh);
      if (outTransfers) {
        outTransfers.textContent = includeTransfers ? formatRange(transferLow, transferHigh) : 'Not included';
      }
      if (outFlights) {
        outFlights.textContent = flightsUsd > 0 ? formatMoney(flightsUsd) : 'Enter estimate (optional)';
      }
      if (outTotal) outTotal.textContent = formatRange(totalLow, totalHigh);

      // Update visual proportion bar based on midpoint values
      const midStay = (stayLow + stayHigh) / 2;
      const midTrans = (transferLow + transferHigh) / 2;
      if (segHospital) segHospital.style.flexGrow = String(Math.round(hospitalUsd));
      if (segStay) segStay.style.flexGrow = String(Math.max(1, Math.round(midStay)));
      if (segTransfers) segTransfers.style.flexGrow = String(Math.round(midTrans));
      if (segFlights) segFlights.style.flexGrow = String(Math.round(flightsUsd));

      return {
        currency,
        nights,
        attendants,
        tierLabel: stayTierSelect?.options[stayTierSelect.selectedIndex]?.textContent || tier,
        hospitalText: outHospital?.textContent || '',
        stayText: outStay?.textContent || '',
        transfersText: outTransfers?.textContent || '',
        flightsText: outFlights?.textContent || '',
        totalText: outTotal?.textContent || ''
      };
    }

    currencyBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const nextCurrency = btn.dataset.currency;
        if (!nextCurrency || nextCurrency === currency || !CONFIG.fxFromUsd[nextCurrency]) return;
        const prevRate = fx().rate;
        currency = nextCurrency;
        const nextRate = fx().rate;

        currencyBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.currency === currency)));

        [hospitalInput, flightsInput].forEach(input => {
          if (!input || !input.value) return;
          const v = Number(input.value);
          if (!Number.isFinite(v) || v <= 0) return;
          const usdVal = v / prevRate;
          input.value = String(Math.round(usdVal * nextRate));
        });

        $$('[data-currency-unit]', planner).forEach(el => { el.textContent = fx().label; });
        calculate();
      });
    });

    [hospitalInput, nightsRange, attendantsSelect, stayTierSelect, flightsInput, transfersToggle].forEach(el => {
      el?.addEventListener('input', calculate);
      el?.addEventListener('change', calculate);
    });

    sendBtn?.addEventListener('click', () => {
      const snap = calculate();
      const form = $('[data-enquiry-form]');
      const msgField = form?.querySelector('textarea[name="message"]');
      if (msgField) {
        const summaryLines = [
          `Medical Journey Plan (${snap.currency}):`,
          `- Stay duration: ${snap.nights} nights (${snap.tierLabel})`,
          `- Accompanying attendants: ${snap.attendants}`,
          `- Hospital estimate entered: ${snap.hospitalText}`,
          `- Indicative stay range: ${snap.stayText}`,
          `- Airport & hospital transfers: ${snap.transfersText}`,
          `- Flights estimate: ${snap.flightsText}`,
          `- Indicative combined range (excl. Varuna fee): ${snap.totalText}`,
          '',
          'Additional travel notes (please do not include clinical reports): '
        ].join('\n');
        msgField.value = summaryLines;
      }
      if (form) {
        const top = form.getBoundingClientRect().top + window.scrollY - 104;
        smoothScrollToY(top, 0.78);
        window.setTimeout(() => {
          form.querySelector('input[name="name"]')?.focus({ preventScroll: true });
        }, 500);
      }
    });

    calculate();
  }


  /* ------------------------------------------------------------------
     6B. INTERNATIONAL 28-COUNTRY x 22-PROCEDURE SEARCHABLE COMPARISON
         - Searchable country combobox + quick country chips
         - Searchable medical issue/procedure filter + specialty tabs
         - Built purely with createElement / textContent (zero innerHTML)
     ------------------------------------------------------------------ */
  function initCostComparison() {
    const root = $('#medicalCostComparison');
    if (!root) return;

    const combobox = $('#countryCombobox');
    const countryInput = $('#countrySearchInput');
    const countryClear = $('#countryClearBtn');
    const countryDropdown = $('#countryDropdownList');
    const countryQuickChips = $('#countryQuickChips');

    const issueInput = $('#issueSearchInput');
    const issueClear = $('#issueClearBtn');
    const issueCountLabel = $('#issueCountLabel');
    const specialtyPillsEl = $('#specialtyPills');

    const tierBtns = $$('.tier-pill', root);
    const currencyBtns = $$('[data-compare-currency]', root);
    const tbody = $('#compareTableBody');
    const tierBarsEl = $('#tierCompareBars');

    const kpiHomeLabel = $('#kpiHomeLabel');
    const kpiHomeValue = $('#kpiHomeValue');
    const kpiProcNote = $('#kpiProcNote');
    const kpiExclLabel = $('#kpiExclLabel');
    const kpiExclValue = $('#kpiExclValue');
    const kpiExclDiff = $('#kpiExclDiff');
    const kpiInclValue = $('#kpiInclValue');
    const kpiInclDiff = $('#kpiInclDiff');
    const colCountryHeader = $('#colCountryHeader');
    const colIndiaExclHeader = $('#colIndiaExclHeader');
    const tierStripHeading = $('#tierStripHeading');

    // 28 International Markets (High-Savings Private-Pay + Official Top Medical Arrival Countries)
    // costIndex = typical private self-pay multiplier relative to USA private self-pay baseline
    const COUNTRIES = [
      { id: 'USA', short: 'USA', name: 'United States', region: 'North America', costIndex: 1.00, flightPairUsd: 2600, visaPairUsd: 200, aliases: 'us america united states' },
      { id: 'CHE', short: 'Switzerland', name: 'Switzerland', region: 'Europe', costIndex: 0.78, flightPairUsd: 1750, visaPairUsd: 200, aliases: 'swiss zurich geneva' },
      { id: 'CAN', short: 'Canada', name: 'Canada', region: 'North America', costIndex: 0.45, flightPairUsd: 2500, visaPairUsd: 200, aliases: 'toronto vancouver' },
      { id: 'AUS', short: 'Australia', name: 'Australia', region: 'Oceania', costIndex: 0.42, flightPairUsd: 2100, visaPairUsd: 200, aliases: 'sydney melbourne aussie' },
      { id: 'UK',  short: 'UK', name: 'United Kingdom', region: 'Europe', costIndex: 0.36, flightPairUsd: 1700, visaPairUsd: 200, aliases: 'britain england london nhs' },
      { id: 'NZL', short: 'New Zealand', name: 'New Zealand', region: 'Oceania', costIndex: 0.36, flightPairUsd: 2350, visaPairUsd: 200, aliases: 'auckland nz kiwi' },
      { id: 'IRL', short: 'Ireland', name: 'Ireland', region: 'Europe', costIndex: 0.34, flightPairUsd: 1750, visaPairUsd: 200, aliases: 'dublin' },
      { id: 'SGP', short: 'Singapore', name: 'Singapore', region: 'Asia-Pacific', costIndex: 0.34, flightPairUsd: 860, visaPairUsd: 200, aliases: 'sg' },
      { id: 'UAE', short: 'UAE', name: 'United Arab Emirates', region: 'Middle East / GCC', costIndex: 0.33, flightPairUsd: 740, visaPairUsd: 200, aliases: 'dubai abu dhabi emirates' },
      { id: 'QAT', short: 'Qatar', name: 'Qatar', region: 'Middle East / GCC', costIndex: 0.32, flightPairUsd: 780, visaPairUsd: 200, aliases: 'doha' },
      { id: 'KWT', short: 'Kuwait', name: 'Kuwait', region: 'Middle East / GCC', costIndex: 0.30, flightPairUsd: 820, visaPairUsd: 200, aliases: 'gcc' },
      { id: 'NLD', short: 'Netherlands', name: 'Netherlands', region: 'Europe', costIndex: 0.30, flightPairUsd: 1650, visaPairUsd: 200, aliases: 'holland amsterdam dutch' },
      { id: 'DEU', short: 'Germany', name: 'Germany', region: 'Europe', costIndex: 0.29, flightPairUsd: 1650, visaPairUsd: 200, aliases: 'deutschland berlin munich' },
      { id: 'FRA', short: 'France', name: 'France', region: 'Europe', costIndex: 0.28, flightPairUsd: 1680, visaPairUsd: 200, aliases: 'paris' },
      { id: 'SAU', short: 'Saudi Arabia', name: 'Saudi Arabia', region: 'Middle East / GCC', costIndex: 0.27, flightPairUsd: 920, visaPairUsd: 200, aliases: 'riyadh jeddah ksa' },
      { id: 'BHR', short: 'Bahrain', name: 'Bahrain', region: 'Middle East / GCC', costIndex: 0.26, flightPairUsd: 760, visaPairUsd: 200, aliases: 'manama gcc' },
      { id: 'OMN', short: 'Oman', name: 'Oman', region: 'Middle East / GCC', costIndex: 0.25, flightPairUsd: 700, visaPairUsd: 200, aliases: 'muscat gcc' },
      { id: 'ZAF', short: 'South Africa', name: 'South Africa', region: 'Africa', costIndex: 0.22, flightPairUsd: 1550, visaPairUsd: 200, aliases: 'johannesburg cape town' },
      { id: 'NGA', short: 'Nigeria', name: 'Nigeria', region: 'Africa', costIndex: 0.20, flightPairUsd: 1500, visaPairUsd: 200, aliases: 'lagos abuja west africa' },
      { id: 'KEN', short: 'Kenya', name: 'Kenya', region: 'Africa', costIndex: 0.19, flightPairUsd: 1250, visaPairUsd: 200, aliases: 'nairobi east africa' },
      { id: 'MYS', short: 'Malaysia', name: 'Malaysia', region: 'Asia-Pacific', costIndex: 0.19, flightPairUsd: 760, visaPairUsd: 200, aliases: 'kuala lumpur' },
      { id: 'IRQ', short: 'Iraq', name: 'Iraq', region: 'Middle East', costIndex: 0.18, flightPairUsd: 980, visaPairUsd: 200, aliases: 'baghdad erbil basra' },
      { id: 'TZA', short: 'Tanzania', name: 'Tanzania', region: 'Africa', costIndex: 0.18, flightPairUsd: 1300, visaPairUsd: 200, aliases: 'dar es salaam east africa' },
      { id: 'ETH', short: 'Ethiopia', name: 'Ethiopia', region: 'Africa', costIndex: 0.17, flightPairUsd: 1180, visaPairUsd: 200, aliases: 'addis ababa' },
      { id: 'RUS', short: 'Russia', name: 'Russia', region: 'Eurasia', costIndex: 0.18, flightPairUsd: 1250, visaPairUsd: 200, aliases: 'moscow' },
      { id: 'MDV', short: 'Maldives', name: 'Maldives', region: 'South Asia', costIndex: 0.16, flightPairUsd: 620, visaPairUsd: 200, aliases: 'male' },
      { id: 'UZB', short: 'Uzbekistan', name: 'Uzbekistan', region: 'Central Asia', costIndex: 0.15, flightPairUsd: 860, visaPairUsd: 200, aliases: 'tashkent' },
      { id: 'BGD', short: 'Bangladesh', name: 'Bangladesh', region: 'South Asia', costIndex: 0.12, flightPairUsd: 420, visaPairUsd: 160, aliases: 'dhaka chittagong' }
    ];

    const QUICK_COUNTRY_IDS = ['USA', 'UK', 'UAE', 'CAN', 'AUS', 'QAT', 'NGA', 'OMN', 'SGP', 'BGD'];

    const TIERS = {
      normal:    { label: 'Normal',    desc: 'Tier-2 NABH · Standard',   mult: 0.78 },
      good:      { label: 'Good',      desc: 'Multi-Specialty · Private', mult: 1.00 },
      best:      { label: 'Best',      desc: 'NABH Metro · Senior Team',  mult: 1.24 },
      excellent: { label: 'Excellent', desc: 'JCI Flagship · Suite',      mult: 1.50 }
    };

    // 22 Top Procedures / Medical Issues (2025–2026 published USD private benchmarks)
    // usaRange = typical US self-pay range; indiaBase = Indian "Good" multi-specialty range
    // floorMult = ensures smaller procedures don't scale unrealistically low in regional countries
    const PROCEDURES = [
      // Cardiac
      { id: 'cabg', name: 'Heart Bypass Surgery (CABG)', specialty: 'Cardiac', stayNights: 21, indiaBase: [5000, 8000], usaRange: [120000, 150000], keywords: 'heart bypass cabg coronary artery chest blockage open heart' },
      { id: 'valve', name: 'Heart Valve Replacement', specialty: 'Cardiac', stayNights: 21, indiaBase: [6500, 10000], usaRange: [140000, 180000], keywords: 'heart valve mitral aortic replacement cardiac' },
      { id: 'angio', name: 'Coronary Angioplasty & Stent', specialty: 'Cardiac', stayNights: 7, indiaBase: [3800, 5800], usaRange: [32000, 55000], keywords: 'angioplasty stent heart blockage artery chest pain' },

      // Orthopaedic
      { id: 'knee', name: 'Total Knee Replacement (One Knee)', specialty: 'Orthopaedic', stayNights: 14, indiaBase: [4500, 7000], usaRange: [35000, 55000], keywords: 'knee joint arthritis replacement walking ortho' },
      { id: 'hip', name: 'Total Hip Replacement (Per Hip)', specialty: 'Orthopaedic', stayNights: 18, indiaBase: [5800, 9000], usaRange: [40000, 75000], keywords: 'hip joint arthritis fracture replacement ortho' },
      { id: 'shoulder', name: 'Shoulder Replacement / Rotator Cuff', specialty: 'Orthopaedic', stayNights: 12, indiaBase: [4800, 7800], usaRange: [30000, 52000], keywords: 'shoulder rotator cuff arthroscopy ortho arm pain' },

      // Cancer / Oncology
      { id: 'breast', name: 'Breast Cancer Surgery (Mastectomy + Recon)', specialty: 'Cancer', stayNights: 16, indiaBase: [5500, 11000], usaRange: [50000, 110000], keywords: 'breast cancer mastectomy lump tumor oncology' },
      { id: 'prostate', name: 'Robotic Prostatectomy (Prostate Cancer)', specialty: 'Cancer', stayNights: 14, indiaBase: [6000, 9500], usaRange: [35000, 70000], keywords: 'prostate cancer robotic surgery urology oncology' },
      { id: 'imrt', name: 'Radiation Therapy (IMRT Full Course)', specialty: 'Cancer', stayNights: 35, indiaBase: [3800, 7500], usaRange: [30000, 60000], keywords: 'radiation radiotherapy imrt cancer oncology tumor' },
      { id: 'bmt', name: 'Bone Marrow / Stem-Cell Transplant', specialty: 'Cancer', stayNights: 42, indiaBase: [18000, 32000], usaRange: [150000, 300000], keywords: 'bone marrow leukemia lymphoma stem cell bmt blood cancer' },

      // Transplant
      { id: 'liver', name: 'Liver Transplant (Living Donor)', specialty: 'Transplant', stayNights: 42, indiaBase: [28000, 40000], usaRange: [220000, 350000], keywords: 'liver cirrhosis hepatitis transplant organ' },
      { id: 'kidney', name: 'Kidney Transplant (Living Donor)', specialty: 'Transplant', stayNights: 35, indiaBase: [12000, 18000], usaRange: [150000, 280000], keywords: 'kidney renal dialysis failure transplant organ' },

      // Spine & Neuro
      { id: 'spine', name: 'Spinal Fusion / Complex Spine OT', specialty: 'Spine & Neuro', stayNights: 18, indiaBase: [6000, 9500], usaRange: [80000, 135000], keywords: 'spine back pain fusion scoliosis lumbar cervical' },
      { id: 'disc', name: 'Microdiscectomy (Slip Disc Surgery)', specialty: 'Spine & Neuro', stayNights: 10, indiaBase: [4000, 6500], usaRange: [28000, 48000], keywords: 'slip disc herniated sciatica back pain nerve spine' },
      { id: 'brain', name: 'Brain Tumor Surgery (Craniotomy)', specialty: 'Spine & Neuro', stayNights: 21, indiaBase: [7000, 12000], usaRange: [75000, 140000], keywords: 'brain tumor neurosurgery craniotomy head' },

      // Dental & Eye
      { id: 'dental', name: 'All-on-4 Dental Implants (Per Arch)', specialty: 'Dental & Eye', stayNights: 10, indiaBase: [3500, 5800], usaRange: [20000, 35000], keywords: 'dental teeth implants smile dentures jaw' },
      { id: 'cataract', name: 'Cataract Surgery (Premium IOL, Both Eyes)', specialty: 'Dental & Eye', stayNights: 7, indiaBase: [1800, 3200], usaRange: [8000, 14000], keywords: 'eye cataract blurry vision lens ophthalmology' },
      { id: 'lasik', name: 'LASIK / SMILE Vision Correction (Both Eyes)', specialty: 'Dental & Eye', stayNights: 5, indiaBase: [1200, 2200], usaRange: [4500, 7500], keywords: 'eye lasik smile glasses specs laser vision' },

      // GI, Bariatric, Fertility & Urology
      { id: 'bariatric', name: 'Bariatric Surgery (Gastric Sleeve)', specialty: 'GI & Fertility', stayNights: 12, indiaBase: [4000, 6500], usaRange: [18000, 26000], keywords: 'weight loss obesity bariatric gastric sleeve stomach' },
      { id: 'gallbladder', name: 'Laparoscopic Gallbladder / Hernia Repair', specialty: 'GI & Fertility', stayNights: 7, indiaBase: [2200, 3800], usaRange: [14000, 24000], keywords: 'gallbladder stone hernia laparoscopic abdomen gi' },
      { id: 'ivf', name: 'IVF / ICSI Fertility Cycle', specialty: 'GI & Fertility', stayNights: 18, indiaBase: [2500, 4000], usaRange: [15000, 25000], keywords: 'ivf icsi fertility infertility pregnancy baby' },
      { id: 'urology', name: 'Laser Kidney Stone (RIRS) / Prostate TURP', specialty: 'GI & Fertility', stayNights: 7, indiaBase: [2400, 4200], usaRange: [15000, 28000], keywords: 'kidney stone rirs urology prostate turp urine' }
    ];

    const SPECIALTIES = ['All', 'Cardiac', 'Orthopaedic', 'Cancer', 'Transplant', 'Spine & Neuro', 'Dental & Eye', 'GI & Fertility'];

    let selectedCountryId = 'USA';
    let selectedTier = 'good';
    let selectedProcId = 'cabg';
    let selectedSpecialty = 'All';
    let issueQuery = '';
    let compareCurrency = 'USD';
    let showAllProcs = false;

    function getCountry(id = selectedCountryId) {
      return COUNTRIES.find(c => c.id === id) || COUNTRIES[0];
    }

    function fx() {
      return CONFIG.fxFromUsd[compareCurrency] || CONFIG.fxFromUsd.USD;
    }

    function fmt(usd) {
      const { rate, symbol, locale } = fx();
      const raw = usd * rate;
      const step = raw >= 10000 ? 100 : (raw >= 1000 ? 50 : 10);
      const rounded = Math.round(raw / step) * step;
      return `${symbol}${rounded.toLocaleString(locale)}`;
    }

    function fmtRange(lowUsd, highUsd) {
      return `${fmt(lowUsd)} – ${fmt(highUsd)}`;
    }

    function computeRow(proc, country, tierKey) {
      const tier = TIERS[tierKey] || TIERS.good;
      const indLow = proc.indiaBase[0] * tier.mult;
      const indHigh = proc.indiaBase[1] * tier.mult;

      // Compute calibrated home country private range from USA self-pay baseline
      // with a realistic floor so local private care in regional countries stays grounded
      const floorLow = proc.indiaBase[0] * 1.05;
      const floorHigh = proc.indiaBase[1] * 1.12;
      const homeLow = Math.max(floorLow, proc.usaRange[0] * country.costIndex);
      const homeHigh = Math.max(floorHigh, proc.usaRange[1] * country.costIndex);

      const stayLow = proc.stayNights * 45;
      const stayHigh = proc.stayNights * 75;
      const transferLow = 120 + (proc.stayNights * 12);
      const transferHigh = 220 + (proc.stayNights * 22);
      const travelBase = country.flightPairUsd + country.visaPairUsd;

      const allInLow = indLow + travelBase + stayLow + transferLow;
      const allInHigh = indHigh + travelBase + stayHigh + transferHigh;

      const homeMid = (homeLow + homeHigh) / 2;
      const exclMid = (indLow + indHigh) / 2;
      const inclMid = (allInLow + allInHigh) / 2;

      const exclPct = Math.round(((homeMid - exclMid) / homeMid) * 100);
      const inclPct = Math.round(((homeMid - inclMid) / homeMid) * 100);

      return {
        homeLow,
        homeHigh,
        indLow,
        indHigh,
        allInLow,
        allInHigh,
        exclMid,
        exclPct,
        inclPct,
        travelBase
      };
    }

    function formatPctText(pct) {
      if (pct >= 12) return `~${pct}% lower`;
      if (pct > 0) return `~${pct}% lower`;
      if (pct >= -5) return 'Comparable';
      return 'Specialty-led';
    }

    function loadIntoPlanner(proc, calc) {
      const form = $('#medicalEnquiryForm') || $('[data-enquiry-form]');
      if (!form) return;
      const country = getCountry();
      const tier = TIERS[selectedTier] || TIERS.good;
      const msgField = form.querySelector('textarea[name="message"]');
      if (msgField) {
        msgField.value = [
          `Treatment Estimate Request (${compareCurrency}):`,
          `- Procedure / Specialty: ${proc.name} (${proc.specialty})`,
          `- Travelling from: ${country.name}`,
          `- Preferred Indian Hospital Tier: ${tier.label} (${tier.desc})`,
          `- Indicative India treatment benchmark: ${fmtRange(calc.indLow, calc.indHigh)}`,
          `- Indicative all-in range (incl. flights & ~${proc.stayNights} nights stay): ${fmtRange(calc.allInLow, calc.allInHigh)}`,
          '',
          'Preferred Indian city, tentative month & attendants (please do not paste clinical reports here): '
        ].join('\n');
      }
      const locField = form.querySelector('input[name="location"]');
      if (locField && !locField.value) locField.value = country.name;
      const top = form.getBoundingClientRect().top + window.scrollY - 104;
      smoothScrollToY(top, 0.72);
      window.setTimeout(() => {
        form.querySelector('input[name="name"]')?.focus({ preventScroll: true });
      }, 450);
    }

    /* ----- Searchable Country Combobox ----- */
    function setCountryDropdownOpen(open) {
      combobox?.classList.toggle('is-open', open);
      countryInput?.setAttribute('aria-expanded', String(open));
    }

    function renderCountryDropdown(filterText = '') {
      if (!countryDropdown) return;
      const q = filterText.trim().toLowerCase();
      const matches = COUNTRIES.filter(c =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.short.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.aliases.includes(q)
      );

      countryDropdown.textContent = '';
      if (!matches.length) {
        const empty = document.createElement('div');
        empty.className = 'country-option';
        empty.textContent = 'No matching country found — try typing region (e.g. Europe, GCC, Africa)';
        countryDropdown.append(empty);
        return;
      }

      matches.forEach(c => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'country-option';
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', String(c.id === selectedCountryId));

        const nameSpan = document.createElement('span');
        nameSpan.textContent = c.name;
        const regSpan = document.createElement('span');
        regSpan.className = 'country-option-region';
        regSpan.textContent = c.region;

        btn.append(nameSpan, regSpan);
        btn.addEventListener('click', () => {
          selectCountry(c.id);
          setCountryDropdownOpen(false);
        });
        countryDropdown.append(btn);
      });
    }

    function renderQuickCountryChips() {
      if (!countryQuickChips) return;
      countryQuickChips.textContent = '';
      QUICK_COUNTRY_IDS.forEach(cid => {
        const c = getCountry(cid);
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'quick-chip';
        chip.textContent = c.short;
        chip.setAttribute('aria-pressed', String(c.id === selectedCountryId));
        chip.addEventListener('click', () => {
          selectCountry(c.id);
          setCountryDropdownOpen(false);
        });
        countryQuickChips.append(chip);
      });
    }

    function selectCountry(cid) {
      selectedCountryId = cid;
      const c = getCountry(cid);
      if (countryInput) countryInput.value = c.name;
      countryClear?.classList.remove('is-visible');
      renderQuickCountryChips();
      render();
    }

    countryInput?.addEventListener('focus', () => {
      countryInput.select();
      renderCountryDropdown('');
      setCountryDropdownOpen(true);
    });

    countryInput?.addEventListener('input', () => {
      const val = countryInput.value;
      countryClear?.classList.toggle('is-visible', val.trim().length > 0);
      renderCountryDropdown(val);
      setCountryDropdownOpen(true);
    });

    countryClear?.addEventListener('click', () => {
      if (!countryInput) return;
      countryInput.value = '';
      countryClear.classList.remove('is-visible');
      renderCountryDropdown('');
      setCountryDropdownOpen(true);
      countryInput.focus();
    });

    document.addEventListener('click', event => {
      if (combobox?.classList.contains('is-open') && !event.target.closest('#countryCombobox')) {
        setCountryDropdownOpen(false);
        if (countryInput) countryInput.value = getCountry().name;
        countryClear?.classList.remove('is-visible');
      }
    });

    /* ----- Specialty Filter Pills + Issue Search ----- */
    function renderSpecialtyPills() {
      if (!specialtyPillsEl) return;
      specialtyPillsEl.textContent = '';
      SPECIALTIES.forEach(spec => {
        const count = spec === 'All'
          ? PROCEDURES.length
          : PROCEDURES.filter(p => p.specialty === spec).length;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'specialty-pill';
        btn.textContent = `${spec} (${count})`;
        btn.setAttribute('aria-pressed', String(spec === selectedSpecialty));
        btn.addEventListener('click', () => {
          selectedSpecialty = spec;
          renderSpecialtyPills();
          render();
        });
        specialtyPillsEl.append(btn);
      });
    }

    issueInput?.addEventListener('input', () => {
      issueQuery = issueInput.value.trim().toLowerCase();
      issueClear?.classList.toggle('is-visible', issueQuery.length > 0);
      render();
    });

    issueClear?.addEventListener('click', () => {
      if (!issueInput) return;
      issueInput.value = '';
      issueQuery = '';
      issueClear.classList.remove('is-visible');
      render();
      issueInput.focus();
    });

    /* ----- Main Render ----- */
    function render() {
      const country = getCountry();
      const tier = TIERS[selectedTier] || TIERS.good;

      const filteredProcs = PROCEDURES.filter(p => {
        const matchSpec = selectedSpecialty === 'All' || p.specialty === selectedSpecialty;
        if (!matchSpec) return false;
        if (!issueQuery) return true;
        const hay = `${p.name} ${p.specialty} ${p.keywords}`.toLowerCase();
        return hay.includes(issueQuery);
      });

      const activeProc = filteredProcs.find(p => p.id === selectedProcId)
        || filteredProcs[0]
        || PROCEDURES.find(p => p.id === selectedProcId)
        || PROCEDURES[0];
      selectedProcId = activeProc.id;

      const activeCalc = computeRow(activeProc, country, selectedTier);

      if (colCountryHeader) colCountryHeader.textContent = `${country.short} Benchmark`;
      if (colIndiaExclHeader) colIndiaExclHeader.textContent = `India (${tier.label}) · Excl. Travel`;
      if (kpiHomeLabel) kpiHomeLabel.textContent = `${country.name} Private Benchmark`;
      if (kpiHomeValue) kpiHomeValue.textContent = fmtRange(activeCalc.homeLow, activeCalc.homeHigh);
      if (kpiProcNote) kpiProcNote.textContent = `${activeProc.name} · ${activeProc.specialty}`;

      if (kpiExclLabel) kpiExclLabel.textContent = `India (${tier.label}) · Treatment Only`;
      if (kpiExclValue) kpiExclValue.textContent = fmtRange(activeCalc.indLow, activeCalc.indHigh);
      if (kpiExclDiff) kpiExclDiff.textContent = `${formatPctText(activeCalc.exclPct)} benchmark (excl. flights & stay)`;

      if (kpiInclValue) kpiInclValue.textContent = fmtRange(activeCalc.allInLow, activeCalc.allInHigh);
      if (kpiInclDiff) {
        kpiInclDiff.textContent = activeCalc.inclPct > 0
          ? `${formatPctText(activeCalc.inclPct)} all-in (incl. 2 flights & ${activeProc.stayNights}-night stay)`
          : `Includes 2 return flights & ${activeProc.stayNights}-night recovery stay`;
      }

      if (issueCountLabel) {
        issueCountLabel.textContent = `Showing ${filteredProcs.length} of ${PROCEDURES.length} procedures`;
      }

      // Render 4 Indian Hospital Tiers side-by-side
      if (tierStripHeading) tierStripHeading.textContent = `All 4 Indian Hospital Tiers for ${activeProc.name}`;
      if (tierBarsEl) {
        tierBarsEl.textContent = '';
        Object.entries(TIERS).forEach(([tKey, tMeta]) => {
          const c = computeRow(activeProc, country, tKey);
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'tier-bar-card' + (tKey === selectedTier ? ' is-selected' : '');

          const lbl = document.createElement('span');
          lbl.textContent = tMeta.label;
          const val = document.createElement('strong');
          val.textContent = fmtRange(c.indLow, c.indHigh);
          const sub = document.createElement('small');
          sub.textContent = `${tMeta.desc} · ${formatPctText(c.exclPct)}`;

          card.append(lbl, val, sub);
          card.addEventListener('click', () => {
            selectedTier = tKey;
            tierBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tier === selectedTier)));
            render();
          });
          tierBarsEl.append(card);
        });
      }

      // Render Clean 5-Column Comparison Table
      if (tbody) {
        tbody.textContent = '';
        if (!filteredProcs.length) {
          const trEmpty = document.createElement('tr');
          trEmpty.className = 'compare-empty-row';
          const td = document.createElement('td');
          td.colSpan = 5;
          const st = document.createElement('strong');
          st.textContent = 'No matching procedure in the quick benchmark list';
          const p = document.createElement('span');
          p.textContent = 'We coordinate over 100+ surgical and clinical specialties across India. Clear your filter or use the Medical Desk form below to request a hospital estimate.';
          td.append(st, p);
          trEmpty.append(td);
          tbody.append(trEmpty);
          return;
        }

        const isFiltered = Boolean(issueQuery) || selectedSpecialty !== 'All';
        const visibleProcs = (showAllProcs || isFiltered) ? filteredProcs : filteredProcs.slice(0, 8);
        if (issueCountLabel) {
          issueCountLabel.textContent = isFiltered || showAllProcs
            ? `Showing ${filteredProcs.length} of ${PROCEDURES.length} procedures`
            : `Showing top ${visibleProcs.length} of ${PROCEDURES.length} procedures`;
        }
        visibleProcs.forEach(proc => {
          const c = computeRow(proc, country, selectedTier);
          const tr = document.createElement('tr');
          if (proc.id === selectedProcId) tr.classList.add('is-active-row');

          // Col 1: Procedure & Specialty Tag
          const tdProc = document.createElement('td');
          const pName = document.createElement('span');
          pName.className = 'proc-name';
          pName.textContent = proc.name;
          const metaRow = document.createElement('div');
          metaRow.className = 'proc-meta-row';
          const specTag = document.createElement('span');
          specTag.className = 'proc-spec-tag';
          specTag.textContent = proc.specialty;
          const nightsSpan = document.createElement('span');
          nightsSpan.className = 'proc-nights';
          nightsSpan.textContent = `~${proc.stayNights} nights stay`;
          metaRow.append(specTag, nightsSpan);
          tdProc.append(pName, metaRow);

          // Col 2: Home Country Benchmark
          const tdHome = document.createElement('td');
          const hVal = document.createElement('span');
          hVal.className = 'cell-price cell-price-home';
          hVal.textContent = fmtRange(c.homeLow, c.homeHigh);
          const hSub = document.createElement('span');
          hSub.className = 'cell-sub';
          hSub.textContent = `${country.short} private est.`;
          tdHome.append(hVal, hSub);

          // Col 3: India Excl Travel
          const tdExcl = document.createElement('td');
          const eVal = document.createElement('span');
          eVal.className = 'cell-price';
          eVal.textContent = fmtRange(c.indLow, c.indHigh);
          const eSub = document.createElement('span');
          eSub.className = 'cell-sub';
          eSub.textContent = tier.desc;
          tdExcl.append(eVal, eSub);

          // Col 4: India Incl Travel & Stay
          const tdIncl = document.createElement('td');
          const iVal = document.createElement('span');
          iVal.className = 'cell-price';
          iVal.textContent = fmtRange(c.allInLow, c.allInHigh);
          const iSub = document.createElement('span');
          iSub.className = 'cell-sub';
          iSub.textContent = `Incl. 2 flights, ${proc.stayNights}n stay & transfers`;
          tdIncl.append(iVal, iSub);

          // Col 5: Est. Savings + Plan Button
          const tdDiff = document.createElement('td');
          const stack = document.createElement('div');
          stack.className = 'diff-cell-stack';

          const badges = document.createElement('div');
          badges.className = 'diff-badges';
          const badge = document.createElement('span');
          badge.className = 'savings-badge' + (c.exclPct <= 0 ? ' is-neutral' : '');
          badge.textContent = `Excl: ${formatPctText(c.exclPct)}`;
          const inclNote = document.createElement('span');
          inclNote.className = 'savings-incl-note';
          inclNote.textContent = `Incl. travel: ${formatPctText(c.inclPct)}`;
          badges.append(badge, inclNote);

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'row-plan-btn';
          btn.textContent = 'Get Estimate ↓';
          btn.setAttribute('aria-label', `Request estimate for ${proc.name}`);
          btn.addEventListener('click', ev => {
            ev.stopPropagation();
            selectedProcId = proc.id;
            render();
            loadIntoPlanner(proc, c);
          });

          stack.append(badges, btn);
          tdDiff.append(stack);

          tr.addEventListener('click', () => {
            selectedProcId = proc.id;
            render();
          });

          tr.append(tdProc, tdHome, tdExcl, tdIncl, tdDiff);
          tbody.append(tr);
        });

        let moreWrap = $('#compareShowMoreWrap', root);
        if (!moreWrap) {
          moreWrap = document.createElement('div');
          moreWrap.id = 'compareShowMoreWrap';
          moreWrap.className = 'compare-more-wrap';
          const tableWrap = $('.compare-table-wrap', root);
          tableWrap?.insertAdjacentElement('afterend', moreWrap);
        }
        moreWrap.textContent = '';
        if (!isFiltered && filteredProcs.length > 8) {
          const toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'btn btn-outline';
          toggleBtn.textContent = showAllProcs
            ? 'Show fewer procedures ↑'
            : `Show all ${filteredProcs.length} procedures ↓`;
          toggleBtn.addEventListener('click', () => {
            showAllProcs = !showAllProcs;
            render();
          });
          moreWrap.append(toggleBtn);
        }
      }
    }

    tierBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const nextTier = btn.dataset.tier;
        if (!nextTier || !TIERS[nextTier]) return;
        selectedTier = nextTier;
        tierBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tier === selectedTier)));
        render();
      });
    });

    currencyBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const nextCurr = btn.dataset.compareCurrency;
        if (!nextCurr || !CONFIG.fxFromUsd[nextCurr]) return;
        compareCurrency = nextCurr;
        currencyBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.compareCurrency === compareCurrency)));
        render();
      });
    });

    renderQuickCountryChips();
    renderSpecialtyPills();
    render();
  }

  /* ------------------------------------------------------------------
     7. UNIFIED ENQUIRY FORM HANDLER (Contact + All 3 Division Pages)
     ------------------------------------------------------------------ */
  function initEnquiryForms() {
    const forms = $$('[data-enquiry-form]');
    if (!forms.length) return;

    const urlParams = new URLSearchParams(window.location.search);
    const requestedService = urlParams.get('service');
    const requestedTopic = urlParams.get('topic');

    forms.forEach(form => {
      const serviceSelect = form.querySelector('select[name="service"]');
      if (serviceSelect && requestedService) {
        const match = Array.from(serviceSelect.options).find(opt =>
          opt.value.toLowerCase() === requestedService.toLowerCase() ||
          opt.textContent.trim().toLowerCase() === requestedService.toLowerCase()
        );
        if (match) serviceSelect.value = match.value;
      }
      const msgBox = form.querySelector('textarea[name="message"]');
      if (msgBox && requestedTopic && !msgBox.value) {
        msgBox.value = requestedTopic;
      }

      let lastSubmittedAt = 0;

      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;

        const status = $('.form-status', form);
        const submitBtn = $('button[type="submit"]', form);
        if (!status || !submitBtn) return;

        const honeypot = form.querySelector('input[name="company_website"]');
        if (honeypot && honeypot.value.trim() !== '') {
          status.textContent = 'Thank you. Your enquiry has been recorded.';
          status.className = 'form-status is-success';
          form.reset();
          return;
        }

        const now = Date.now();
        if (now - lastSubmittedAt < 10000) {
          status.textContent = 'Please wait a few seconds before submitting again.';
          status.className = 'form-status is-error';
          return;
        }

        const fd = new FormData(form);
        const rawPhone = String(fd.get('phone') || '').trim().replace(/[^0-9+\s\-()]/g, '').slice(0, 32);
        const phoneDigits = rawPhone.replace(/[^0-9]/g, '');
        if (phoneDigits.length < 7 || phoneDigits.length > 15) {
          status.textContent = 'Please enter a valid phone / WhatsApp number using digits only (7 to 15 digits).';
          status.className = 'form-status is-error';
          form.querySelector('input[name="phone"]')?.focus();
          return;
        }
        const payload = {
          name: String(fd.get('name') || '').trim().slice(0, 120),
          email: String(fd.get('email') || '').trim().slice(0, 160) || null,
          phone: rawPhone,
          service: String(fd.get('service') || form.dataset.defaultService || '').trim().slice(0, 80),
          location: String(fd.get('location') || '').trim().slice(0, 120),
          message: String(fd.get('message') || '').trim().slice(0, 2000),
          consent: {
            granted: fd.get('consent') === 'on',
            policyVersion: CONFIG.consentPolicyVersion,
            purpose: 'service_enquiry_response',
            timestampUtc: new Date().toISOString()
          },
          sourcePage: window.location.pathname,
          companyWebsite: String(fd.get('company_website') || '').trim()
        };

        if (!CONFIG.enquiryEndpoint) {
          status.textContent = 'Preview mode: your enquiry details passed validation, ready for the VARUNA OS Spring Boot API. For immediate assistance, call +91 93355 66600.';
          status.className = 'form-status is-error';
          return;
        }

        const originalLabel = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending enquiry…';

        const wakeTimer = window.setTimeout(() => {
          status.textContent = 'Waking up the Varuna server… please hold for a few seconds.';
          status.className = 'form-status';
        }, 4500);

        try {
          let response;
          for (let attempt = 1; attempt <= 2; attempt += 1) {
            try {
              response = await fetch(CONFIG.enquiryEndpoint, {
                method: 'POST',
                credentials: 'include',
                headers: {
                  'Content-Type': 'application/json',
                  'Accept': 'application/json'
                },
                body: JSON.stringify(payload)
              });
              if ((response.status === 502 || response.status === 503 || response.status === 504) && attempt === 1) {
                await new Promise(r => setTimeout(r, 3000));
                continue;
              }
              break;
            } catch (netErr) {
              if (attempt === 1) {
                await new Promise(r => setTimeout(r, 3000));
                continue;
              }
              throw netErr;
            }
          }
          if (!response || !response.ok) {
            const errBody = response ? await response.json().catch(() => ({})) : {};
            throw new Error(errBody.message || `HTTP ${response ? response.status : 'NETWORK'}`);
          }
          const result = await response.json().catch(() => ({}));
          lastSubmittedAt = Date.now();
          const refText = result.referenceNo ? ` Reference: ${result.referenceNo}.` : '';
          status.textContent = `Thank you! Your enquiry has been received.${refText} Our team will reply within 24 hours — or tap below for instant WhatsApp chat:`;
          const waSummary = [
            `Hello Varuna Desk, I just submitted an enquiry${result.referenceNo ? ` (Ref: ${result.referenceNo})` : ''}.`,
            `Name: ${payload.name}`,
            `Phone: ${payload.phone}`,
            payload.service ? `Service: ${payload.service}` : '',
            `Details: ${payload.message}`
          ].filter(Boolean).join('\n');
          const waWrap = document.createElement('div');
          waWrap.className = 'post-submit-wa-wrap';
          const waLink = document.createElement('a');
          waLink.className = 'btn-whatsapp-inline';
          waLink.href = `https://wa.me/919335566600?text=${encodeURIComponent(waSummary)}`;
          waLink.target = '_blank';
          waLink.rel = 'noopener noreferrer';
          waLink.textContent = 'Send this enquiry on WhatsApp now ↗';
          waWrap.append(waLink);
          status.append(waWrap);
          status.className = 'form-status is-success';
          form.reset();
        } catch (err) {
          console.error('Enquiry submission failed:', err);
          status.textContent = 'We could not deliver your enquiry right now. Please call +91 93355 66600 or try again shortly.';
          status.className = 'form-status is-error';
        } finally {
          window.clearTimeout(wakeTimer);
          submitBtn.disabled = false;
          submitBtn.textContent = originalLabel;
        }
      });
    });
  }


  function initPageAnalytics() {
    if (!API_BASE || window.location.pathname.includes('/portal/')) return;
    try {
      let sessionId = sessionStorage.getItem('varuna-analytics-session');
      if (!sessionId) { sessionId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`; sessionStorage.setItem('varuna-analytics-session', sessionId); }
      fetch(`${API_BASE}/api/v1/public/analytics/page-view`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pagePath: window.location.pathname, sessionId }), keepalive: true }).catch(() => {});
    } catch (_) { /* Analytics must never block page use. */ }
  }

  async function initCmsNavigation() {
    const cmsDrop = $('#cmsNavDropdown');
    const cmsDropBtn = $('#cmsNavDropdownBtn');
    cmsDropBtn?.addEventListener('click', event => {
      event.stopPropagation();
      const willOpen = !cmsDrop?.classList.contains('is-open');
      cmsDrop?.classList.toggle('is-open', willOpen);
      cmsDropBtn.setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('click', event => {
      if (cmsDrop?.classList.contains('is-open') && !event.target.closest('#cmsNavDropdown')) {
        cmsDrop.classList.remove('is-open');
        cmsDropBtn?.setAttribute('aria-expanded', 'false');
      }
    });

    const barTarget = $('[data-cms-navigation]');
    const menuTarget = $('[data-cms-navigation-menu]');
    if ((!barTarget && !menuTarget) || !API_BASE) return;
    try {
      const response = await fetch(`${API_BASE}/api/v1/public/navigation`, { headers: { 'Accept': 'application/json' } });
      if (!response.ok) return;
      const items = await response.json();
      if (!Array.isArray(items) || !items.length) return;
      const curFile = window.location.pathname.split('/').filter(Boolean).pop() || 'index.html';
      if (barTarget) {
        barTarget.replaceChildren();
        items.forEach(item => {
          const a = document.createElement('a');
          a.className = item.key === 'request-assistance' ? 'cms-sub-link cms-sub-cta' : 'cms-sub-link';
          a.href = item.key === 'request-assistance' ? 'contact.html' : item.href;
          a.textContent = item.key === 'request-assistance' ? `${item.label} ↗` : item.label;
          if (item.external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
          const targetFile = String(item.href || '').split(/[?#]/)[0].split('/').pop();
          if (targetFile && targetFile === curFile) a.setAttribute('aria-current', 'page');
          barTarget.appendChild(a);
        });
      }
      const DEFAULT_NAV_SUBTITLES = {
        home: 'Varuna collective overview',
        hospitals: 'Accredited partner hospitals across India',
        doctors: 'Verified specialists & clinical credentials',
        specialities: 'Cardiology, Oncology, Ortho & 25+ departments',
        'patient-journey': 'Step-by-step international patient coordination',
        'request-assistance': 'Sign in to submit & track your care request'
      };
      function friendlyNavSubtitle(item) {
        if (item.description && String(item.description).trim()) return String(item.description).trim();
        if (DEFAULT_NAV_SUBTITLES[item.key]) return DEFAULT_NAV_SUBTITLES[item.key];
        if (item.external) return 'External partner resource';
        if (String(item.href || '').includes('cms-page.html')) return 'Varuna information guide';
        return 'Explore on Varuna';
      }
      if (menuTarget) {
        menuTarget.replaceChildren();
        items.forEach((item, idx) => {
          const a = document.createElement('a');
          a.className = 'nav-dropdown-item';
          a.href = item.key === 'request-assistance' ? 'contact.html' : item.href;
          if (item.external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
          const badge = document.createElement('span');
          badge.className = 'nav-item-badge';
          badge.setAttribute('aria-hidden', 'true');
          badge.textContent = String(idx + 1).padStart(2, '0');
          const box = document.createElement('div');
          const strong = document.createElement('strong');
          strong.textContent = item.label;
          const span = document.createElement('span');
          span.textContent = friendlyNavSubtitle(item);
          box.append(strong, span);
          a.append(badge, box);
          menuTarget.appendChild(a);
        });
      }
    } catch (_) { /* Static navigation remains available if CMS is offline. */ }
  }

  function initSideRailNav() {
    const rail = $('[data-side-rail]');
    const triggerBtn = $('[data-side-rail-mobile]');
    if (!rail || !triggerBtn) return;

    const links = $$('.side-rail-link', rail);
    const hashLinks = links.filter(a => (a.getAttribute('href') || '').startsWith('#'));
    const autoToggleBtn = $('[data-side-rail-toggle]', rail);
    const head = $('.side-rail-head', rail);

    const MENU_SVG = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4.2h11M2.5 8h8.5M2.5 11.8h11"/></svg>';
    const CARET_SVG = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10l4-4 4 4"/></svg>';
    const BOLT_SVG = '<svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M9.5 1L3 9.2h4.2L6.5 15 13 6.8H8.8L9.5 1z"/></svg>';
    const CLOSE_SVG = '<svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';

    // Upgrade bottom-left trigger pill with crisp aligned SVG icons + live section label
    const triggerIcon = document.createElement('span');
    triggerIcon.className = 'side-rail-trigger-icon';
    triggerIcon.innerHTML = MENU_SVG;

    const triggerLabel = document.createElement('span');
    triggerLabel.className = 'side-rail-trigger-label';
    triggerLabel.textContent = 'On this page';

    const triggerCaret = document.createElement('span');
    triggerCaret.className = 'side-rail-trigger-caret';
    triggerCaret.innerHTML = CARET_SVG;

    triggerBtn.replaceChildren(triggerIcon, triggerLabel, triggerCaret);
    triggerBtn.setAttribute('aria-label', 'Toggle on-this-page navigation dock');

    // Ensure header has both the Auto toggle and a dedicated Close (X) button
    let closeBtn = $('[data-side-rail-close]', rail);
    if (head && autoToggleBtn && !closeBtn) {
      const actions = document.createElement('div');
      actions.className = 'side-rail-head-actions';
      closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'side-rail-close';
      closeBtn.setAttribute('data-side-rail-close', '');
      closeBtn.setAttribute('aria-label', 'Close on-this-page menu');
      closeBtn.title = 'Close menu';
      closeBtn.innerHTML = CLOSE_SVG;
      head.appendChild(actions);
      actions.append(autoToggleBtn, closeBtn);
    }

    const AUTO_KEY = 'varuna-dock-auto';
    let autoOpen = true;
    try {
      const saved = localStorage.getItem(AUTO_KEY);
      if (saved === 'off') autoOpen = false;
    } catch {}

    let isPinnedOpen = false;
    let isHovered = false;
    let autoCloseTimer = 0;
    let suppressAutoUntil = 0;
    let mobileHintPlayed = false;

    function syncAutoToggleUI() {
      if (!autoToggleBtn) return;
      autoToggleBtn.setAttribute('aria-pressed', String(autoOpen));
      autoToggleBtn.setAttribute('aria-label', autoOpen ? 'Turn off auto-open on scroll' : 'Turn on auto-open on scroll');
      autoToggleBtn.title = autoOpen ? 'Auto-opens while scrolling (click to turn off)' : 'Auto-open off (click to enable)';
      const iconEl = $('[data-rail-icon]', autoToggleBtn);
      const labelEl = $('[data-rail-mode-label]', autoToggleBtn);
      if (iconEl) iconEl.innerHTML = BOLT_SVG;
      if (labelEl) labelEl.textContent = autoOpen ? 'Auto' : 'Off';
    }

    function setOpen(open, pinned = false) {
      window.clearTimeout(autoCloseTimer);
      isPinnedOpen = open ? pinned : false;
      rail.classList.toggle('is-open', open);
      triggerBtn.setAttribute('aria-expanded', String(open));
    }

    function scheduleAutoHide(delayMs = 2400) {
      window.clearTimeout(autoCloseTimer);
      autoCloseTimer = window.setTimeout(() => {
        if (!isHovered && !isPinnedOpen) {
          setOpen(false, false);
        }
      }, delayMs);
    }

    function handleScrollPeek() {
      if (!autoOpen || isProgrammaticScroll) return;
      const now = Date.now();
      if (now < suppressAutoUntil) return;
      const y = window.scrollY || window.pageYOffset;
      if (y < 90) return;

      // On small mobile screens, gently highlight the pill instead of covering the viewport
      if (window.innerWidth < 900) {
        if (!mobileHintPlayed) {
          mobileHintPlayed = true;
          triggerBtn.classList.add('is-hint');
          window.setTimeout(() => triggerBtn.classList.remove('is-hint'), 1200);
        }
        return;
      }

      if (!rail.classList.contains('is-open')) {
        setOpen(true, false);
      }
      if (!isPinnedOpen) {
        scheduleAutoHide(2400);
      }
    }

    rail.addEventListener('mouseenter', () => {
      isHovered = true;
      window.clearTimeout(autoCloseTimer);
    });

    rail.addEventListener('mouseleave', () => {
      isHovered = false;
      if (rail.classList.contains('is-open') && !isPinnedOpen) {
        scheduleAutoHide(1100);
      }
    });

    triggerBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      const willOpen = !rail.classList.contains('is-open') || !isPinnedOpen;
      if (rail.classList.contains('is-open') && isPinnedOpen) {
        suppressAutoUntil = Date.now() + 5000;
        setOpen(false, false);
      } else {
        setOpen(willOpen, true);
      }
    });

    autoToggleBtn?.addEventListener('click', ev => {
      ev.stopPropagation();
      autoOpen = !autoOpen;
      try { localStorage.setItem(AUTO_KEY, autoOpen ? 'on' : 'off'); } catch {}
      syncAutoToggleUI();
      if (!autoOpen && !isPinnedOpen) {
        setOpen(false, false);
      }
    });

    closeBtn?.addEventListener('click', ev => {
      ev.stopPropagation();
      // Pause auto-open for 12s after an explicit close so scrolling doesn't fight the user
      suppressAutoUntil = Date.now() + 12000;
      setOpen(false, false);
      triggerBtn.focus();
    });

    document.addEventListener('click', ev => {
      if (rail.classList.contains('is-open') && !rail.contains(ev.target) && !triggerBtn.contains(ev.target)) {
        setOpen(false, false);
      }
    });

    window.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && rail.classList.contains('is-open')) {
        suppressAutoUntil = Date.now() + 8000;
        setOpen(false, false);
        triggerBtn.focus();
      }
    });

    syncAutoToggleUI();

    function setActiveLink(activeLink) {
      if (!activeLink) return;
      links.forEach(l => l.classList.toggle('is-active', l === activeLink));
      const text = ($('.side-rail-text', activeLink)?.textContent || activeLink.getAttribute('title') || '').trim();
      triggerLabel.textContent = text ? `On this page · ${text}` : 'On this page';
    }

    // Smooth jump + optional Care Explorer tab activation (Hospitals / Doctors / Specialities / Cost Guide)
    hashLinks.forEach(link => {
      link.addEventListener('click', ev => {
        const href = link.getAttribute('href');
        const target = href ? $(href) : null;
        if (!target) return;
        ev.preventDefault();

        const tabName = link.dataset.jumpTab;
        if (tabName) {
          $(`[data-care-tab="${tabName}"]`)?.click();
        }

        setActiveLink(link);
        suppressAutoUntil = Date.now() + 1800;
        setOpen(false, false);

        window.requestAnimationFrame(() => {
          const top = target.getBoundingClientRect().top + window.scrollY - 104;
          smoothScrollToY(Math.max(0, Math.round(top)), 0.65);
        });
      });
    });

    // External page links inside the menu close it cleanly before navigation
    links.filter(a => !(a.getAttribute('href') || '').startsWith('#')).forEach(link => {
      link.addEventListener('click', () => setOpen(false, false));
    });

    // Accurate document-relative scroll-spy using getBoundingClientRect()
    const uniqueTargets = [];
    const seen = new Set();
    hashLinks.forEach(link => {
      const id = (link.getAttribute('href') || '').slice(1);
      if (!id || seen.has(id)) return;
      const sec = document.getElementById(id);
      if (sec) {
        seen.add(id);
        uniqueTargets.push({ id, el: sec });
      }
    });

    function syncActiveByScroll() {
      if (!uniqueTargets.length) return;
      const scrollY = window.scrollY || window.pageYOffset;
      const probe = scrollY + 190;
      let activeId = uniqueTargets[0].id;
      for (const item of uniqueTargets) {
        const docTop = item.el.getBoundingClientRect().top + scrollY;
        if (docTop <= probe) activeId = item.id;
      }
      if (activeId === 'care-directory') {
        const activeTab = $('[data-care-tab][aria-selected="true"]')?.dataset.careTab;
        const tabPill = activeTab ? hashLinks.find(l => l.dataset.jumpTab === activeTab) : null;
        if (tabPill) {
          setActiveLink(tabPill);
          return;
        }
      }
      const match = hashLinks.find(l => l.getAttribute('href') === `#${activeId}`);
      if (match) setActiveLink(match);
    }

    // Keep active label synced when user clicks Care Explorer tabs directly
    $$('[data-care-tab]').forEach(tabBtn => {
      tabBtn.addEventListener('click', () => window.requestAnimationFrame(syncActiveByScroll));
    });

    let rafId = 0;
    let lastScrollY = window.scrollY || window.pageYOffset;
    window.addEventListener('scroll', () => {
      const currentY = window.scrollY || window.pageYOffset;
      if (Math.abs(currentY - lastScrollY) > 6) {
        handleScrollPeek();
        lastScrollY = currentY;
      }
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncActiveByScroll();
      });
    }, { passive: true });
    window.addEventListener('resize', syncActiveByScroll, { passive: true });
    syncActiveByScroll();
  }
  function initYatraCircuitButtons() {
    $$('[data-yatra-select]').forEach(btn => {
      btn.addEventListener('click', () => {
        const circuit = btn.dataset.yatraSelect || 'Sacred Temple Yatra';
        const form = $('#yatraEnquiryForm');
        if (!form) return;
        const msg = form.querySelector('textarea[name="message"]');
        if (msg) {
          msg.value = `We would like to plan: ${circuit}.\n\nNumber of family members / senior citizens, home city & tentative travel month: `;
        }
        const top = form.getBoundingClientRect().top + window.scrollY - 104;
        smoothScrollToY(Math.max(0, Math.round(top)), 0.65);
        window.setTimeout(() => form.querySelector('input[name="name"]')?.focus({ preventScroll: true }), 420);
      });
    });

    $$('[data-treatment-select]').forEach(btn => {
      btn.addEventListener('click', () => {
        const treatment = btn.dataset.treatmentSelect || 'Medical Treatment';
        const form = $('#medicalEnquiryForm');
        if (!form) return;
        const msg = form.querySelector('textarea[name="message"]');
        if (msg) {
          msg.value = `I would like a free non-clinical hospital estimate for: ${treatment}.\n\nOrigin country / city & tentative travel month: `;
        }
        const top = form.getBoundingClientRect().top + window.scrollY - 104;
        smoothScrollToY(Math.max(0, Math.round(top)), 0.65);
        window.setTimeout(() => form.querySelector('input[name="name"]')?.focus({ preventScroll: true }), 420);
      });
    });
  }

  function initFloatingContactDock() {
    if (window.location.pathname.includes('/portal/') || $('.floating-contact-dock')) return;
    const file = window.location.pathname.split('/').filter(Boolean).pop() || 'index.html';
    const msgByPage = {
      'medical-assist.html': 'Hello Varuna Health, I would like a free hospital & treatment estimate in India.',
      'hospitals.html': 'Hello Varuna Health, I would like details on partner hospitals in India.',
      'doctors.html': 'Hello Varuna Health, I would like to coordinate a doctor consultation.',
      'specialities.html': 'Hello Varuna Health, I need help finding a specialist department in India.',
      'varuna-travels.html': 'Hello Varuna Travels, I need assistance with flights, holidays, passport, or visa.',
      'varuna-yatra.html': 'Hello Varuna Yatra, I would like to plan a peaceful temple & pilgrimage journey for my family.',
      'reviews.html': 'Hello Varuna Travels, I saw your 4.7-star Google reviews and would like help with a booking or quote.'
    };
    const waText = msgByPage[file] || 'Hello Varuna Travels, I would like quick assistance with my travel or medical enquiry.';
    const waHref = `https://wa.me/919335566600?text=${encodeURIComponent(waText)}`;

    const dock = document.createElement('div');
    dock.className = 'floating-contact-dock';
    dock.setAttribute('aria-label', 'Quick contact options');

    const wa = document.createElement('a');
    wa.className = 'dock-btn dock-btn-wa';
    wa.href = waHref;
    wa.target = '_blank';
    wa.rel = 'noopener noreferrer';
    wa.textContent = 'WhatsApp Desk ↗';

    const call = document.createElement('a');
    call.className = 'dock-btn dock-btn-call';
    call.href = 'tel:+919335566600';
    call.textContent = 'Call +91 93355 66600';

    dock.append(wa, call);
    document.body.appendChild(dock);

    // Also append a direct WhatsApp alternative bar inside every enquiry form
    $$('[data-enquiry-form]').forEach(form => {
      if ($('.form-alt-wa', form)) return;
      const row = document.createElement('div');
      row.className = 'form-alt-wa';
      const label = document.createElement('span');
      label.textContent = 'Prefer instant chat? No account needed.';
      const btn = document.createElement('a');
      btn.className = 'btn-whatsapp-inline';
      btn.href = waHref;
      btn.target = '_blank';
      btn.rel = 'noopener noreferrer';
      btn.textContent = 'Chat on WhatsApp ↗';
      row.append(label, btn);
      form.appendChild(row);
    });
  }

  function initPhoneSanitizers() {
    $$('input[type="tel"], input[name="phone"]').forEach(input => {
      input.setAttribute('inputmode', 'tel');
      input.addEventListener('input', () => {
        const cleaned = input.value.replace(/[^0-9+\s\-()]/g, '').replace(/(?!^)\+/g, '');
        if (cleaned !== input.value) input.value = cleaned;
      });
    });
  }

  function boot() {
    initTheme();
    initNavigation();
    initHeroFlowchart();
    initReveals();
    initScrollDecks();
    initMedicalCostPlanner();
    initCostComparison();
    initPhoneSanitizers();
    initEnquiryForms();
    initPageAnalytics();
    initSideRailNav();
    initYatraCircuitButtons();
    initFloatingContactDock();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
