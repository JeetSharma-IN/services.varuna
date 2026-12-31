// Automatically matches localhost or 127.0.0.1 in local development so SameSite=Lax
// refresh/CSRF cookies remain same-site across local web (:5500) and Spring Boot (:8080).
// In production (GitHub Pages), points to the live Render backend API.
(function () {
  if (window.VARUNA_CONFIG && window.VARUNA_CONFIG.apiBase) return;
  var host = window.location.hostname;
  var isLocal = host === 'localhost' || host === '127.0.0.1';
  window.VARUNA_CONFIG = {
    apiBase: isLocal ? ('http://' + host + ':8080') : 'https://services-varuna-api.onrender.com'
  };
})();
