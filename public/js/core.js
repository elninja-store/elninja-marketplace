/* ElNinja — core: state, api, cart, toasts, modals, icons */
'use strict';

const BRAND = window.ELNINJA || {};
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

const state = {
  user: null,
  cart: [],
  categories: [],
  booted: false,
};

/* ---------------- text ---------------- */
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ESC_MAP[c]); }

function fmt(n) {
  const v = Number(n) || 0;
  const s = v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return s + ' ' + (BRAND.currency || 'ج.م');
}
function fmtShort(n) { return (Number(n) || 0).toLocaleString('en-US'); }
function timeAgo(iso) {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return 'النهاردة';
  if (days === 1) return 'امبارح';
  if (days < 7) return 'من ' + days + ' أيام';
  if (days < 30) return 'من ' + Math.floor(days / 7) + ' أسابيع';
  return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
}
function initials(name) {
  const s = String(name || '?').trim();
  return s ? s[0] : '?';
}
const STATUS_LABEL = {
  new: 'جديد', confirmed: 'تم التأكيد', shipped: 'في الطريق', delivered: 'اتسلّم',
  canceled: 'ملغي', pending: 'مستني الموافقة', approved: 'معتمد', rejected: 'مرفوض', suspended: 'موقوف',
};

/* ---------------- api ---------------- */
async function api(path, opts) {
  opts = opts || {};
  const init = { method: opts.method || 'GET', headers: {}, credentials: 'same-origin' };
  if (opts.body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(opts.body);
  }
  const res = await fetch(path, init);
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) {
    const err = new Error((data && data.error) || 'حصل خطأ، جرّب تاني');
    err.status = res.status;
    throw err;
  }
  return data || {};
}

async function refreshMe() {
  try {
    const { user } = await api('/api/me');
    state.user = user || null;
  } catch (e) { state.user = null; }
  renderAccount();
  return state.user;
}

/* ---------------- cart ---------------- */
const CART_KEY = 'elninja_cart_v1';
function loadCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]') || []; } catch (e) { return []; }
}
function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
  paintCartCount();
}
function cartCount() { return state.cart.reduce((a, x) => a + x.qty, 0); }
function cartSubtotal() { return state.cart.reduce((a, x) => a + x.price * x.qty, 0); }
function paintCartCount() {
  const n = cartCount();
  const el = $('#cartCount');
  if (el) { el.textContent = n; el.classList.toggle('hide', n === 0); }
  const mob = $('#mobCartCount');
  if (mob) { mob.textContent = n; mob.classList.toggle('hide', n === 0); }
}
function addToCart(product, qty) {
  qty = Math.max(1, Math.floor(qty || 1));
  const line = state.cart.find((x) => x.productId === product.id);
  const stock = product.stock == null ? 99 : product.stock;
  if (line) {
    line.qty = Math.min(stock, line.qty + qty);
  } else {
    state.cart.push({
      productId: product.id, title: product.title, price: product.price,
      image: (product.images || [])[0] || '', qty: Math.min(stock, qty),
      traderId: product.traderId, storeName: product.trader ? product.trader.storeName : '',
      stock,
    });
  }
  saveCart();
  toast('اتضاف للسلة: ' + product.title, 'ok');
}
function setQty(productId, qty) {
  const line = state.cart.find((x) => x.productId === productId);
  if (!line) return;
  line.qty = Math.max(0, Math.min(line.stock || 99, Math.floor(qty)));
  if (line.qty === 0) state.cart = state.cart.filter((x) => x.productId !== productId);
  saveCart();
  if (location.hash.startsWith('#/cart')) render();
}

/* ---------------- toast ---------------- */
function toast(msg, kind) {
  const host = $('#toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (kind || '');
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 2600);
  setTimeout(() => el.remove(), 3000);
}

/* ---------------- modal ---------------- */
function openModal(html, opts) {
  opts = opts || {};
  const root = $('#modalRoot');
  root.innerHTML = '<div class="modal-host" data-close="1"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
  root.querySelector('.modal-host').addEventListener('click', (e) => {
    if (e.target.dataset.close === '1' && opts.dismissable !== false) closeModal();
  });
  document.body.style.overflow = 'hidden';
  const first = root.querySelector('input, textarea, select, button');
  if (first && opts.focus !== false) setTimeout(() => first.focus(), 60);
}
function closeModal() {
  $('#modalRoot').innerHTML = '';
  document.body.style.overflow = '';
}

/* ---------------- icons ---------------- */
const I = {
  search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  cart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6h15l-1.5 9h-12z"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M6 6 5 3H2"/></svg>',
  user: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/></svg>',
  store: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l2-5h14l2 5"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/></svg>',
  home: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5 6.1 20.6l1.2-6.5L2.5 9.5l6.6-.9z"/></svg>',
  check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m4 12.5 5.2 5L20 6.5"/></svg>',
  shield: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z"/><path d="m9 12 2 2 4-4"/></svg>',
  truck: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 7h11v9H2z"/><path d="M13 10h4l4 3v3h-8z"/><circle cx="6" cy="18.5" r="1.6"/><circle cx="17" cy="18.5" r="1.6"/></svg>',
  arrow: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5"/><path d="m11 6-6 6 6 6"/></svg>',
  plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M5 12h14"/></svg>',
  edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L20 8l-4-4L4 16z"/></svg>',
  trash: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></svg>',
  x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  grid: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  box: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
  chart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  users: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.4 2.9-5 6.5-5s6.5 1.6 6.5 5"/><path d="M17 5.2a3.4 3.4 0 0 1 0 6.6M18.5 20c0-2.4-.9-3.9-2.4-4.7"/></svg>',
  star2: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3.5l2.7 5.5 6 .9-4.4 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.3 9.9l6-.9z"/></svg>',
};

/* ---------------- misc ---------------- */
function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}
function qs(obj) {
  const p = new URLSearchParams();
  Object.keys(obj).forEach((k) => { if (obj[k]) p.set(k, obj[k]); });
  const s = p.toString();
  return s ? '?' + s : '';
}
function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(query || '') };
}
