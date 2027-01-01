(() => {
  'use strict';

  const API = String(window.VARUNA_CONFIG?.apiBase || '').replace(/\/$/, '');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  let accessToken = sessionStorage.getItem('varuna-access-token') || '';
  let csrfToken = sessionStorage.getItem('varuna-csrf-token') || '';
  let currentUser = null;
  let currentDirectoryTab = 'hospitals';
  let profilePhotoObjectUrl = '';
  let cachedUserLookup = [];
  let cachedRequests = [];
  let cachedHospitals = [];
  let cachedSpecialties = [];
  let activeStatusFilter = '';
  let currentSettingsTab = 'users';
  let toastTimer = 0;

  function showToast(message, isError = false) {
    const elToast = $('#portalToast');
    if (!elToast) return;
    window.clearTimeout(toastTimer);
    elToast.textContent = message;
    elToast.className = isError ? 'portal-toast is-error' : 'portal-toast';
    toastTimer = window.setTimeout(() => elToast.classList.add('hidden'), 3200);
  }

  function buildWhatsAppHref(phone, text) {
    const digits = String(phone || '').replace(/[^0-9]/g, '');
    if (digits.length < 8) return '';
    const normalized = digits.length === 10 ? `91${digits}` : digits;
    return `https://wa.me/${normalized}?text=${encodeURIComponent(text || '')}`;
  }

  const ROLE_LEVEL = { CUSTOMER: 0, STAFF: 1, MEDICAL_COORDINATOR: 1, MANAGER: 2, ADMIN: 3 };
  const REQUEST_STATUSES = [
    'NEW', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'QUOTE_SENT', 'AWAITING_PAYMENT',
    'BOOKING_PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'
  ];

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const pretty = v => String(v || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

  function status(id, message, type = '') {
    const el = document.getElementById(id);
    if (!el) return;
    const cls = type === true ? 'success' : (type === false ? 'error' : (type || ''));
    el.textContent = message;
    el.className = `status-msg ${cls}`.trim();
  }

  function showFormResult(elId, msg, ok = false) {
    status(elId, msg, ok ? 'success' : 'error');
  }

  function requireApi() {
    if (!API) {
      throw new Error('Set apiBase in website/api-config.js to the VARUNA OS backend address before using the portal.');
    }
  }

  async function raw(path, options = {}) {
    requireApi();
    const headers = new Headers(options.headers || {});
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (!headers.has('Accept')) headers.set('Accept', 'application/json');
    return fetch(`${API}${path}`, { ...options, headers, credentials: 'include' });
  }

  async function refreshAccess() {
    requireApi();
    if (!csrfToken) throw new Error('Your session has expired. Please sign in again.');
    const res = await fetch(`${API}/api/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-CSRF-TOKEN': csrfToken, Accept: 'application/json' }
    });
    if (!res.ok) throw new Error('Your session has expired. Please sign in again.');
    const data = await res.json();
    accessToken = data.accessToken;
    sessionStorage.setItem('varuna-access-token', accessToken);
    const nextCsrf = res.headers.get('X-CSRF-TOKEN');
    if (nextCsrf) {
      csrfToken = nextCsrf;
      sessionStorage.setItem('varuna-csrf-token', csrfToken);
    }
  }

  async function api(path, options = {}) {
    let res = await raw(path, options);
    if (res.status === 401 && !(path.startsWith('/api/v1/auth/') && path !== '/api/v1/auth/me')) {
      try {
        await refreshAccess();
        res = await raw(path, options);
      } catch (e) {
        signOutLocal();
        throw e;
      }
    }
    const text = await res.text();
    let data = {};
    if (text) {
      try { data = JSON.parse(text); } catch { data = { message: text }; }
    }
    if (!res.ok) throw new Error(data.message || `Request failed (${res.status}).`);
    return data;
  }

  function signOutLocal() {
    accessToken = '';
    csrfToken = '';
    currentUser = null;
    sessionStorage.removeItem('varuna-access-token');
    sessionStorage.removeItem('varuna-csrf-token');
    sessionStorage.removeItem('varuna-user');
  }

  function saveAuth(data, response) {
    accessToken = data.accessToken;
    csrfToken = response.headers.get('X-CSRF-TOKEN') || '';
    sessionStorage.setItem('varuna-access-token', accessToken);
    if (csrfToken) sessionStorage.setItem('varuna-csrf-token', csrfToken);
    sessionStorage.setItem('varuna-user', JSON.stringify(data.user || {}));
  }

  /* ---------- Theme Toggle ---------- */
  function displayTheme() {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    $$('[data-theme-toggle]').forEach(b => {
      b.textContent = theme === 'dark' ? '☀ Light' : '☾ Dark';
      b.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
    });
  }

  function initThemeToggle() {
    displayTheme();
    $$('[data-theme-toggle]').forEach(b => b.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('varuna-theme', next); } catch {}
      displayTheme();
    }));
  }

  /* ---------- Modal Helper (Replaces browser prompt() dialogs) ---------- */
  function openModal(eyebrow, title, contentNode) {
    const backdrop = $('#portalModalBackdrop');
    const body = $('#portalModalBody');
    if (!backdrop || !body) return;
    $('#portalModalEyebrow').textContent = eyebrow;
    $('#portalModalTitle').textContent = title;
    body.replaceChildren(contentNode);
    backdrop.classList.remove('hidden');
  }

  function closeModal() {
    $('#portalModalBackdrop')?.classList.add('hidden');
    $('#portalModalBody')?.replaceChildren();
  }

  function initModal() {
    const backdrop = $('#portalModalBackdrop');
    if (!backdrop) return;
    $('#portalModalClose')?.addEventListener('click', closeModal);
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) closeModal();
    });
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !backdrop.classList.contains('hidden')) closeModal();
    });
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'className') node.className = v;
      else if (k === 'text') node.textContent = String(v ?? '');
      else if (k === 'checked') node.checked = Boolean(v);
      else if (k === 'value') node.value = String(v ?? '');
      else if (k === 'required' && v) node.required = true;
      else if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    });
    (Array.isArray(children) ? children : [children]).forEach(ch => {
      if (ch === null || ch === undefined) return;
      node.append(typeof ch === 'string' ? document.createTextNode(ch) : ch);
    });
    return node;
  }

  /* ---------- Auth Pages ---------- */
  function setupAuthPages() {
    const login = $('#loginForm');
    if (login) {
      const redirectMsg = new URLSearchParams(location.search).get('msg');
      if (redirectMsg) showFormResult('formStatus', redirectMsg, false);
      login.addEventListener('submit', async e => {
        e.preventDefault();
        const f = new FormData(login);
        const btn = $('button[type="submit"]', login);
        const originalText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Signing in…';
        showFormResult('formStatus', 'Connecting to Varuna API…', '');
        const wakeHintTimer = window.setTimeout(() => {
          showFormResult('formStatus', 'Waking up Varuna server… this can take 30–50 seconds on the first request.', '');
        }, 4000);
        try {
          requireApi();
          const res = await fetch(`${API}/api/v1/auth/login`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ email: String(f.get('email') || '').trim(), password: f.get('password') })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.message || `Sign in failed (${res.status}).`);
          saveAuth(data, res);
          const next = new URLSearchParams(location.search).get('next');
          const roles = data.user?.roles || [];
          const isStaff = roles.some(r => ['ADMIN', 'MANAGER', 'STAFF', 'MEDICAL_COORDINATOR'].includes(r));
          if (!isStaff) {
            signOutLocal();
            throw new Error('This portal is for authorised Varuna staff accounts only.');
          }
          location.href = next || 'admin.html';
        } catch (err) {
          const msg = err instanceof TypeError
            ? `Cannot reach the backend API (${API}). If running on Render free tier, wait 30–60s for wake-up and retry; if running locally, verify Docker is running on port 8080.`
            : err.message;
          showFormResult('formStatus', msg, false);
        } finally {
          window.clearTimeout(wakeHintTimer);
          btn.disabled = false;
          btn.textContent = originalText;
        }
      });
    }

    const register = $('#registerForm');
    if (register) {
      register.addEventListener('submit', async e => {
        e.preventDefault();
        const f = new FormData(register);
        const btn = $('button[type="submit"]', register);
        btn.disabled = true;
        try {
          requireApi();
          const res = await fetch(`${API}/api/v1/auth/register`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              fullName: f.get('fullName'),
              email: f.get('email'),
              password: f.get('password'),
              privacyConsent: f.get('consent') === 'on'
            })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.message || 'Account creation failed.');
          showFormResult('formStatus', data.message || 'Account created. You can now sign in.', true);
          register.reset();
        } catch (err) {
          showFormResult('formStatus', err.message, false);
        } finally {
          btn.disabled = false;
        }
      });
    }

    const verify = $('#verifyForm');
    if (verify) {
      verify.addEventListener('submit', async e => {
        e.preventDefault();
        const token = new URLSearchParams(location.search).get('token') || $('#verifyToken')?.value || '';
        try {
          requireApi();
          const res = await fetch(`${API}/api/v1/auth/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ token })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.message || 'Verification failed.');
          showFormResult('formStatus', data.message || 'Email verified. You can sign in.', true);
        } catch (err) {
          showFormResult('formStatus', err.message, false);
        }
      });
    }

    const forgot = $('#forgotForm');
    if (forgot) {
      forgot.addEventListener('submit', async e => {
        e.preventDefault();
        const f = new FormData(forgot);
        try {
          requireApi();
          const res = await fetch(`${API}/api/v1/auth/password/forgot`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ email: f.get('email') })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.message || 'Could not process the request.');
          showFormResult('formStatus', data.message || 'If an active account exists, a reset email has been sent.', true);
        } catch (err) {
          showFormResult('formStatus', err.message, false);
        }
      });
    }

    const reset = $('#resetForm');
    if (reset) {
      reset.addEventListener('submit', async e => {
        e.preventDefault();
        const f = new FormData(reset);
        const token = new URLSearchParams(location.search).get('token') || '';
        try {
          requireApi();
          const res = await fetch(`${API}/api/v1/auth/password/reset`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ token, newPassword: f.get('newPassword') })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.message || 'Password reset failed.');
          showFormResult('formStatus', data.message || 'Password updated. Please sign in.', true);
          reset.reset();
        } catch (err) {
          showFormResult('formStatus', err.message, false);
        }
      });
    }
  }

  /* ---------- Shared Authenticated Helpers ---------- */
  async function getMe() {
    const me = await api('/api/v1/auth/me');
    currentUser = me;
    $('#currentUser')?.replaceChildren(document.createTextNode(`${me.fullName} · ${me.email}`));
    return me;
  }

  async function logout() {
    try {
      if (API && csrfToken) {
        await fetch(`${API}/api/v1/auth/logout`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'X-CSRF-TOKEN': csrfToken,
            Authorization: accessToken ? `Bearer ${accessToken}` : '',
            Accept: 'application/json'
          }
        });
      }
    } catch {}
    signOutLocal();
    location.href = 'login.html';
  }

  function initLogout() {
    $('#logoutBtn')?.addEventListener('click', logout);
  }

  async function downloadDocument(id) {
    let res = await raw(`/api/v1/documents/${id}/download`);
    if (res.status === 401) {
      await refreshAccess();
      res = await raw(`/api/v1/documents/${id}/download`);
    }
    if (!res.ok) {
      throw new Error(res.status === 403 ? 'You do not have permission to download this document.' : 'Document download failed.');
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = /filename\*=UTF-8''([^;]+)|filename="?([^;"]+)/i.exec(disposition);
    const filename = decodeURIComponent(match?.[1] || match?.[2] || 'varuna-document');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function resolveMediaUrl(url) {
    if (!url) return '';
    const trimmed = String(url).trim();
    if (trimmed.startsWith('/api/v1/public/media/')) return `${API}${trimmed}`;
    return trimmed;
  }

  function sanitizePhoneValue(val) {
    return String(val || '').replace(/[^0-9+\s\-()]/g, '').replace(/(?!^)\+/g, '');
  }

  function attachPhoneGuard(input) {
    if (!input || input.dataset.phoneGuarded) return;
    input.dataset.phoneGuarded = '1';
    input.setAttribute('inputmode', 'tel');
    input.addEventListener('input', () => {
      const cleaned = sanitizePhoneValue(input.value);
      if (cleaned !== input.value) input.value = cleaned;
    });
  }

  function isValidPhone(val, required = false) {
    const v = String(val || '').trim();
    if (!v) return !required;
    const digits = v.replace(/[^0-9]/g, '');
    return digits.length >= 7 && digits.length <= 15 && /^\+?[0-9(][0-9\s\-()]{5,34}$/.test(v);
  }

  function initPortalPhoneGuards() {
    $$('input[type="tel"], input[name="phone"], input[name="contactPhone"]').forEach(attachPhoneGuard);
  }

  function setUploadStatus(elNode, text, state = '') {
    if (!elNode) return;
    elNode.textContent = text;
    elNode.className = state ? `dir-upload-status is-${state}` : 'muted dir-upload-status';
  }

  async function normalizeImageForUpload(file) {
    const supported = ['image/jpeg', 'image/png', 'image/webp'];
    // Keep genuinely small JPG/PNG/WebP files untouched; convert AVIF/GIF/HEIC/oversized images via Canvas.
    if (supported.includes(file.type) && file.size <= 4.5 * 1024 * 1024) {
      return file;
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(blob => {
            URL.revokeObjectURL(objUrl);
            if (!blob) {
              reject(new Error('Could not convert this image. Please choose a JPG, PNG, or WebP file.'));
              return;
            }
            resolve(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
          }, 'image/jpeg', 0.88);
        } catch (err) {
          URL.revokeObjectURL(objUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error('Unsupported image format. Please choose a JPG, PNG, or WebP photo.'));
      };
      img.src = objUrl;
    });
  }

  async function uploadDirectoryPhoto(file) {
    const prepared = await normalizeImageForUpload(file);
    const fd = new FormData();
    fd.append('file', prepared, prepared.name || 'photo.jpg');
    const res = await api('/api/v1/admin/media/upload', { method: 'POST', body: fd });
    return res.imageUrl;
  }

  /* ---------- Customer Portal ---------- */
  function showCustomerView(name) {
    $$('[id^="view-"]').forEach(n => n.classList.add('hidden'));
    $(`#view-${name}`)?.classList.remove('hidden');
    $$('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === name));
    const labels = {
      overview: ['Your Varuna dashboard.', 'One place for your requests, documents, and team updates.'],
      'new-request': ['Tell us what you need.', 'Submit a travel, passport, visa, luxury, medical coordination, or support request.'],
      profile: ['Your personal details.', 'Keep your name, contact info, date of birth, and profile photo up to date.'],
      documents: ['Your secure documents.', 'Upload and download encrypted files shared with the Varuna desk.']
    };
    if (labels[name]) {
      $('#pageTitle').textContent = labels[name][0];
      $('#pageIntro').textContent = labels[name][1];
    }
  }

  function renderRequests(items) {
    const host = $('#requestList');
    if (!host) return;
    if (!items.length) {
      host.innerHTML = '<div class="empty-state">No requests yet. Click "New request" in the sidebar to start one.</div>';
      return;
    }
    host.innerHTML = items.map(r => `
      <article class="request-card">
        <header>
          <div>
            <div class="eyebrow">${esc(r.referenceNo)}</div>
            <strong>${esc(r.subject)}</strong>
            <div class="muted">${esc(pretty(r.serviceType))} · ${new Date(r.createdAt).toLocaleDateString()}</div>
          </div>
          <span class="pill pill-brand">${esc(pretty(r.status))}</span>
        </header>
        <p>${esc(r.description)}</p>
        <div class="muted">Updated ${new Date(r.updatedAt).toLocaleString()}</div>
        <div class="inline-actions">
          <button class="secondary-btn" type="button" data-load-notes="${esc(r.id)}">View team updates</button>
        </div>
        <div class="request-notes hidden" id="notes-${esc(r.id)}" aria-live="polite"></div>
      </article>`).join('');

    $$('[data-load-notes]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.loadNotes;
      const box = $(`#notes-${id}`);
      if (!box) return;
      box.classList.remove('hidden');
      box.textContent = 'Loading updates…';
      try {
        const notes = await api(`/api/v1/customer/requests/${id}/notes`);
        if (!notes.length) {
          box.textContent = 'No team updates have been added yet.';
          return;
        }
        box.replaceChildren(...notes.map(n => el('div', {
          className: 'request-note-item',
          text: `${new Date(n.createdAt).toLocaleString()} — ${n.note}`
        })));
      } catch (err) {
        box.textContent = err.message;
      }
    }));
  }

  async function loadProfilePhoto(documentId) {
    const img = $('#profilePhotoPreview');
    const empty = $('#profilePhotoEmpty');
    if (!img || !empty) return;
    if (profilePhotoObjectUrl) {
      URL.revokeObjectURL(profilePhotoObjectUrl);
      profilePhotoObjectUrl = '';
    }
    img.hidden = true;
    img.removeAttribute('src');
    empty.hidden = false;
    if (!documentId) return;
    try {
      let res = await raw(`/api/v1/documents/${documentId}/download`);
      if (res.status === 401) {
        await refreshAccess();
        res = await raw(`/api/v1/documents/${documentId}/download`);
      }
      if (!res.ok) throw new Error('Profile image unavailable');
      const blob = await res.blob();
      if (!blob.type.startsWith('image/')) throw new Error('Unsupported format');
      profilePhotoObjectUrl = URL.createObjectURL(blob);
      img.src = profilePhotoObjectUrl;
      img.hidden = false;
      empty.hidden = true;
    } catch {
      empty.textContent = 'Profile photo could not be loaded.';
    }
  }

  async function fillProfile(me) {
    $('#profileName').value = me.fullName || '';
    $('#profileEmail').value = me.email || '';
    $('#profilePhone').value = me.phone || '';
    $('#profileCountry').value = me.country || '';
    $('#profileCity').value = me.city || '';
    $('#profileDob').value = me.dateOfBirth || '';
    await loadProfilePhoto(me.profilePhotoDocumentId);
  }

  function renderCustomerDocuments(items) {
    const host = $('#documentList');
    if (!host) return;
    if (!items.length) {
      host.innerHTML = '<div class="empty-state">No documents uploaded yet.</div>';
      return;
    }
    host.innerHTML = `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>File</th><th>Type</th><th>Review status</th><th>Uploaded</th><th>Action</th></tr></thead><tbody>${items.map(d => `<tr><td>${esc(d.fileName)}</td><td>${esc(pretty(d.category))}</td><td><span class="pill">${esc(pretty(d.scanStatus))}</span></td><td>${new Date(d.createdAt).toLocaleDateString()}</td><td><button class="secondary-btn" type="button" data-download-doc="${esc(d.id)}">Download</button></td></tr>`).join('')}</tbody></table></div>`;
    $$('[data-download-doc]').forEach(b => b.addEventListener('click', () => {
      downloadDocument(b.dataset.downloadDoc).catch(err => alert(err.message));
    }));
  }

  async function loadCustomer() {
    const me = await getMe();
    const isAllowed = me.roles?.includes('CUSTOMER') || me.roles?.some(r => ['ADMIN', 'MANAGER', 'STAFF', 'MEDICAL_COORDINATOR'].includes(r));
    if (!isAllowed) throw new Error('This account does not have portal access.');
    $('#welcomeName').textContent = `Hello, ${me.fullName.split(' ')[0]}`;
    if (me.roles?.some(r => ['ADMIN', 'MANAGER', 'STAFF', 'MEDICAL_COORDINATOR'].includes(r))) {
      $('#adminConsoleLink')?.classList.remove('hidden');
    }
    const [requests, docs] = await Promise.all([api('/api/v1/customer/requests'), api('/api/v1/documents')]);
    $('#myRequestCount').textContent = requests.length;
    $('#myOpenCount').textContent = requests.filter(r => !['COMPLETED', 'CANCELLED'].includes(r.status)).length;
    $('#myCompleteCount').textContent = requests.filter(r => r.status === 'COMPLETED').length;
    $('#myDocumentCount').textContent = docs.length;
    renderRequests(requests);
    renderCustomerDocuments(docs);
    await fillProfile(me);
  }

  function initCustomerForms() {
    $('#newRequestForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const f = new FormData(form);
      const body = {
        serviceType: f.get('serviceType'),
        subject: f.get('subject'),
        description: f.get('description'),
        detailsJson: f.get('detailsJson'),
        sourcePage: location.pathname
      };
      try {
        const r = await api('/api/v1/customer/requests', { method: 'POST', body: JSON.stringify(body) });
        showFormResult('requestStatus', `Request submitted. Reference: ${r.referenceNo}.`, true);
        form.reset();
        await loadCustomer();
      } catch (err) {
        showFormResult('requestStatus', err.message, false);
      }
    });

    $('#profileForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const f = new FormData(form);
      try {
        const me = await api('/api/v1/customer/profile', {
          method: 'PUT',
          body: JSON.stringify({
            fullName: f.get('fullName'),
            phone: f.get('phone'),
            country: f.get('country'),
            city: f.get('city'),
            dateOfBirth: f.get('dateOfBirth') || null
          })
        });
        await fillProfile(me);
        showFormResult('profileStatus', 'Profile updated.', true);
      } catch (err) {
        showFormResult('profileStatus', err.message, false);
      }
    });

    $('#photoForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const file = $('#profilePhoto').files[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', 'PROFILE_PHOTO');
      fd.append('consent', 'true');
      try {
        await api('/api/v1/documents', { method: 'POST', body: fd });
        showFormResult('photoStatus', 'Profile photo uploaded securely.', true);
        form.reset();
        await loadCustomer();
      } catch (err) {
        showFormResult('photoStatus', err.message, false);
      }
    });

    $('#documentForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const file = $('#documentFile').files[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', $('#documentCategory').value);
      fd.append('consent', 'true');
      try {
        const d = await api('/api/v1/documents', { method: 'POST', body: fd });
        showFormResult('documentStatus', `Uploaded ${d.fileName}. Pending staff review.`, true);
        form.reset();
        await loadCustomer();
      } catch (err) {
        showFormResult('documentStatus', err.message, false);
      }
    });
  }

  async function initCustomerPage() {
    if (document.body.dataset.portal !== 'customer') return;
    $$('[data-view]').forEach(b => b.addEventListener('click', () => showCustomerView(b.dataset.view)));
    initLogout();
    initCustomerForms();
    try {
      await loadCustomer();
    } catch (err) {
      alert(`${err.message} Please sign in again.`);
      signOutLocal();
      location.href = 'login.html';
    }
  }

  /* ---------- Admin Operations Console ---------- */
  function showAdminView(name) {
    $$('[id^="admin-"]').forEach(node => {
      if (node.id.startsWith('admin-') && node.id !== 'adminTitle') node.classList.add('hidden');
    });
    $(`#admin-${name}`)?.classList.remove('hidden');
    $$('[data-admin-view]').forEach(b => b.classList.toggle('active', b.dataset.adminView === name));
    const labels = {
      desk: ['Today’s Desk.', 'New website enquiries, active orders, and 1-click actions.'],
      requests: ['All Orders & Leads.', 'Filter by stage, reply on WhatsApp, or punch walk-in orders fast.'],
      directory: ['Hospitals & Doctors.', 'Upload photos and publish verified hospitals, doctors, and specialities.'],
      documents: ['Customer Files.', 'Encrypted passports, visas, tickets, and medical files.'],
      settings: ['Team & Website Settings.', 'Manage staff accounts, website menus, CMS guides, email & audit logs.']
    };
    if (labels[name]) {
      $('#adminTitle').textContent = labels[name][0];
      $('#adminIntro').textContent = labels[name][1];
    }
  }

  function showSettingsSubTab(tab) {
    currentSettingsTab = tab;
    $$('[data-settings-tab]').forEach(b => b.classList.toggle('is-active', b.dataset.settingsTab === tab));
    $$('[data-settings-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.settingsPanel !== tab));
  }

  async function refreshUserLookup() {
    try {
      cachedUserLookup = await api('/api/v1/admin/users/lookup');
    } catch {
      cachedUserLookup = [];
    }
    const custSelect = $('#staffReqCustomerSelect');
    const staffSelect = $('#staffReqAssigneeSelect');
    const docCustSelect = $('#staffDocCustomerSelect');

    if (custSelect) {
      const prev = custSelect.value;
      custSelect.replaceChildren(el('option', { value: '', text: '— Walk-in / New contact —' }));
      cachedUserLookup.forEach(u => {
        custSelect.append(el('option', { value: u.id, text: `${u.fullName} (${u.email})` }));
      });
      custSelect.value = prev;
    }

    if (staffSelect) {
      const prev = staffSelect.value;
      staffSelect.replaceChildren(el('option', { value: '', text: '— Unassigned —' }));
      cachedUserLookup
        .filter(u => u.enabled && (u.roles || []).some(r => r !== 'CUSTOMER'))
        .forEach(u => {
          staffSelect.append(el('option', { value: u.id, text: `${u.fullName} (${(u.roles || []).join(', ')})` }));
        });
      staffSelect.value = prev;
    }

    if (docCustSelect) {
      const prev = docCustSelect.value;
      docCustSelect.replaceChildren(el('option', { value: '', text: '— Choose customer —' }));
      cachedUserLookup.forEach(u => {
        docCustSelect.append(el('option', { value: u.id, text: `${u.fullName} (${u.email})` }));
      });
      docCustSelect.value = prev;
    }
  }

  async function refreshDirectorySelects() {
    try {
      const [h, s] = await Promise.all([api('/api/v1/admin/hospitals'), api('/api/v1/admin/specialties')]);
      cachedHospitals = h;
      cachedSpecialties = s;
    } catch {
      return;
    }
    const hospSel = $('#dirHospSelect');
    const specSel = $('#dirSpecSelect');
    if (hospSel) {
      const prev = hospSel.value;
      hospSel.replaceChildren(el('option', { value: '', text: '— Select hospital —' }));
      cachedHospitals.forEach(h => hospSel.append(el('option', { value: h.id, text: `${h.name} (${h.city})` })));
      hospSel.value = prev;
    }
    if (specSel) {
      const prev = specSel.value;
      specSel.replaceChildren(el('option', { value: '', text: '— Select speciality —' }));
      cachedSpecialties.forEach(s => specSel.append(el('option', { value: s.id, text: s.name })));
      specSel.append(el('option', { value: '__CUSTOM__', text: '+ Add Custom Speciality…' }));
      specSel.value = prev;
    }
  }

  function renderBreakdown(selector, rows, labelKey) {
    const host = $(selector);
    if (!host) return;
    if (!rows.length) {
      host.textContent = 'No activity recorded yet.';
      return;
    }
    const max = Math.max(1, ...rows.map(r => Number(r.count) || 0));
    host.replaceChildren(...rows.sort((a, b) => b.count - a.count).map(row => {
      const item = el('div', { className: 'breakdown-row' });
      const top = el('div', { className: 'breakdown-row-top' }, [
        el('span', { text: pretty(row[labelKey]) }),
        el('strong', { text: String(row.count) })
      ]);
      const progress = el('progress', {
        className: 'breakdown-progress',
        max: 100,
        value: Math.round((row.count / max) * 100),
        'aria-label': `${pretty(row[labelKey])}: ${row.count}`
      });
      item.append(top, progress);
      return item;
    }));
  }

  async function loadAdminOverview() {
    const [d, allReqs] = await Promise.all([
      api('/api/v1/admin/dashboard/overview'),
      api('/api/v1/admin/requests')
    ]);
    cachedRequests = allReqs || [];
    const newLeadCount = cachedRequests.filter(r => r.status === 'NEW').length;
    const set = (id, val) => { if ($(id)) $(id).textContent = val ?? 0; };
    set('#kpiNewLeads', newLeadCount);
    set('#kpiUsers', d.totalUsers);
    set('#kpiRequests', d.totalRequests);
    set('#kpiOpen', d.openRequests);
    set('#kpiCompleted', d.completedRequests);
    set('#kpiViews', d.pageViewsLast30Days);
    set('#kpiVisitors', d.uniqueVisitorsLast30Days);
    set('#kpiEmails', d.emailsSent);
    renderBreakdown('#overviewServiceBreakdown', d.serviceBreakdown || [], 'serviceType');
    const openOnly = cachedRequests.filter(r => !['COMPLETED', 'CANCELLED'].includes(r.status)).slice(0, 15);
    renderAdminRequests(openOnly, '#deskRequestsList', true);
  }

  function openRequestDetailModal(r) {
    const wrap = el('div');
    const meta = el('div', { className: 'modal-meta-box' }, [
      el('div', {}, [el('strong', { text: `${r.contactName}${r.contactEmail ? ` (${r.contactEmail})` : ''}` })]),
      el('div', { className: 'muted', text: [r.contactPhone, r.contactLocation, pretty(r.serviceType), `Priority: ${pretty(r.priority)}`].filter(Boolean).join(' · ') }),
      el('p', { text: r.description })
    ]);
    if (r.detailsJson) {
      meta.append(el('div', { className: 'muted', text: `Additional details: ${r.detailsJson}` }));
    }
    wrap.append(meta);

    const notesBox = el('div', { className: 'request-notes' }, [el('div', { className: 'muted', text: 'Loading notes…' })]);
    wrap.append(el('strong', { text: 'Team notes & customer updates' }), notesBox);

    async function loadNotes() {
      try {
        const list = await api(`/api/v1/admin/requests/${r.id}/notes`);
        if (!list.length) {
          notesBox.replaceChildren(el('div', { className: 'muted', text: 'No notes recorded yet.' }));
          return;
        }
        notesBox.replaceChildren(...list.map(n => el('div', { className: 'request-note-item' }, [
          el('div', { className: 'inline-actions' }, [
            el('span', { className: n.customerVisible ? 'pill pill-brand' : 'pill', text: n.customerVisible ? 'Customer visible' : 'Internal only' }),
            el('span', { className: 'muted', text: new Date(n.createdAt).toLocaleString() })
          ]),
          el('div', { text: n.note })
        ])));
      } catch (err) {
        notesBox.replaceChildren(el('div', { className: 'muted', text: err.message }));
      }
    }
    loadNotes();

    const form = el('form', { className: 'portal-form' });
    const noteArea = el('textarea', { name: 'note', required: true, maxlength: 5000, placeholder: 'Write an update or internal operational note…' });
    const visCheck = el('input', { type: 'checkbox', name: 'customerVisible', checked: true });
    const msgEl = el('div', { className: 'status-msg' });
    form.append(
      el('div', { className: 'field full' }, [el('label', { text: 'Add note' }), noteArea]),
      el('div', { className: 'field full' }, [el('label', {}, [visCheck, ' Visible in customer portal'])]),
      el('div', { className: 'field full inline-actions' }, [
        el('button', { type: 'submit', className: 'primary-btn', text: 'Save note' })
      ])
    );
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      try {
        await api(`/api/v1/admin/requests/${r.id}/notes`, {
          method: 'POST',
          body: JSON.stringify({ note: noteArea.value, customerVisible: visCheck.checked })
        });
        noteArea.value = '';
        msgEl.textContent = 'Note saved.';
        msgEl.className = 'status-msg success';
        await loadNotes();
      } catch (err) {
        msgEl.textContent = err.message;
        msgEl.className = 'status-msg error';
      }
    });
    wrap.append(form, msgEl);
    openModal(r.referenceNo, r.subject, wrap);
  }

  function openEmailModal(r) {
    const form = el('form', { className: 'portal-form' });
    const subj = el('input', { name: 'subject', required: true, maxlength: 240, value: `Update regarding ${r.referenceNo}: ${r.subject}` });
    const body = el('textarea', {
      name: 'body',
      required: true,
      maxlength: 10000,
      value: `Dear ${r.contactName},

We are writing regarding your Varuna request (${r.referenceNo}).



Regards,
Varuna Coordination Desk`
    });
    const msgEl = el('div', { className: 'status-msg' });
    form.append(
      el('div', { className: 'field full modal-meta-box', text: `Recipient: ${r.contactEmail} · Sent from the configured Varuna mailbox.` }),
      el('div', { className: 'field full' }, [el('label', { text: 'Email subject *' }), subj]),
      el('div', { className: 'field full' }, [el('label', { text: 'Message *' }), body]),
      el('div', { className: 'field full inline-actions' }, [
        el('button', { type: 'submit', className: 'primary-btn', text: 'Send email ↗' }),
        el('button', { type: 'button', className: 'secondary-btn', text: 'Cancel' })
      ]),
      msgEl
    );
    form.querySelector('.secondary-btn').addEventListener('click', closeModal);
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      try {
        const res = await api(`/api/v1/admin/requests/${r.id}/email`, {
          method: 'POST',
          body: JSON.stringify({ subject: subj.value, body: body.value })
        });
        msgEl.textContent = res.message || 'Email dispatched.';
        msgEl.className = 'status-msg success';
      } catch (err) {
        msgEl.textContent = err.message;
        msgEl.className = 'status-msg error';
      }
    });
    openModal('OUTGOING MAIL', `Email ${r.contactName}`, form);
  }

  function openAssignModal(r) {
    const form = el('form', { className: 'portal-form' });
    const sel = el('select', { name: 'assignedTo', required: true });
    const staff = cachedUserLookup.filter(u => u.enabled && (u.roles || []).some(role => role !== 'CUSTOMER'));
    staff.forEach(u => {
      const opt = el('option', { value: u.id, text: `${u.fullName} — ${(u.roles || []).join(', ')}` });
      if (r.assignedTo === u.id) opt.selected = true;
      sel.append(opt);
    });
    const prio = el('select', { name: 'priority' });
    ['LOW', 'NORMAL', 'HIGH', 'URGENT'].forEach(p => {
      const opt = el('option', { value: p, text: pretty(p) });
      if (r.priority === p) opt.selected = true;
      prio.append(opt);
    });
    const msgEl = el('div', { className: 'status-msg' });
    form.append(
      el('div', { className: 'field full' }, [el('label', { text: 'Assign staff account' }), sel]),
      el('div', { className: 'field full' }, [el('label', { text: 'Priority' }), prio]),
      el('div', { className: 'field full inline-actions' }, [
        el('button', { type: 'submit', className: 'primary-btn', text: 'Save assignment' }),
        el('button', { type: 'button', className: 'secondary-btn', text: 'Cancel' })
      ]),
      msgEl
    );
    form.querySelector('.secondary-btn').addEventListener('click', closeModal);
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      try {
        await api(`/api/v1/admin/requests/${r.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ assignedTo: sel.value, priority: prio.value })
        });
        closeModal();
        await loadAdminRequests();
      } catch (err) {
        msgEl.textContent = err.message;
        msgEl.className = 'status-msg error';
      }
    });
    openModal(r.referenceNo, 'Assign staff & priority', form);
  }

  function openQuickPunchModal() {
    const form = el('form', { className: 'portal-form' });
    const msgEl = el('div', { className: 'status-msg' });

    const custSel = el('select', { name: 'customerId' });
    custSel.append(el('option', { value: '', text: '— Walk-in / Phone / WhatsApp lead —' }));
    cachedUserLookup.forEach(u => {
      custSel.append(el('option', { value: u.id, text: `${u.fullName} (${u.email})` }));
    });

    const staffSel = el('select', { name: 'assignedTo' });
    staffSel.append(el('option', { value: '', text: '— Unassigned —' }));
    cachedUserLookup
      .filter(u => u.enabled && (u.roles || []).some(r => r !== 'CUSTOMER'))
      .forEach(u => {
        staffSel.append(el('option', { value: u.id, text: `${u.fullName} (${(u.roles || []).join(', ')})` }));
      });

    const fName = el('input', { name: 'contactName', required: true, maxlength: 120, placeholder: 'Customer full name' });
    const fPhone = el('input', { name: 'contactPhone', type: 'tel', required: true, minlength: 6, maxlength: 32, placeholder: '+91 / WhatsApp number *' }); attachPhoneGuard(fPhone);
    const fEmail = el('input', { name: 'contactEmail', type: 'email', maxlength: 160, placeholder: 'Optional email address' });
    const fLoc = el('input', { name: 'contactLocation', maxlength: 160, placeholder: 'City / Country' });
    const fFollowUp = el('input', { name: 'followUpDate', type: 'date' });

    const fType = el('select', { name: 'serviceType', required: true });
    [
      ['FLIGHT_TICKET', 'Flight Ticket'],
      ['PASSPORT_ASSISTANCE', 'Passport Assistance'],
      ['VISA_ASSISTANCE', 'Visa Assistance'],
      ['HOTEL_STAY', 'Hotel / Stay'],
      ['TOUR_PACKAGE', 'Tour / Holiday Package'],
      ['MEDICAL_COORDINATION', 'Medical Coordination'],
      ['SPIRITUAL_YATRA', 'Varuna Yatra (Sacred & Temple Travel)'],
      ['TRAVEL_BOOKING', 'General Travel Planning'],
      ['GROUND_TRANSPORT', 'Cab / Airport Transfer'],
      ['CORPORATE_TRAVEL', 'Corporate Travel'],
      ['SUPPORT_ISSUE', 'Support Issue'],
      ['OTHER', 'Other']
    ].forEach(([val, lbl]) => fType.append(el('option', { value: val, text: lbl })));

    const fPrio = el('select', { name: 'priority' });
    [['NORMAL', 'Normal'], ['HIGH', 'High'], ['URGENT', 'Urgent'], ['LOW', 'Low']]
      .forEach(([val, lbl]) => fPrio.append(el('option', { value: val, text: lbl })));

    const fSubj = el('input', { name: 'subject', required: true, maxlength: 180, placeholder: 'e.g. Delhi–Dubai Return Flight for 2 Adults' });
    const fDesc = el('textarea', { name: 'description', required: true, maxlength: 4000, placeholder: 'Dates, destination, passenger details, budget, next step…' });

    custSel.addEventListener('change', () => {
      const u = cachedUserLookup.find(x => x.id === custSel.value);
      if (!u) return;
      fName.value = u.fullName || '';
      fEmail.value = u.email || '';
      fPhone.value = u.phone || '';
      fLoc.value = [u.city, u.country].filter(Boolean).join(', ');
    });

    form.append(
      el('div', { className: 'field' }, [el('label', { text: 'Existing customer (optional)' }), custSel]),
      el('div', { className: 'field' }, [el('label', { text: 'Assign staff (optional)' }), staffSel]),
      el('div', { className: 'field' }, [el('label', { text: 'Customer name *' }), fName]),
      el('div', { className: 'field' }, [el('label', { text: 'Phone / WhatsApp *' }), fPhone]),
      el('div', { className: 'field' }, [el('label', { text: 'Email (optional)' }), fEmail]),
      el('div', { className: 'field' }, [el('label', { text: 'City / Country' }), fLoc]),
      el('div', { className: 'field' }, [el('label', { text: 'Follow-up reminder date' }), fFollowUp]),
      el('div', { className: 'field' }, [el('label', { text: 'Service type *' }), fType]),
      el('div', { className: 'field' }, [el('label', { text: 'Priority' }), fPrio]),
      el('div', { className: 'field full' }, [el('label', { text: 'Short order title *' }), fSubj]),
      el('div', { className: 'field full' }, [el('label', { text: 'Order / enquiry details *' }), fDesc]),
      el('div', { className: 'field full inline-actions' }, [
        el('button', { type: 'submit', className: 'primary-btn', text: 'Create Order ↗' }),
        el('button', { type: 'button', className: 'secondary-btn', text: 'Cancel' })
      ]),
      msgEl
    );

    form.querySelector('.secondary-btn').addEventListener('click', closeModal);
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (!isValidPhone(fPhone.value, true)) {
        msgEl.textContent = 'Enter a valid phone / WhatsApp number using digits only (7 to 15 digits).';
        msgEl.className = 'status-msg error';
        fPhone.focus();
        return;
      }
      try {
        const created = await api('/api/v1/admin/requests', {
          method: 'POST',
          body: JSON.stringify({
            customerId: custSel.value || null,
            assignedTo: staffSel.value || null,
            contactName: fName.value,
            contactEmail: fEmail.value.trim() || null,
            contactPhone: fPhone.value.trim(),
            contactLocation: fLoc.value || null,
            serviceType: fType.value,
            priority: fPrio.value || 'NORMAL',
            followUpDate: fFollowUp.value || null,
            subject: fSubj.value,
            description: fDesc.value,
            detailsJson: null
          })
        });
        closeModal();
        showToast(`Order punched: ${created.referenceNo}`);
        await Promise.all([loadAdminOverview(), loadAdminRequests()]);
      } catch (err) {
        msgEl.textContent = err.message;
        msgEl.className = 'status-msg error';
      }
    });

    openModal('FAST ORDER PUNCH', 'Punch a New Order / Lead', form);
  }

  async function exportLeadsCsv() {
    let res = await raw('/api/v1/admin/requests/export.csv', { headers: { Accept: 'text/csv, */*' } });
    if (res.status === 401) {
      await refreshAccess();
      res = await raw('/api/v1/admin/requests/export.csv', { headers: { Accept: 'text/csv, */*' } });
    }
    if (!res.ok) throw new Error('Could not export CSV right now.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `varuna-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Leads exported to CSV');
  }

  let adminReqDisplayLimit = 25;

  function renderAdminRequests(items, selector, actions = true, resetLimit = false) {
    const host = $(selector);
    if (!host) return;
    if (resetLimit && selector === '#adminRequestsList') adminReqDisplayLimit = 25;
    if (!items.length) {
      host.innerHTML = '<div class="empty-state">All clear! No open enquiries or matching orders right now.</div>';
      return;
    }
    const isFullList = selector === '#adminRequestsList';
    const visibleItems = isFullList ? items.slice(0, adminReqDisplayLimit) : items;
    const remaining = isFullList ? Math.max(0, items.length - visibleItems.length) : 0;
    const todayStr = new Date().toISOString().slice(0, 10);
    const canDelete = Boolean(currentUser?.roles?.some(r => r === 'ADMIN' || r === 'MANAGER'));

    host.innerHTML = `${isFullList ? `<div class="muted" style="margin-bottom:8px;">Showing ${visibleItems.length} of ${items.length} enquiries &amp; orders</div>` : ''}<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Ref &amp; Date</th><th>Customer &amp; Contact</th><th>Order / Request</th><th>Status &amp; Follow-Up</th>${actions ? '<th>Quick Actions</th>' : ''}</tr></thead><tbody>${visibleItems.map(r => {
      const waHref = buildWhatsAppHref(r.contactPhone, `Hello ${r.contactName}, this is Varuna Travels regarding your request ${r.referenceNo} (${r.subject}).`);
      const telHref = r.contactPhone ? `tel:${esc(String(r.contactPhone).replace(/[^0-9+]/g, ''))}` : '';
      const isDue = r.followUpDate && r.followUpDate <= todayStr && !['COMPLETED', 'CANCELLED'].includes(r.status);
      return `<tr>
        <td><strong>${esc(r.referenceNo)}</strong><br><span class="muted">${new Date(r.createdAt).toLocaleDateString()}</span><br><span class="pill">${esc(pretty(r.priority || 'NORMAL'))}</span></td>
        <td><strong>${esc(r.contactName)}</strong>${r.contactPhone ? `<br><a href="${telHref}">📞 ${esc(r.contactPhone)}</a>` : ''}${r.contactEmail ? `<br><span class="muted">${esc(r.contactEmail)}</span>` : ''}${r.assignedToName ? `<br><small class="muted">Staff: ${esc(r.assignedToName)}</small>` : ''}</td>
        <td><span class="pill pill-brand">${esc(pretty(r.serviceType))}</span><br><strong>${esc(r.subject)}</strong></td>
        <td>
          <select data-auto-status="${esc(r.id)}" aria-label="Change order status">${REQUEST_STATUSES.map(s => `<option ${s === r.status ? 'selected' : ''} value="${s}">${pretty(s)}</option>`).join('')}</select>
          <br><input class="followup-input ${isDue ? 'followup-due' : ''}" type="date" data-follow-up="${esc(r.id)}" value="${esc(r.followUpDate || '')}" title="Next follow-up date (auto-saves)" aria-label="Follow-up date" />
        </td>
        ${actions ? `<td><div class="inline-actions">
          ${waHref ? `<a class="wa-btn" href="${esc(waHref)}" target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>` : ''}
          <button class="secondary-btn" type="button" data-detail-request="${esc(r.id)}">Notes</button>
          <button class="secondary-btn" type="button" data-assign-request="${esc(r.id)}">Assign</button>
          ${r.contactEmail ? `<button class="secondary-btn" type="button" data-email-request="${esc(r.id)}">Email</button>` : ''}
          ${canDelete ? `<button class="danger-btn" type="button" data-delete-request="${esc(r.id)}">Delete</button>` : ''}
        </div></td>` : ''}
      </tr>`;
    }).join('')}</tbody></table></div>${remaining > 0 ? `<div style="display:flex;justify-content:center;margin-top:14px;"><button class="secondary-btn" type="button" id="adminReqMoreBtn">Show More (${remaining} remaining) ↓</button></div>` : ''}`;

    $('#adminReqMoreBtn', host)?.addEventListener('click', () => {
      adminReqDisplayLimit += 25;
      renderAdminRequests(items, selector, actions, false);
    });

    $$('[data-auto-status]', host).forEach(sel => sel.addEventListener('change', async () => {
      const id = sel.dataset.autoStatus;
      const nextStatus = sel.value;
      sel.disabled = true;
      try {
        await api(`/api/v1/admin/requests/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus })
        });
        showToast(`Status updated to ${pretty(nextStatus)}`);
        await Promise.all([loadAdminOverview(), loadAdminRequests()]);
      } catch (e) {
        showToast(e.message, true);
      } finally {
        sel.disabled = false;
      }
    }));

    $$('[data-follow-up]', host).forEach(inp => inp.addEventListener('change', async () => {
      const id = inp.dataset.followUp;
      const val = inp.value;
      try {
        await api(`/api/v1/admin/requests/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(val ? { followUpDate: val } : { clearFollowUpDate: true })
        });
        showToast(val ? `Follow-up set for ${val}` : 'Follow-up date cleared');
        await Promise.all([loadAdminOverview(), loadAdminRequests()]);
      } catch (e) {
        showToast(e.message, true);
      }
    }));

    if (actions) {
      $$('[data-detail-request]', host).forEach(b => b.addEventListener('click', () => {
        const req = items.find(x => x.id === b.dataset.detailRequest);
        if (req) openRequestDetailModal(req);
      }));
      $$('[data-assign-request]', host).forEach(b => b.addEventListener('click', () => {
        const req = items.find(x => x.id === b.dataset.assignRequest);
        if (req) openAssignModal(req);
      }));
      $$('[data-email-request]', host).forEach(b => b.addEventListener('click', () => {
        const req = items.find(x => x.id === b.dataset.emailRequest);
        if (req) openEmailModal(req);
      }));
      $$('[data-delete-request]', host).forEach(b => b.addEventListener('click', async () => {
        const req = items.find(x => x.id === b.dataset.deleteRequest);
        if (!req || !confirm(`Permanently delete ${req.referenceNo} (${req.contactName})?`)) return;
        try {
          await api(`/api/v1/admin/requests/${req.id}`, { method: 'DELETE' });
          showToast(`Deleted ${req.referenceNo}`);
          await Promise.all([loadAdminOverview(), loadAdminRequests()]);
        } catch (e) {
          showToast(e.message, true);
        }
      }));
    }
  }

  function renderStatusChips() {
    const host = $('#reqStatusChips');
    if (!host) return;
    const stages = [
      ['', 'All'],
      ['NEW', 'New'],
      ['UNDER_REVIEW', 'Under Review'],
      ['QUOTE_SENT', 'Quote Sent'],
      ['CONFIRMED', 'Confirmed'],
      ['IN_PROGRESS', 'In Progress'],
      ['COMPLETED', 'Completed'],
      ['CANCELLED', 'Cancelled']
    ];
    host.replaceChildren(...stages.map(([val, lbl]) => {
      const count = val ? cachedRequests.filter(r => r.status === val).length : cachedRequests.length;
      const btn = el('button', {
        type: 'button',
        className: activeStatusFilter === val ? 'filter-chip is-active' : 'filter-chip',
        text: `${lbl} (${count})`
      });
      btn.addEventListener('click', () => {
        activeStatusFilter = val;
        renderStatusChips();
        applyRequestFilters();
      });
      return btn;
    }));
  }

  function applyRequestFilters() {
    const q = ($('#reqSearchInput')?.value || '').trim().toLowerCase();
    const filtered = cachedRequests.filter(r => {
      if (activeStatusFilter && r.status !== activeStatusFilter) return false;
      if (!q) return true;
      return `${r.referenceNo} ${r.contactName} ${r.contactEmail} ${r.contactPhone || ''} ${r.subject} ${r.serviceType}`.toLowerCase().includes(q);
    });
    renderAdminRequests(filtered, '#adminRequestsList', true, true);
  }

  async function loadAdminRequests() {
    await refreshUserLookup();
    cachedRequests = await api('/api/v1/admin/requests');
    renderStatusChips();
    applyRequestFilters();
  }

  function openEditUserModal(u) {
    const form = el('form', { className: 'portal-form' });
    const fName = el('input', { name: 'fullName', required: true, maxlength: 120, value: u.fullName || '' });
    const fPhone = el('input', { name: 'phone', type: 'tel', maxlength: 32, value: u.phone || '' }); attachPhoneGuard(fPhone);
    const fCity = el('input', { name: 'city', maxlength: 100, value: u.city || '' });
    const fCountry = el('input', { name: 'country', maxlength: 100, value: u.country || '' });
    const fDob = el('input', { name: 'dateOfBirth', type: 'date', value: u.dateOfBirth || '' });
    const msgEl = el('div', { className: 'status-msg' });
    form.append(
      el('div', { className: 'field full modal-meta-box', text: `Account email: ${u.email}` }),
      el('div', { className: 'field' }, [el('label', { text: 'Full name *' }), fName]),
      el('div', { className: 'field' }, [el('label', { text: 'Phone / WhatsApp' }), fPhone]),
      el('div', { className: 'field' }, [el('label', { text: 'City' }), fCity]),
      el('div', { className: 'field' }, [el('label', { text: 'Country' }), fCountry]),
      el('div', { className: 'field full' }, [el('label', { text: 'Date of birth' }), fDob]),
      el('div', { className: 'field full inline-actions' }, [
        el('button', { type: 'submit', className: 'primary-btn', text: 'Save profile' }),
        el('button', { type: 'button', className: 'secondary-btn', text: 'Cancel' })
      ]),
      msgEl
    );
    form.querySelector('.secondary-btn').addEventListener('click', closeModal);
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      try {
        await api(`/api/v1/admin/users/${u.id}/profile`, {
          method: 'PUT',
          body: JSON.stringify({
            fullName: fName.value,
            phone: fPhone.value,
            city: fCity.value,
            country: fCountry.value,
            dateOfBirth: fDob.value || null
          })
        });
        closeModal();
        await loadUsers();
      } catch (err) {
        msgEl.textContent = err.message;
        msgEl.className = 'status-msg error';
      }
    });
    openModal('USER PROFILE', `Edit ${u.fullName}`, form);
  }

  function openDeleteUserModal(u) {
    const wrap = el('div', { className: 'portal-form' });
    const msgEl = el('div', { className: 'status-msg' });
    const delBtn = el('button', { type: 'button', className: 'danger-btn', text: 'Delete Account Permanently' });
    const cancelBtn = el('button', { type: 'button', className: 'secondary-btn', text: 'Cancel' });

    wrap.append(
      el('div', { className: 'field full modal-meta-box' }, [
        el('strong', { text: `${u.fullName} (${u.email})` }),
        el('div', { className: 'muted', text: `Role: ${(u.roles || []).map(pretty).join(', ') || 'Staff'}` }),
        el('p', { text: 'Tip: For former employees who handled past orders, unchecking "Enabled" is preferred. Deleting permanently removes this login account while keeping historical leads, notes, and audit logs intact.' })
      ]),
      el('div', { className: 'field full inline-actions' }, [delBtn, cancelBtn]),
      msgEl
    );

    cancelBtn.addEventListener('click', closeModal);
    delBtn.addEventListener('click', async () => {
      delBtn.disabled = true;
      delBtn.textContent = 'Deleting…';
      try {
        await api(`/api/v1/admin/users/${u.id}`, { method: 'DELETE' });
        closeModal();
        showToast(`Deleted account ${u.email}`);
        await loadUsers();
      } catch (err) {
        msgEl.textContent = err.message || 'Could not delete account.';
        msgEl.className = 'status-msg error';
        delBtn.disabled = false;
        delBtn.textContent = 'Delete Account Permanently';
      }
    });

    openModal('DELETE ACCOUNT', `Delete ${u.fullName}?`, wrap);
  }

  function renderUsers(users) {
    const host = $('#usersList');
    if (!host) return;
    if (!users.length) {
      host.innerHTML = '<div class="empty-state">No matching user accounts found.</div>';
      return;
    }
    host.innerHTML = `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Name / Email</th><th>Details (Phone · DOB)</th><th>Role</th><th>Enabled</th><th>Actions</th></tr></thead><tbody>${users.map(u => {
      const isSelf = currentUser && currentUser.id === u.id;
      return `<tr>
        <td><strong>${esc(u.fullName)}</strong>${isSelf ? ' <span class="pill pill-brand">You</span>' : ''}<br><span class="muted">${esc(u.email)}</span></td>
        <td>${esc(u.phone || '—')}<br><span class="muted">${u.dateOfBirth ? `DOB: ${esc(u.dateOfBirth)}` : 'No DOB'} ${u.city ? `· ${esc(u.city)}` : ''}</span></td>
        <td><select data-role-for="${esc(u.id)}" aria-label="Role" ${isSelf ? 'disabled' : ''}>${['CUSTOMER', 'STAFF', 'MANAGER', 'MEDICAL_COORDINATOR', 'ADMIN'].map(r => `<option value="${r}" ${(u.roles || []).includes(r) ? 'selected' : ''}>${pretty(r)}</option>`).join('')}</select></td>
        <td><input type="checkbox" data-enabled-for="${esc(u.id)}" ${u.enabled ? 'checked' : ''} ${isSelf ? 'disabled' : ''} aria-label="Account enabled" /></td>
        <td><div class="inline-actions">
          ${isSelf ? '' : `<button class="secondary-btn" type="button" data-save-user="${esc(u.id)}">Save access</button>`}
          <button class="secondary-btn" type="button" data-edit-user="${esc(u.id)}">Edit profile</button>
          ${isSelf ? '' : `<button class="danger-btn" type="button" data-delete-user="${esc(u.id)}">Delete</button>`}
        </div></td>
      </tr>`;
    }).join('')}</tbody></table></div>`;

    $$('[data-save-user]', host).forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.saveUser;
      const role = $(`[data-role-for="${id}"]`, host).value;
      const enabled = $(`[data-enabled-for="${id}"]`, host).checked;
      try {
        await api(`/api/v1/admin/users/${id}/access`, { method: 'PATCH', body: JSON.stringify({ roles: [role], enabled }) });
        await loadUsers();
        showToast('User access updated');
      } catch (e) {
        showToast(e.message, true);
      }
    }));

    $$('[data-edit-user]', host).forEach(b => b.addEventListener('click', () => {
      const u = users.find(x => x.id === b.dataset.editUser);
      if (u) openEditUserModal(u);
    }));

    $$('[data-delete-user]', host).forEach(b => b.addEventListener('click', () => {
      const u = users.find(x => x.id === b.dataset.deleteUser);
      if (u) openDeleteUserModal(u);
    }));
  }

  async function loadUsers() {
    const q = ($('#userSearchInput')?.value || '').trim();
    const qs = q ? `?q=${encodeURIComponent(q)}` : '';
    renderUsers(await api(`/api/v1/admin/users${qs}`));
    await refreshUserLookup();
  }

  function renderNavigation(items) {
    const host = $('#navigationList');
    host.innerHTML = items.map(n => `<article class="request-card">
      <div class="portal-form">
        <div class="field"><label>Menu label</label><input data-nav-label="${esc(n.id)}" value="${esc(n.label)}" /></div>
        <div class="field"><label>Friendly subtitle (shown in Directory menu)</label><input data-nav-desc="${esc(n.id)}" value="${esc(n.description || '')}" placeholder="Short customer-friendly description" /></div>
        <div class="field"><label>Target link / path</label><input data-nav-href="${esc(n.id)}" value="${esc(n.href)}" /></div>
        <div class="field"><label>Sort order</label><input data-nav-order="${esc(n.id)}" type="number" value="${n.sortOrder}" /></div>
        <div class="field full inline-actions">
          <label><input data-nav-visible="${esc(n.id)}" type="checkbox" ${n.visible ? 'checked' : ''} /> Visible</label>
          <label><input data-nav-external="${esc(n.id)}" type="checkbox" ${n.external ? 'checked' : ''} /> External link</label>
        </div>
      </div>
      <div class="inline-actions">
        <button class="secondary-btn" type="button" data-save-nav="${esc(n.id)}">Save changes</button>
        <button class="danger-btn" type="button" data-delete-nav="${esc(n.id)}">Remove</button>
      </div>
    </article>`).join('') || '<div class="empty-state">No navigation items configured.</div>';

    $$('[data-save-nav]', host).forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.saveNav;
      try {
        await api(`/api/v1/admin/cms/navigation/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            label: $(`[data-nav-label="${id}"]`, host).value,
            description: $(`[data-nav-desc="${id}"]`, host).value,
            href: $(`[data-nav-href="${id}"]`, host).value,
            sortOrder: Number($(`[data-nav-order="${id}"]`, host).value),
            visible: $(`[data-nav-visible="${id}"]`, host).checked,
            external: $(`[data-nav-external="${id}"]`, host).checked
          })
        });
        await loadNavigation();
        status('navStatus', 'Navigation item saved to PostgreSQL.', true);
      } catch (e) {
        status('navStatus', e.message, false);
      }
    }));

    $$('[data-delete-nav]', host).forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Remove this link from the public website navigation?')) return;
      try {
        await api(`/api/v1/admin/cms/navigation/${b.dataset.deleteNav}`, { method: 'DELETE' });
        await loadNavigation();
        status('navStatus', 'Navigation item removed.', true);
      } catch (e) {
        status('navStatus', e.message, false);
      }
    }));
  }

  async function loadNavigation() {
    renderNavigation(await api('/api/v1/admin/cms/navigation'));
  }

  function renderPages(items) {
    const host = $('#pagesList');
    host.innerHTML = items.map(p => `<article class="request-card">
      <header>
        <div>
          <strong>${esc(p.title)}</strong>
          <div class="muted">cms-page.html?slug=${esc(p.slug)} · ${p.published ? 'Published' : 'Draft'}</div>
        </div>
        <div class="inline-actions">
          ${p.published ? `<a class="secondary-btn" href="../cms-page.html?slug=${encodeURIComponent(p.slug)}" target="_blank" rel="noopener noreferrer">View live ↗</a>` : ''}
          <button class="secondary-btn" type="button" data-edit-page="${esc(p.id)}">Edit</button>
          <button class="danger-btn" type="button" data-delete-page="${esc(p.id)}">Delete</button>
        </div>
      </header>
      <p class="muted">${esc(p.excerpt || '')}</p>
    </article>`).join('') || '<div class="empty-state">No CMS pages yet. Create one below.</div>';

    $$('[data-edit-page]', host).forEach(b => b.addEventListener('click', () => {
      const p = items.find(x => x.id === b.dataset.editPage);
      const f = $('#pageForm');
      if (!p || !f) return;
      Object.entries({
        id: p.id, slug: p.slug, title: p.title, excerpt: p.excerpt,
        contentMarkdown: p.contentMarkdown, seoTitle: p.seoTitle, seoDescription: p.seoDescription
      }).forEach(([k, v]) => { if (f.elements[k]) f.elements[k].value = v || ''; });
      f.elements.published.checked = Boolean(p.published);
      f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));

    $$('[data-delete-page]', host).forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Permanently delete this CMS page?')) return;
      try {
        await api(`/api/v1/admin/cms/pages/${b.dataset.deletePage}`, { method: 'DELETE' });
        await loadPages();
        status('pageStatus', 'CMS page deleted.', true);
      } catch (e) {
        status('pageStatus', e.message, false);
      }
    }));
  }

  async function loadPages() {
    renderPages(await api('/api/v1/admin/cms/pages'));
  }

  function openEditDirectoryModal(d) {
    const form = el('form', { className: 'portal-form' });
    const msgEl = el('div', { className: 'status-msg' });

    if (currentDirectoryTab === 'hospitals') {
      const name = el('input', { required: true, maxlength: 180, value: d.name || '' });
      const address = el('input', { maxlength: 350, value: d.address || '', placeholder: 'Street address' });
      const city = el('input', { required: true, maxlength: 100, value: d.city || '' });
      const state = el('input', { maxlength: 100, value: d.state || '' });
      const since = el('input', { type: 'number', min: 1800, max: 2030, value: d.establishedYear ?? '' });
      const beds = el('input', { type: 'number', min: 1, max: 20000, value: d.bedCount ?? '' });
      const accr = el('input', { maxlength: 300, value: d.accreditation || '' });
      const specs = el('input', { maxlength: 500, value: d.specialitiesSummary || '' });
      const phone = el('input', { type: 'tel', maxlength: 40, value: d.phone || '' }); attachPhoneGuard(phone);
      const webUrl = el('input', { type: 'url', maxlength: 500, value: d.websiteUrl || '' });
      const imgUrl = el('input', { maxlength: 500, value: d.imageUrl || '' });
      const fileInput = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
      const preview = el('img', { className: 'dir-upload-preview', alt: 'Hospital photo' });
      if (d.imageUrl) { preview.src = resolveMediaUrl(d.imageUrl); preview.hidden = false; } else { preview.hidden = true; }
      const upStatus = el('span', { className: 'muted dir-upload-status', text: 'Upload new JPG/PNG/WebP photo (optional)' });
      let hospUploadPromise = null;
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        if (!file) return;
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        setUploadStatus(upStatus, 'Uploading photo…', '');
        hospUploadPromise = (async () => {
          try {
            const uploadedUrl = await uploadDirectoryPhoto(file);
            imgUrl.value = uploadedUrl;
            preview.src = resolveMediaUrl(uploadedUrl);
            preview.hidden = false;
            setUploadStatus(upStatus, 'Photo uploaded & ready! Click Save hospital.', 'success');
          } catch (err) {
            setUploadStatus(upStatus, err.message || 'Photo upload failed.', 'error');
            throw err;
          } finally {
            if (submitBtn) submitBtn.disabled = false;
            hospUploadPromise = null;
          }
        })();
        hospUploadPromise.catch(() => {});
      });

      const overview = el('textarea', { maxlength: 5000, value: d.overview || '' });
      const intl = el('input', { type: 'checkbox', checked: d.internationalPatientDesk });
      const perm = el('input', { type: 'checkbox', checked: d.permissionToPublish });
      const pub = el('input', { type: 'checkbox', checked: d.published });

      form.append(
        el('div', { className: 'field' }, [el('label', { text: 'Hospital name *' }), name]),
        el('div', { className: 'field' }, [el('label', { text: 'City *' }), city]),
        el('div', { className: 'field full' }, [el('label', { text: 'Street address' }), address]),
        el('div', { className: 'field' }, [el('label', { text: 'State' }), state]),
        el('div', { className: 'field' }, [el('label', { text: 'Since / Est. year' }), since]),
        el('div', { className: 'field' }, [el('label', { text: 'Beds' }), beds]),
        el('div', { className: 'field' }, [el('label', { text: 'Accreditation' }), accr]),
        el('div', { className: 'field full' }, [el('label', { text: 'Key specialities' }), specs]),
        el('div', { className: 'field' }, [el('label', { text: 'Public phone' }), phone]),
        el('div', { className: 'field' }, [el('label', { text: 'Website URL (HTTPS)' }), webUrl]),
        el('div', { className: 'field full' }, [el('label', { text: 'Upload hospital photo' }), el('div', { className: 'dir-upload-box' }, [preview, fileInput, upStatus])]),
        el('div', { className: 'field full' }, [el('label', { text: 'Photo URL' }), imgUrl]),
        el('div', { className: 'field full' }, [el('label', { text: 'Overview' }), overview]),
        el('div', { className: 'field full inline-actions' }, [
          el('label', {}, [intl, ' Int’l patient desk']),
          el('label', {}, [perm, ' Permission recorded']),
          el('label', {}, [pub, ' Published publicly'])
        ]),
        el('div', { className: 'field full inline-actions' }, [
          el('button', { type: 'submit', className: 'primary-btn', text: 'Save hospital' }),
          el('button', { type: 'button', className: 'secondary-btn', text: 'Cancel' })
        ]),
        msgEl
      );
      form.querySelector('.secondary-btn').addEventListener('click', closeModal);
      form.addEventListener('submit', async ev => {
        ev.preventDefault();
        if (!isValidPhone(phone.value, false)) {
          msgEl.textContent = 'Public phone must contain digits only (7 to 15 digits).';
          msgEl.className = 'status-msg error';
          phone.focus();
          return;
        }
        try {
          if (hospUploadPromise) await hospUploadPromise;
          await api(`/api/v1/admin/hospitals/${d.id}`, {
            method: 'PUT',
            body: JSON.stringify({
              name: name.value, address: address.value, city: city.value, state: state.value,
              country: d.country || 'India',
              establishedYear: since.value ? Number(since.value) : null,
              bedCount: beds.value ? Number(beds.value) : null,
              phone: phone.value.trim() || null, imageUrl: imgUrl.value.trim() || null, specialitiesSummary: specs.value.trim() || null,
              overview: overview.value, websiteUrl: webUrl.value, publicContactEmail: d.publicContactEmail,
              accreditation: accr.value, internationalPatientDesk: intl.checked,
              partnershipStatus: d.partnershipStatus || 'PARTNER',
              permissionToPublish: perm.checked, published: pub.checked
            })
          });
          closeModal();
          await loadDirectory();
        } catch (err) {
          msgEl.textContent = err.message;
          msgEl.className = 'status-msg error';
        }
      });
      openModal('HOSPITAL', `Edit ${d.name}`, form);
      return;
    }

    if (currentDirectoryTab === 'doctors') {
      const fullName = el('input', { required: true, maxlength: 180, value: d.fullName || '' });
      const qual = el('input', { maxlength: 500, value: d.qualifications || '' });
      const exp = el('input', { type: 'number', min: 0, max: 70, value: d.experienceYears ?? '' });
      const lang = el('input', { maxlength: 300, value: d.languages || '' });
      const specSel = el('select');
      specSel.append(el('option', { value: '', text: '— Select speciality —' }));
      cachedSpecialties.forEach(s => {
        const o = el('option', { value: s.id, text: s.name });
        if (d.specialtyId === s.id) o.selected = true;
        specSel.append(o);
      });
      specSel.append(el('option', { value: '__CUSTOM__', text: '+ Add Custom Speciality…' }));
      const customSpecInput = el('input', { maxlength: 120, placeholder: 'Enter custom speciality name' });
      const customSpecField = el('div', { className: 'field full hidden' }, [el('label', { text: 'Custom speciality name *' }), customSpecInput]);
      specSel.addEventListener('change', () => {
        const isCustom = specSel.value === '__CUSTOM__';
        customSpecField.classList.toggle('hidden', !isCustom);
        customSpecInput.required = isCustom;
      });

      const hospSel = el('select');
      hospSel.append(el('option', { value: '', text: '— Select hospital —' }));
      cachedHospitals.forEach(h => {
        const o = el('option', { value: h.id, text: `${h.name} (${h.city})` });
        if (d.hospitalId === h.id) o.selected = true;
        hospSel.append(o);
      });

      const ver = el('select');
      ['VERIFIED', 'PENDING', 'UNVERIFIED'].forEach(v => {
        const o = el('option', { value: v, text: pretty(v) });
        if (d.verificationStatus === v) o.selected = true;
        ver.append(o);
      });

      const imgUrl = el('input', { maxlength: 500, value: d.imageUrl || '' });
      const fileInput = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
      const preview = el('img', { className: 'dir-upload-preview', alt: 'Doctor photo' });
      if (d.imageUrl) { preview.src = resolveMediaUrl(d.imageUrl); preview.hidden = false; } else { preview.hidden = true; }
      const upStatus = el('span', { className: 'muted dir-upload-status', text: 'Upload new JPG/PNG/WebP photo (optional)' });
      let docUploadPromise = null;
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        if (!file) return;
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        setUploadStatus(upStatus, 'Uploading photo…', '');
        docUploadPromise = (async () => {
          try {
            const uploadedUrl = await uploadDirectoryPhoto(file);
            imgUrl.value = uploadedUrl;
            preview.src = resolveMediaUrl(uploadedUrl);
            preview.hidden = false;
            setUploadStatus(upStatus, 'Photo uploaded & ready! Click Save doctor.', 'success');
          } catch (err) {
            setUploadStatus(upStatus, err.message || 'Photo upload failed.', 'error');
            throw err;
          } finally {
            if (submitBtn) submitBtn.disabled = false;
            docUploadPromise = null;
          }
        })();
        docUploadPromise.catch(() => {});
      });

      const bio = el('textarea', { maxlength: 5000, value: d.biography || '' });
      const perm = el('input', { type: 'checkbox', checked: d.permissionToPublish });
      const pub = el('input', { type: 'checkbox', checked: d.published });

      form.append(
        el('div', { className: 'field' }, [el('label', { text: 'Full name *' }), fullName]),
        el('div', { className: 'field' }, [el('label', { text: 'Speciality' }), specSel]),
        customSpecField,
        el('div', { className: 'field' }, [el('label', { text: 'Affiliated hospital' }), hospSel]),
        el('div', { className: 'field' }, [el('label', { text: 'Verification status' }), ver]),
        el('div', { className: 'field' }, [el('label', { text: 'Qualifications' }), qual]),
        el('div', { className: 'field' }, [el('label', { text: 'Experience (years)' }), exp]),
        el('div', { className: 'field full' }, [el('label', { text: 'Languages spoken' }), lang]),
        el('div', { className: 'field full' }, [el('label', { text: 'Upload doctor photo' }), el('div', { className: 'dir-upload-box' }, [preview, fileInput, upStatus])]),
        el('div', { className: 'field full' }, [el('label', { text: 'Photo URL' }), imgUrl]),
        el('div', { className: 'field full' }, [el('label', { text: 'Biography' }), bio]),
        el('div', { className: 'field full inline-actions' }, [
          el('label', {}, [perm, ' Written permission recorded']),
          el('label', {}, [pub, ' Published publicly'])
        ]),
        el('div', { className: 'field full inline-actions' }, [
          el('button', { type: 'submit', className: 'primary-btn', text: 'Save doctor' }),
          el('button', { type: 'button', className: 'secondary-btn', text: 'Cancel' })
        ]),
        msgEl
      );
      form.querySelector('.secondary-btn').addEventListener('click', closeModal);
      form.addEventListener('submit', async ev => {
        ev.preventDefault();
        const isCustom = specSel.value === '__CUSTOM__';
        try {
          if (docUploadPromise) await docUploadPromise;
          await api(`/api/v1/admin/doctors/${d.id}`, {
            method: 'PUT',
            body: JSON.stringify({
              fullName: fullName.value, qualifications: qual.value,
              specialtyId: isCustom ? null : (specSel.value || null),
              customSpecialtyName: isCustom ? customSpecInput.value : null,
              hospitalId: hospSel.value || null, registrationNumber: d.registrationNumber,
              experienceYears: exp.value ? Number(exp.value) : null, languages: lang.value,
              officialProfileUrl: d.officialProfileUrl, imageUrl: imgUrl.value.trim() || null,
              biography: bio.value, verificationStatus: ver.value,
              permissionToPublish: perm.checked, published: pub.checked
            })
          });
          closeModal();
          await loadDirectory();
        } catch (err) {
          msgEl.textContent = err.message;
          msgEl.className = 'status-msg error';
        }
      });
      openModal('DOCTOR', `Edit ${d.fullName}`, form);
      return;
    }

    const name = el('input', { required: true, maxlength: 120, value: d.name || '' });
    const desc = el('textarea', { maxlength: 3000, value: d.description || '' });
    const active = el('input', { type: 'checkbox', checked: d.active });
    form.append(
      el('div', { className: 'field full' }, [el('label', { text: 'Speciality name *' }), name]),
      el('div', { className: 'field full' }, [el('label', { text: 'Description' }), desc]),
      el('div', { className: 'field full' }, [el('label', {}, [active, ' Active on public directory'])]),
      el('div', { className: 'field full inline-actions' }, [
        el('button', { type: 'submit', className: 'primary-btn', text: 'Save speciality' }),
        el('button', { type: 'button', className: 'secondary-btn', text: 'Cancel' })
      ]),
      msgEl
    );
    form.querySelector('.secondary-btn').addEventListener('click', closeModal);
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const slug = name.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      try {
        await api(`/api/v1/admin/specialties/${d.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: name.value, slug, description: desc.value, active: active.checked, displayOrder: d.displayOrder || 0 })
        });
        closeModal();
        await loadDirectory();
      } catch (err) {
        msgEl.textContent = err.message;
        msgEl.className = 'status-msg error';
      }
    });
    openModal('SPECIALITY', `Edit ${d.name}`, form);
  }

  let cachedAdminDirectoryData = [];
  let adminDirectoryEndpoint = '/api/v1/admin/hospitals';
  let adminDirectoryLimit = 20;

  function renderAdminDirectoryTable() {
    const host = $('#directoryList');
    if (!host) return;
    const q = ($('#dirSearchInput')?.value || '').trim().toLowerCase();
    const filtered = cachedAdminDirectoryData.filter(d => {
      if (!q) return true;
      return `${d.name || ''} ${d.fullName || ''} ${d.city || ''} ${d.state || ''} ${d.specialty || ''} ${d.hospital || ''} ${d.accreditation || ''}`.toLowerCase().includes(q);
    });
    if (!filtered.length) {
      host.innerHTML = `<div class="empty-state">${q ? 'No matching directory records found.' : 'No records yet. Add one using the simple form below.'}</div>`;
      return;
    }
    const visible = filtered.slice(0, adminDirectoryLimit);
    const remaining = filtered.length - visible.length;

    host.innerHTML = `<div class="muted" style="margin-bottom:8px;">Showing ${visible.length} of ${filtered.length} records</div>
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Details</th><th>Visibility</th><th>Actions</th></tr></thead><tbody>${visible.map(d => {
      const thumb = d.imageUrl ? `<img class="dir-table-thumb" src="${esc(resolveMediaUrl(d.imageUrl))}" alt="" loading="lazy" onerror="this.style.display='none'">` : '';
      const details = currentDirectoryTab === 'hospitals'
        ? [d.address, d.city, d.establishedYear ? `Since ${d.establishedYear}` : '', d.bedCount ? `${d.bedCount} beds` : '', d.accreditation].filter(Boolean).join(' · ')
        : [d.specialty, d.hospital, d.qualifications, d.experienceYears != null ? `${d.experienceYears} yrs` : '', d.description].filter(Boolean).slice(0, 4).join(' · ');
      return `<tr>
        <td><div class="dir-row-title">${thumb}<strong>${esc(d.name || d.fullName)}</strong></div></td>
        <td>${esc(details)}</td>
        <td><span class="pill">${esc(d.published === undefined ? (d.active ? 'Active' : 'Inactive') : (d.published ? 'Published' : 'Draft'))}</span></td>
        <td><div class="inline-actions">
          <button class="secondary-btn" type="button" data-edit-directory="${esc(d.id)}">Edit</button>
          <button class="danger-btn" type="button" data-delete-directory="${esc(d.id)}">Remove</button>
        </div></td>
      </tr>`;
    }).join('')}</tbody></table></div>
    ${remaining > 0 ? `<div style="display:flex;justify-content:center;margin-top:14px;"><button class="secondary-btn" type="button" id="adminDirMoreBtn">Show More (${remaining} remaining) ↓</button></div>` : ''}`;

    $('#adminDirMoreBtn', host)?.addEventListener('click', () => {
      adminDirectoryLimit += 20;
      renderAdminDirectoryTable();
    });

    $$('[data-edit-directory]', host).forEach(b => b.addEventListener('click', () => {
      const d = cachedAdminDirectoryData.find(x => x.id === b.dataset.editDirectory);
      if (d) openEditDirectoryModal(d);
    }));

    $$('[data-delete-directory]', host).forEach(b => b.addEventListener('click', async () => {
      const d = cachedAdminDirectoryData.find(x => x.id === b.dataset.deleteDirectory);
      if (!d || !confirm(`Remove ${d.name || d.fullName}?`)) return;
      try {
        await api(`${adminDirectoryEndpoint}/${d.id}`, { method: 'DELETE' });
        await loadDirectory();
        showToast('Record removed');
      } catch (e) {
        showToast(e.message, true);
      }
    }));
  }

  async function loadDirectory() {
    $$('[data-directory-tab]').forEach(b => b.classList.toggle('is-active', b.dataset.directoryTab === currentDirectoryTab));
    await refreshDirectorySelects();
    adminDirectoryEndpoint = {
      hospitals: '/api/v1/admin/hospitals',
      doctors: '/api/v1/admin/doctors',
      specialties: '/api/v1/admin/specialties'
    }[currentDirectoryTab];
    cachedAdminDirectoryData = await api(adminDirectoryEndpoint);
    adminDirectoryLimit = 20;
    renderAdminDirectoryTable();
  }

  async function loadEmails() {
    const items = await api('/api/v1/admin/emails');
    $('#emailsList').innerHTML = items.length
      ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Recipient</th><th>Subject</th><th>Status</th><th>Date</th></tr></thead><tbody>${items.map(e => `<tr><td>${esc(e.recipient)}</td><td>${esc(e.subject)}</td><td><span class="pill">${esc(e.status)}</span></td><td>${new Date(e.sentAt).toLocaleString()}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty-state">No outgoing email has been recorded yet.</div>';
  }

  function renderAudit(items, target = '#auditList') {
    const host = $(target);
    if (!host) return;
    host.innerHTML = items.length
      ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>When</th><th>Action</th><th>Record</th><th>Details</th></tr></thead><tbody>${items.map(a => `<tr><td>${new Date(a.createdAt).toLocaleString()}</td><td><span class="pill">${esc(pretty(a.action))}</span></td><td>${esc(a.entityType)}<br><small class="muted">${esc(a.entityId || '')}</small></td><td>${esc(a.details || '')}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty-state">No activity has been recorded yet.</div>';
  }

  async function loadAudit() {
    renderAudit(await api('/api/v1/admin/audit'));
  }

  function initAdminForms() {
    initPortalPhoneGuards();
    // Auto-fill customer contact fields when selecting an existing customer in "Punch Request"
    $('#staffReqCustomerSelect')?.addEventListener('change', e => {
      const u = cachedUserLookup.find(x => x.id === e.target.value);
      if (!u) return;
      const form = $('#staffRequestForm');
      if (!form) return;
      form.elements.contactName.value = u.fullName || '';
      form.elements.contactEmail.value = u.email || '';
      form.elements.contactPhone.value = u.phone || '';
      form.elements.contactLocation.value = [u.city, u.country].filter(Boolean).join(', ');
    });

    $('#reqSearchInput')?.addEventListener('input', applyRequestFilters);
    $('#dirSearchInput')?.addEventListener('input', () => {
      adminDirectoryLimit = 20;
      renderAdminDirectoryTable();
    });
    $('#reqStatusFilter')?.addEventListener('change', applyRequestFilters);

    $('#staffRequestForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const f = new FormData(form);
      const body = Object.fromEntries(f.entries());
      body.customerId = body.customerId || null;
      body.assignedTo = body.assignedTo || null;
      body.priority = body.priority || 'NORMAL';
      try {
        const r = await api('/api/v1/admin/requests', { method: 'POST', body: JSON.stringify(body) });
        status('staffRequestStatus', `Created request ${r.referenceNo}.`, true);
        form.reset();
        await loadAdminRequests();
      } catch (err) {
        status('staffRequestStatus', err.message, false);
      }
    });

    $('#adminCreateUserForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const f = new FormData(form);
      const body = {
        fullName: f.get('fullName'),
        email: f.get('email'),
        password: f.get('password'),
        role: f.get('role') || 'CUSTOMER',
        phone: f.get('phone') || null,
        city: f.get('city') || null,
        country: f.get('country') || null,
        dateOfBirth: f.get('dateOfBirth') || null
      };
      try {
        const u = await api('/api/v1/admin/users', { method: 'POST', body: JSON.stringify(body) });
        status('adminCreateUserStatus', `Account created for ${u.fullName} (${u.email}).`, true);
        form.reset();
        await loadUsers();
      } catch (err) {
        status('adminCreateUserStatus', err.message, false);
      }
    });

    $('#navForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const f = new FormData(form);
      const body = {
        key: f.get('key'),
        label: f.get('label'),
        description: f.get('description') || '',
        href: f.get('href'),
        sortOrder: Number(f.get('sortOrder') || 0),
        visible: f.get('visible') === 'on',
        external: f.get('external') === 'on'
      };
      try {
        await api('/api/v1/admin/cms/navigation', { method: 'POST', body: JSON.stringify(body) });
        form.reset();
        status('navStatus', 'Navigation link added.', true);
        await loadNavigation();
      } catch (err) {
        status('navStatus', err.message, false);
      }
    });

    $('#pageForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const f = new FormData(form);
      const id = f.get('id');
      const body = {
        slug: f.get('slug'),
        title: f.get('title'),
        excerpt: f.get('excerpt'),
        contentMarkdown: f.get('contentMarkdown'),
        seoTitle: f.get('seoTitle'),
        seoDescription: f.get('seoDescription'),
        published: f.get('published') === 'on'
      };
      try {
        await api(id ? `/api/v1/admin/cms/pages/${id}` : '/api/v1/admin/cms/pages', {
          method: id ? 'PUT' : 'POST',
          body: JSON.stringify(body)
        });
        status('pageStatus', 'CMS page saved.', true);
        form.reset();
        if (form.elements.id) form.elements.id.value = '';
        await loadPages();
      } catch (err) {
        status('pageStatus', err.message, false);
      }
    });

    $('#pageForm')?.addEventListener('reset', e => {
      if (e.currentTarget.elements.id) e.currentTarget.elements.id.value = '';
    });

    $('#userSearchBtn')?.addEventListener('click', () => loadUsers().catch(e => showToast(e.message, true)));
    $('#userSearchInput')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        loadUsers().catch(err => showToast(err.message, true));
      }
    });

    const dirForm = $('#directoryForm');
    const dirKindEl = $('#dirKind');
    const dirSpecSel = $('#dirSpecSelect');
    const customSpecWrap = $('#customSpecWrap');
    const customSpecInput = $('#dirCustomSpec');
    const dirPhotoFile = $('#dirPhotoFile');
    const dirPhotoPreview = $('#dirPhotoPreview');
    const dirPhotoStatus = $('#dirPhotoStatus');
    const dirImgUrlInput = $('#dirImgUrl');

    function syncCustomSpecVisibility() {
      const isDoc = (dirKindEl?.value || 'hospital') === 'doctor';
      const isCustom = isDoc && dirSpecSel?.value === '__CUSTOM__';
      customSpecWrap?.classList.toggle('hidden', !isCustom);
      if (customSpecInput) customSpecInput.required = Boolean(isCustom);
    }

    function syncDirectoryFormFields() {
      if (!dirForm || !dirKindEl) return;
      const kind = dirKindEl.value || 'hospital';
      const headingMap = { hospital: 'Add a Hospital', doctor: 'Add a Doctor / Specialist', specialty: 'Add a Custom Speciality' };
      const nameLabelMap = { hospital: 'Hospital name *', doctor: 'Doctor full name *', specialty: 'Custom speciality name *' };
      const descLabelMap = { hospital: 'Short hospital overview', doctor: 'Short doctor biography', specialty: 'Speciality description' };
      const photoLabelMap = { hospital: 'Hospital photo (JPG / PNG / WebP — max 5 MB)', doctor: 'Doctor photo (JPG / PNG / WebP — max 5 MB)' };

      if ($('#dirFormHeading')) $('#dirFormHeading').textContent = headingMap[kind] || 'Add Record';
      if ($('#dirNameLabel')) $('#dirNameLabel').textContent = nameLabelMap[kind] || 'Name *';
      if ($('#dirDescLabel')) $('#dirDescLabel').textContent = descLabelMap[kind] || 'Description';
      if ($('#dirPhotoLabel') && photoLabelMap[kind]) $('#dirPhotoLabel').textContent = photoLabelMap[kind];

      $$('[data-kind]', dirForm).forEach(wrapper => {
        const k = wrapper.dataset.kind;
        if (k === 'doctor-custom-spec') return;
        const show = (k === kind) || (k === 'media' && kind !== 'specialty');
        wrapper.classList.toggle('hidden', !show);
      });

      const cityInput = dirForm.elements.city;
      if (cityInput) cityInput.required = kind === 'hospital';
      syncCustomSpecVisibility();
    }

    dirKindEl?.addEventListener('change', syncDirectoryFormFields);
    dirSpecSel?.addEventListener('change', syncCustomSpecVisibility);
    syncDirectoryFormFields();

    let mainDirUploadPromise = null;
    dirPhotoFile?.addEventListener('change', async () => {
      const file = dirPhotoFile.files[0];
      if (!file) return;
      const submitBtn = dirForm?.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      setUploadStatus(dirPhotoStatus, 'Uploading photo…', '');
      mainDirUploadPromise = (async () => {
        try {
          const uploadedUrl = await uploadDirectoryPhoto(file);
          if (dirImgUrlInput) dirImgUrlInput.value = uploadedUrl;
          if (dirPhotoPreview) {
            dirPhotoPreview.src = resolveMediaUrl(uploadedUrl);
            dirPhotoPreview.hidden = false;
          }
          setUploadStatus(dirPhotoStatus, 'Photo uploaded & ready! Click Save & Publish.', 'success');
        } catch (err) {
          setUploadStatus(dirPhotoStatus, err.message || 'Photo upload failed.', 'error');
          throw err;
        } finally {
          if (submitBtn) submitBtn.disabled = false;
          mainDirUploadPromise = null;
        }
      })();
      mainDirUploadPromise.catch(() => {});
    });

    $$('[data-directory-tab]').forEach(b => b.addEventListener('click', () => {
      currentDirectoryTab = b.dataset.directoryTab;
      if (dirKindEl) {
        dirKindEl.value = currentDirectoryTab === 'specialties' ? 'specialty' : (currentDirectoryTab === 'doctors' ? 'doctor' : 'hospital');
        syncDirectoryFormFields();
      }
      loadDirectory().catch(e => status('directoryStatus', e.message, false));
    }));

    dirForm?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.currentTarget;
      try {
        if (mainDirUploadPromise) await mainDirUploadPromise;
        const f = new FormData(form);
        const kind = f.get('kind');
        if (kind === 'hospital' && !isValidPhone(f.get('phone'), false)) {
          throw new Error('Public desk phone must contain digits only (7 to 15 digits).');
        }
        let path;
        let body;
        if (kind === 'hospital') {
          path = '/api/v1/admin/hospitals';
          body = {
            name: f.get('name'),
            address: f.get('address') || null,
            city: f.get('city'),
            state: f.get('state') || null,
            country: 'India',
            establishedYear: f.get('establishedYear') ? Number(f.get('establishedYear')) : null,
            bedCount: f.get('bedCount') ? Number(f.get('bedCount')) : null,
            phone: f.get('phone') || null,
            imageUrl: f.get('imageUrl') || null,
            specialitiesSummary: f.get('specialitiesSummary') || null,
            overview: f.get('description') || null,
            websiteUrl: f.get('websiteUrl') || null,
            publicContactEmail: f.get('publicContactEmail') || null,
            accreditation: f.get('accreditation') || null,
            internationalPatientDesk: f.get('internationalPatientDesk') === 'on',
            partnershipStatus: 'PARTNER',
            permissionToPublish: f.get('permissionToPublish') === 'on',
            published: f.get('published') === 'on'
          };
        } else if (kind === 'specialty') {
          path = '/api/v1/admin/specialties';
          const slug = String(f.get('name') || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          body = { name: f.get('name'), slug, description: f.get('description'), active: true, displayOrder: 99 };
        } else {
          path = '/api/v1/admin/doctors';
          const isCustomSpec = f.get('specialtyId') === '__CUSTOM__';
          body = {
            fullName: f.get('name'),
            qualifications: f.get('qualifications') || null,
            specialtyId: isCustomSpec ? null : (f.get('specialtyId') || null),
            customSpecialtyName: isCustomSpec ? (f.get('customSpecialtyName') || null) : null,
            hospitalId: f.get('hospitalId') || null,
            registrationNumber: f.get('registrationNumber') || null,
            experienceYears: f.get('experienceYears') ? Number(f.get('experienceYears')) : null,
            languages: f.get('languages') || null,
            officialProfileUrl: f.get('officialProfileUrl') || null,
            imageUrl: f.get('imageUrl') || null,
            biography: f.get('description') || null,
            verificationStatus: f.get('verificationStatus') || 'VERIFIED',
            permissionToPublish: f.get('permissionToPublish') === 'on',
            published: f.get('published') === 'on'
          };
        }
        await api(path, { method: 'POST', body: JSON.stringify(body) });
        status('directoryStatus', 'Saved & published cleanly!', true);
        form.reset();
        if (dirPhotoPreview) { dirPhotoPreview.hidden = true; dirPhotoPreview.removeAttribute('src'); }
        setUploadStatus(dirPhotoStatus, 'Upload from computer or paste an HTTPS image link below.', '');
        if (dirKindEl) dirKindEl.value = kind;
        syncDirectoryFormFields();
        currentDirectoryTab = kind === 'specialty' ? 'specialties' : (kind === 'doctor' ? 'doctors' : 'hospitals');
        await loadDirectory();
      } catch (err) {
        status('directoryStatus', err.message, false);
      }
    });
  }

  let selectedRestoreFile = null;

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function loadBackupStatus() {
    const banner = $('#backupHealthBanner');
    const grid = $('#backupInventoryGrid');
    if (!banner || !grid) return;
    banner.className = 'backup-banner';
    banner.textContent = 'Checking live database & photo inventory…';
    try {
      const data = await api('/api/v1/admin/backup/status');
      const c = data.counts || {};
      const lastBackup = data.lastBackupAt ? new Date(data.lastBackupAt) : null;
      const daysSince = lastBackup ? Math.floor((Date.now() - lastBackup.getTime()) / 86400000) : null;

      const missingMedia = Array.isArray(data.missingMedia) ? data.missingMedia : [];
      if (missingMedia.length > 0) {
        const names = missingMedia.map(m => `${m.type}: ${m.name}`).join(', ');
        banner.className = 'backup-banner is-warn';
        banner.textContent = `⚠ ${missingMedia.length} photo(s) missing from database storage (${names}) — likely uploaded before Patch 11. Re-upload their photo in Hospitals & Doctors so it is included in backups.`;
      } else if (!lastBackup) {
        banner.className = 'backup-banner is-warn';
        banner.textContent = '⚠ No backup has been downloaded yet. Click "Download Full Backup (.zip)" now to save your first offline snapshot.';
      } else if (daysSince >= 7) {
        banner.className = 'backup-banner is-warn';
        banner.textContent = `⚠ Last backup was ${daysSince} day(s) ago (${lastBackup.toLocaleString()}). Download a fresh snapshot today.`;
      } else {
        banner.className = 'backup-banner is-ok';
        banner.textContent = `✓ Backups healthy — all records & photos verified. Last snapshot: ${lastBackup.toLocaleString()}${data.scheduledWebhookConfigured ? ' · Automated webhook active' : ''}.`;
      }

      const items = [
        ['Leads & Orders', c.requests ?? 0],
        ['Hospitals', c.hospitals ?? 0],
        ['Doctors', c.doctors ?? 0],
        ['Specialities', c.specialties ?? 0],
        ['Uploaded Photos', `${c.mediaAssets ?? 0} (${formatBytes(data.mediaTotalBytes)})`],
        ['Staff Notes', c.notes ?? 0],
        ['Email Logs', c.emails ?? 0],
        ['Accounts & CMS', `${c.users ?? 0} users · ${c.pages ?? 0} guides`]
      ];
      grid.replaceChildren(...items.map(([label, val]) =>
        el('div', { className: 'backup-stat' }, [
          el('span', { text: label }),
          el('strong', { text: String(val) })
        ])
      ));
    } catch (err) {
      banner.className = 'backup-banner is-warn';
      banner.textContent = err.message || 'Could not load backup status.';
    }
  }

  async function downloadFullBackup() {
    const btn = $('#downloadFullBackupBtn');
    const orig = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Packaging full backup…';
    }
    status('backupDownloadStatus', 'Exporting all database tables and uploaded photos into one .zip file…', '');
    try {
      let res = await raw('/api/v1/admin/backup/download', { headers: { Accept: 'application/zip, application/octet-stream, */*' } });
      if (res.status === 401) {
        await refreshAccess();
        res = await raw('/api/v1/admin/backup/download', { headers: { Accept: 'application/zip, application/octet-stream, */*' } });
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Backup failed (${res.status}).`);
      }
      const blob = await res.blob();
      const disp = res.headers.get('Content-Disposition') || '';
      const headerName = res.headers.get('X-Backup-Filename') || '';
      const match = /filename\*=UTF-8''([^;]+)|filename="?([^;"]+)/i.exec(disp);
      const filename = headerName || decodeURIComponent(match?.[1] || match?.[2] || `varuna-full-backup-${new Date().toISOString().slice(0, 10)}.zip`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      status('backupDownloadStatus', `Downloaded ${filename} (${formatBytes(blob.size)}). Store this file safely in a private folder.`, true);
      showToast('Full backup downloaded');
      await loadBackupStatus();
    } catch (err) {
      status('backupDownloadStatus', err.message || 'Could not download backup.', false);
      showToast(err.message || 'Backup failed', true);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = orig;
      }
    }
  }

  function initBackupControls() {
    $('#downloadFullBackupBtn')?.addEventListener('click', downloadFullBackup);

    const fileInput = $('#restoreZipInput');
    const previewBox = $('#restorePreviewBox');
    const confirmForm = $('#restoreConfirmForm');
    const confirmInput = $('#restoreConfirmWord');
    const runBtn = $('#runRestoreBtn');

    function resetRestoreUI() {
      selectedRestoreFile = null;
      if (fileInput) fileInput.value = '';
      if (confirmInput) confirmInput.value = '';
      if (runBtn) runBtn.disabled = true;
      previewBox?.classList.add('hidden');
      confirmForm?.classList.add('hidden');
    }

    confirmInput?.addEventListener('input', () => {
      if (runBtn) runBtn.disabled = confirmInput.value.trim() !== 'RESTORE' || !selectedRestoreFile;
    });

    $('#cancelRestoreBtn')?.addEventListener('click', () => {
      resetRestoreUI();
      status('restoreStatus', '', '');
    });

    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      selectedRestoreFile = null;
      confirmForm?.classList.add('hidden');
      if (confirmInput) confirmInput.value = '';
      if (runBtn) runBtn.disabled = true;
      status('restoreStatus', '', '');
      if (!file || !previewBox) return;

      previewBox.className = 'backup-preview-card';
      previewBox.classList.remove('hidden');
      previewBox.replaceChildren(el('div', { text: `Inspecting ${file.name} (${formatBytes(file.size)}) and verifying SHA-256 checksum…` }));

      try {
        const fd = new FormData();
        fd.append('file', file);
        const info = await api('/api/v1/admin/backup/inspect', { method: 'POST', body: fd });
        selectedRestoreFile = file;
        const c = info.counts || {};
        const pills = [
          `${c.requests ?? 0} Leads`,
          `${c.hospitals ?? 0} Hospitals`,
          `${c.doctors ?? 0} Doctors`,
          `${c.specialties ?? 0} Specialities`,
          `${info.mediaFilesIncluded ?? 0} Photos (${formatBytes(info.mediaTotalBytes)})`,
          `${c.notes ?? 0} Notes`,
          `${c.emails ?? 0} Email Logs`,
          `${c.users ?? 0} Accounts`,
          `${c.pages ?? 0} CMS Guides`
        ];
        const nodes = [
          el('strong', { text: info.checksumVerified ? '✓ Verified Varuna Backup Archive (SHA-256 Checksum Valid)' : '✓ Valid Varuna Backup Archive' }),
          el('div', { className: 'backup-preview-meta' }, [
            el('span', { text: `Exported: ${info.exportedAt ? new Date(info.exportedAt).toLocaleString() : 'Unknown'}` }),
            el('span', { text: `By: ${info.exportedBy || 'Admin'}` }),
            el('span', { text: `Format: ${info.format || 'varuna-backup-v1'}` })
          ]),
          el('div', { className: 'backup-preview-pills' }, pills.map(t => el('span', { className: 'pill pill-brand', text: t })))
        ];
        if (Array.isArray(info.warnings) && info.warnings.length) {
          nodes.push(el('div', { className: 'muted', text: `Note: ${info.warnings.join(' ')}` }));
        }
        previewBox.replaceChildren(...nodes);
        confirmForm?.classList.remove('hidden');
      } catch (err) {
        previewBox.className = 'backup-preview-card is-error';
        previewBox.replaceChildren(el('strong', { text: `Invalid backup file: ${err.message}` }));
      }
    });

    confirmForm?.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (!selectedRestoreFile || confirmInput?.value.trim() !== 'RESTORE') return;
      if (runBtn) {
        runBtn.disabled = true;
        runBtn.textContent = 'Restoring database & photos…';
      }
      status('restoreStatus', 'Running atomic restore — please keep this tab open…', '');
      try {
        const fd = new FormData();
        fd.append('file', selectedRestoreFile);
        const res = await api('/api/v1/admin/backup/restore', { method: 'POST', body: fd });
        const rc = res.restoredCounts || {};
        status('restoreStatus',
          `✓ ${res.message || 'Restore completed!'} Restored ${rc.requests ?? 0} leads, ${rc.hospitals ?? 0} hospitals, ${rc.doctors ?? 0} doctors, and ${res.restoredMediaFiles ?? 0} photos.`,
          true);
        showToast('Full backup restored successfully!');
        resetRestoreUI();
        await Promise.all([loadBackupStatus(), loadAdminOverview(), refreshUserLookup()]);
      } catch (err) {
        status('restoreStatus', `Restore cancelled (database untouched): ${err.message}`, false);
        showToast(err.message || 'Restore failed', true);
      } finally {
        if (runBtn) {
          runBtn.textContent = 'Restore Everything From Backup ↗';
          runBtn.disabled = confirmInput?.value.trim() !== 'RESTORE' || !selectedRestoreFile;
        }
      }
    });
  }

  async function loadSettingsSection(tab = currentSettingsTab) {
    showSettingsSubTab(tab);
    const map = {
      users: loadUsers,
      pages: loadPages,
      emails: loadEmails,
      audit: loadAudit,
      backup: loadBackupStatus
    };
    await map[tab]?.();
  }

  async function loadAdminSection(name) {
    const fns = {
      desk: loadAdminOverview,
      requests: loadAdminRequests,
      directory: loadDirectory,
            settings: () => loadSettingsSection(currentSettingsTab)
    };
    await fns[name]?.();
  }

  async function initAdminPage() {
    if (document.body.dataset.portal !== 'admin') return;
    initLogout();
    initModal();
    initAdminForms();
    initBackupControls();

    $('#quickPunchBtn')?.addEventListener('click', openQuickPunchModal);
    $('#ordersPunchBtn')?.addEventListener('click', openQuickPunchModal);
    $('#exportCsvBtn')?.addEventListener('click', () => exportLeadsCsv().catch(e => showToast(e.message, true)));

    $('#shortcutAddHospital')?.addEventListener('click', async () => {
      showAdminView('directory');
      currentDirectoryTab = 'hospitals';
      const dirKindEl = $('#dirKind');
      if (dirKindEl) { dirKindEl.value = 'hospital'; dirKindEl.dispatchEvent(new Event('change')); }
      await loadDirectory().catch(e => showToast(e.message, true));
      $('#directoryForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    $('#shortcutAddDoctor')?.addEventListener('click', async () => {
      showAdminView('directory');
      currentDirectoryTab = 'doctors';
      const dirKindEl = $('#dirKind');
      if (dirKindEl) { dirKindEl.value = 'doctor'; dirKindEl.dispatchEvent(new Event('change')); }
      await loadDirectory().catch(e => showToast(e.message, true));
      $('#directoryForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    $('#shortcutAllOrders')?.addEventListener('click', async () => {
      showAdminView('requests');
      await loadAdminRequests().catch(e => showToast(e.message, true));
    });

    $('#shortcutBackup')?.addEventListener('click', async () => {
      showAdminView('settings');
      await loadSettingsSection('backup').catch(e => showToast(e.message, true));
    });

    $$('[data-admin-view]').forEach(b => b.addEventListener('click', async () => {
      showAdminView(b.dataset.adminView);
      try {
        await loadAdminSection(b.dataset.adminView);
      } catch (e) {
        showToast(e.message, true);
      }
    }));

    $$('[data-settings-tab]').forEach(b => b.addEventListener('click', async () => {
      try {
        await loadSettingsSection(b.dataset.settingsTab);
      } catch (e) {
        showToast(e.message, true);
      }
    }));

    $('#refreshAdmin')?.addEventListener('click', async () => {
      const active = document.querySelector('[data-admin-view].active')?.dataset.adminView || 'desk';
      try {
        await loadAdminSection(active);
        showToast('Refreshed');
      } catch (e) {
        showToast(e.message, true);
      }
    });

    try {
      const me = await getMe();
      if (!me.roles?.some(r => ['ADMIN', 'MANAGER', 'STAFF', 'MEDICAL_COORDINATOR'].includes(r))) {
        throw new Error('This account is not authorised for staff access.');
      }
      const level = Math.max(...me.roles.map(r => ROLE_LEVEL[r] ?? 0));
      $$('[data-min-role]').forEach(node => {
        const required = ROLE_LEVEL[node.dataset.minRole] ?? 99;
        if (level < required) node.hidden = true;
      });
      if (level < ROLE_LEVEL.ADMIN) {
        currentSettingsTab = 'pages';
      }
      try {
        await Promise.all([loadAdminOverview(), refreshUserLookup()]);
      } catch (loadErr) {
        console.error('Admin overview load error:', loadErr);
        showToast(loadErr.message || 'Could not load dashboard metrics. Click Refresh to retry.', true);
      }
    } catch (e) {
      signOutLocal();
      location.href = `login.html?msg=${encodeURIComponent(e.message || 'Please sign in again.')}`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initThemeToggle();
    setupAuthPages();
    initCustomerPage().catch(e => console.error(e));
    initAdminPage().catch(e => console.error(e));
  });
})();
