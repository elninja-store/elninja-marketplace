/* ElNinja — shared UI pieces: header account, cards, stars, layout helpers */
'use strict';

function starsHtml(rating, size) {
  const r = Math.round(Number(rating) || 0);
  let out = '<span class="stars" aria-label="' + r + ' من 5">';
  for (let i = 1; i <= 5; i += 1) {
    out += '<span class="' + (i <= r ? 'on' : 'off') + '">' + I.star + '</span>';
  }
  return out + '</span>';
}

function renderAccount() {
  const slot = $('#acctSlot');
  const menu = $('#acctMenu');
  if (!slot) return;
  const u = state.user;
  if (!u) {
    slot.innerHTML = '<a class="acct" href="#/login">' + I.user + '<span>دخول</span></a>';
    menu.innerHTML = '';
    return;
  }
  slot.innerHTML =
    '<button class="acct" id="acctBtn" aria-haspopup="menu">' +
      '<span class="av">' + esc(initials(u.name)) + '</span>' +
      '<span>' + esc(u.name.split(' ')[0]) + '</span>' +
    '</button>';
  const traderLink = u.trader
    ? '<a href="#/dashboard">' + I.store + ' لوحة متجري</a>'
    : (u.role === 'customer' ? '<a href="#/register?role=trader">' + I.store + ' افتح متجر</a>' : '');
  const adminLink = u.role === 'admin' ? '<a href="#/admin">' + I.shield + ' لوحة الإدارة</a>' : '';
  menu.innerHTML =
    '<div class="menu hide" id="acctMenuBox">' +
      '<div style="padding:10px 12px 6px"><div style="font-weight:600">' + esc(u.name) + '</div>' +
      '<div class="dim tiny">' + esc(u.email) + '</div></div>' +
      '<div class="sep"></div>' +
      '<a href="#/orders">' + I.box + ' طلباتي</a>' +
      '<a href="#/account">' + I.user + ' بياناتي</a>' +
      traderLink + adminLink +
      '<div class="sep"></div>' +
      '<button id="logoutBtn">خروج</button>' +
    '</div>';
  const box = $('#acctMenuBox');
  $('#acctBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    box.classList.toggle('hide');
  });
  document.addEventListener('click', () => box.classList.add('hide'), { once: true });
  $('#logoutBtn').addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    state.user = null;
    renderAccount();
    toast('تم الخروج');
    go('#/');
  });
}

function productCard(p) {
  const off = p.comparePrice && p.comparePrice > p.price
    ? Math.round((1 - p.price / p.comparePrice) * 100) : 0;
  const soldOut = p.stock <= 0;
  return '' +
  '<a class="card" href="#/p/' + p.id + '">' +
    '<div class="card-media">' +
      (p.images && p.images[0] ? '<img src="' + esc(p.images[0]) + '" alt="' + esc(p.title) + '" loading="lazy">' : '') +
      (off ? '<span class="pill off">-' + off + '%</span>' : (p.featured ? '<span class="pill">مميز</span>' : '')) +
      (soldOut ? '<span class="pill soft" style="inset-inline-start:auto;inset-inline-end:10px">خلص</span>' : '') +
    '</div>' +
    '<div class="card-body">' +
      '<span class="card-store">' + esc(p.trader ? p.trader.storeName : '') +
        (p.trader && p.trader.rating ? ' · ' + starsHtml(p.trader.rating) : '') + '</span>' +
      '<h3 class="card-title">' + esc(p.title) + '</h3>' +
      '<div class="card-foot">' +
        '<span class="price">' + fmt(p.price) + (p.comparePrice > p.price ? '<span class="price-old">' + fmt(p.comparePrice) + '</span>' : '') + '</span>' +
        '<button class="addbtn" data-add="' + p.id + '" aria-label="أضف للسلة" title="أضف للسلة">' + I.plus + '</button>' +
      '</div>' +
    '</div>' +
  '</a>';
}

function bindAddButtons(root) {
  $$('[data-add]', root || document).forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const id = btn.dataset.add;
      try {
        const { product } = await api('/api/products/' + id);
        if (product.stock <= 0) return toast('المنتج ده خلص', 'err');
        addToCart(product, 1);
      } catch (err) { toast(err.message, 'err'); }
    });
  });
}

function traderCard(t) {
  return '' +
  '<a class="trader-card" href="#/s/' + esc(t.slug || t.id) + '">' +
    '<span class="avatar">' + (t.logo ? '<img src="' + esc(t.logo) + '" alt="">' : esc(initials(t.storeName))) + '</span>' +
    '<span style="min-width:0">' +
      '<h4>' + esc(t.storeName) + '</h4>' +
      '<span class="meta">' + esc(t.city) + ' · ' + t.productCount + ' منتج</span>' +
    '</span>' +
    '<span style="margin-inline-start:auto;text-align:center">' +
      starsHtml(t.rating) +
      '<span class="meta" style="display:block;font-size:11.5px;color:var(--dim)">' +
        (t.ratingCount ? t.rating + ' (' + t.ratingCount + ')' : 'لسه مفيش تقييم') + '</span>' +
    '</span>' +
  '</a>';
}

function emptyState(title, sub, cta) {
  return '<div class="empty"><div class="ico">' + I.box + '</div><h3>' + esc(title) + '</h3>' +
    '<p class="tiny">' + esc(sub || '') + '</p>' + (cta || '') + '</div>';
}

function sectionHead(title, sub, moreHref, moreLabel) {
  return '<div class="section-head"><div><h2>' + esc(title) + '</h2>' +
    (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>' +
    (moreHref ? '<a class="link-more" href="' + moreHref + '">' + esc(moreLabel || 'شوف الكل') + ' ' + I.arrow + '</a>' : '') +
    '</div>';
}

function statusChip(s) {
  return '<span class="status ' + esc(s) + '">' + esc(STATUS_LABEL[s] || s) + '</span>';
}

function paintBrand() {
  const mark = $('#brandMark');
  if (mark && BRAND.logoMark) mark.src = BRAND.logoMark;
  const nm = $('#brandName');
  if (nm && BRAND.name) nm.textContent = BRAND.name.replace(/^El/, '') || BRAND.name;
  const y = $('#year');
  if (y) y.textContent = new Date().getFullYear();
  document.title = (BRAND.namePrefix || '') + (BRAND.name || 'ElNinja') + ' — سوق أونلاين متعدد';
}

function paintMobileNav(active) {
  const el = $('#mobileNav');
  if (!el) return;
  const n = cartCount();
  el.innerHTML =
    '<a href="#/" class="' + (active === 'home' ? 'on' : '') + '">' + I.home + '<span>الرئيسية</span></a>' +
    '<a href="#/stores" class="' + (active === 'stores' ? 'on' : '') + '">' + I.store + '<span>المتاجر</span></a>' +
    '<a href="#/cart" class="' + (active === 'cart' ? 'on' : '') + '">' + I.cart +
      '<span id="mobCartCount" class="count ' + (n ? '' : 'hide') + '">' + n + '</span><span>السلة</span></a>' +
    '<a href="#/orders" class="' + (active === 'orders' ? 'on' : '') + '">' + I.box + '<span>طلباتي</span></a>' +
    '<a href="#/account" class="' + (active === 'account' ? 'on' : '') + '">' + I.user + '<span>حسابي</span></a>';
}

function setActiveNav(name) {
  $$('.navlink').forEach((a) => a.classList.toggle('active', a.dataset.nav === name));
}

/* image helper: resize + encode an uploaded file before sending */
function fileToDataUrl(file, maxSide) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('اختار صورة'));
    if (!/^image\//.test(file.type)) return reject(new Error('الملف لازم يكون صورة'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('مقدرتش أقرا الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('الصورة مش مقروءة'));
      img.onload = () => {
        const max = maxSide || 1200;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', 0.86));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
