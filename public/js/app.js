/* ElNinja — router + boot */
'use strict';

const routes = [
  { rx: /^\/$/, page: () => pageHome($('#app')) },
  { rx: /^\/search$/, page: () => pageSearch($('#app')) },
  { rx: /^\/stores$/, page: () => pageStores($('#app')) },
  { rx: /^\/p\/([^/]+)$/, page: (m) => pageProduct($('#app'), m[1]) },
  { rx: /^\/s\/([^/]+)$/, page: (m) => pageStore($('#app'), m[1]) },
  { rx: /^\/cart$/, page: () => pageCart($('#app')) },
  { rx: /^\/checkout$/, page: () => pageCheckout($('#app')) },
  { rx: /^\/orders$/, page: () => pageOrders($('#app')) },
  { rx: /^\/login$/, page: () => pageLogin($('#app')) },
  { rx: /^\/register$/, page: () => pageRegister($('#app')) },
  { rx: /^\/account$/, page: () => pageAccount($('#app')) },
  { rx: /^\/dashboard$/, page: () => pageDashboard($('#app')) },
  { rx: /^\/admin$/, page: () => pageAdmin($('#app')) },
  { rx: /^\/about$/, page: () => pageAbout($('#app')) },
];

let renderToken = 0;

async function render() {
  const app = $('#app');
  const token = ++renderToken;
  const { path } = parseHash();
  closeModal();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });

  let matched = null, m = null;
  for (const r of routes) {
    m = r.rx.exec(path);
    if (m) { matched = r; break; }
  }

  app.innerHTML = '<div class="wrap"><div class="spinner"></div></div>';
  paintCartCount();

  try {
    if (!matched) {
      app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:520px">' +
        emptyState('الصفحة مش موجودة', 'الرابط ده مش صح.', '<a class="btn btn-primary btn-sm" style="margin-top:14px" href="#/">الرئيسية</a>') +
        '</div>';
      return;
    }
    await matched.page(m);
  } catch (err) {
    if (token !== renderToken) return;
    app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:520px">' +
      emptyState('حصلت مشكلة', err.message || 'جرّب تحديث الصفحة.',
        '<a class="btn btn-ghost btn-sm" style="margin-top:14px" href="#/">الرئيسية</a>') + '</div>';
    if (err.status === 401) {
      setTimeout(() => go('#/login'), 900);
    }
  }
  if (token === renderToken) paintCartCount();
}

function boot() {
  paintBrand();
  state.cart = loadCart();
  paintCartCount();
  renderAccount();

  const form = $('#headerSearch');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = $('#q').value.trim();
      go('#/search' + qs({ q: v }));
    });
  }

  window.addEventListener('hashchange', render);
  refreshMe().then(render);
}

document.addEventListener('DOMContentLoaded', boot);
