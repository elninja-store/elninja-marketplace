/* ElNinja — product page + store page (with reviews) */
'use strict';

async function pageSearch(app) {
  setActiveNav('');
  paintMobileNav('');
  const q = parseHash().query.get('q') || '';
  const cat = parseHash().query.get('cat') || '';
  const sort = parseHash().query.get('sort') || 'new';
  const [{ products, total }, cats] = await Promise.all([
    api('/api/products' + qs({ q, category: cat, sort, limit: 60 })),
    api('/api/categories'),
  ]);
  state.categories = cats.categories || [];
  const catName = (state.categories.find((c) => c.slug === cat) || {}).name;

  app.innerHTML =
  '<div class="wrap" style="padding-top:24px">' +
    '<form id="searchForm" class="hero-search" style="max-width:none;margin:0 0 16px">' +
      '<input id="sq" type="search" value="' + esc(q) + '" placeholder="دوّر على منتج أو متجر…" aria-label="بحث">' +
      '<button class="btn btn-primary" type="submit">' + I.search + ' دوّر</button>' +
    '</form>' +
    '<div class="chips" style="margin-bottom:18px">' +
      '<a class="chip ' + (!cat ? 'on' : '') + '" href="#/search' + qs({ q }) + '">كل الأقسام</a>' +
      state.categories.filter((c) => c.count > 0 || c.slug === cat).map((c) =>
        '<a class="chip ' + (cat === c.slug ? 'on' : '') + '" href="#/search' + qs({ q, cat: c.slug }) + '">' +
        esc(c.name) + '<span class="n">' + c.count + '</span></a>').join('') +
    '</div>' +
    '<div class="section-head" style="align-items:center">' +
      '<div><h2 style="font-size:20px">' + (q ? 'نتايج "' + esc(q) + '"' : (catName || 'كل المنتجات')) + '</h2>' +
      '<p>' + total + ' منتج</p></div>' +
      '<select class="select" id="sortSel" style="width:auto;height:40px;padding:0 12px">' +
        [['new', 'الأحدث'], ['price-asc', 'الأرخص'], ['price-desc', 'الأغلى'], ['rating', 'الأعلى تقييمًا'], ['popular', 'الأكثر مبيعًا']]
          .map(([v, l]) => '<option value="' + v + '"' + (sort === v ? ' selected' : '') + '>' + l + '</option>').join('') +
      '</select>' +
    '</div>' +
    (products.length
      ? '<div class="grid">' + products.map(productCard).join('') + '</div>'
      : emptyState('مفيش نتايج', 'جرّب كلمة تانية أو قسم مختلف.', '<a class="btn btn-ghost btn-sm" style="margin-top:14px" href="#/search">كل المنتجات</a>')) +
  '</div>';

  $('#searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    go('#/search' + qs({ q: $('#sq').value.trim(), cat }));
  });
  $('#sortSel').addEventListener('change', (e) => {
    go('#/search' + qs({ q, cat, sort: e.target.value }));
  });
  bindAddButtons(app);
}

async function pageProduct(app, id) {
  setActiveNav('');
  paintMobileNav('');
  const data = await api('/api/products/' + id);
  const p = data.product;
  const t = data.trader;
  const imgs = p.images && p.images.length ? p.images : ['/img/p/headphones.svg'];
  const off = p.comparePrice > p.price ? Math.round((1 - p.price / p.comparePrice) * 100) : 0;

  app.innerHTML =
  '<div class="wrap">' +
    '<div class="crumbs"><a href="#/">الرئيسية</a><span>/</span>' +
      '<a href="#/search?cat=' + esc(p.category) + '">' + esc((state.categories.find((c) => c.slug === p.category) || {}).name || p.category) + '</a>' +
      '<span>/</span><span style="color:var(--muted)">' + esc(p.title) + '</span></div>' +
    '<div class="pdp">' +
      '<div>' +
        '<div class="gallery-main"><img id="mainImg" src="' + esc(imgs[0]) + '" alt="' + esc(p.title) + '"></div>' +
        (imgs.length > 1 ? '<div class="gallery-thumbs">' + imgs.map((src, i) =>
          '<button class="' + (i === 0 ? 'on' : '') + '" data-img="' + esc(src) + '"><img src="' + esc(src) + '" alt=""></button>').join('') + '</div>' : '') +
      '</div>' +
      '<div>' +
        '<div class="rowflex" style="gap:8px;flex-wrap:wrap">' +
          (p.featured ? '<span class="pill" style="position:static">مميز</span>' : '') +
          '<span class="status ' + (p.stock > 0 ? 'delivered' : 'canceled') + '">' + (p.stock > 0 ? 'متاح (' + p.stock + ')' : 'خلص من المخزون') + '</span>' +
        '</div>' +
        '<h1 class="pdp-title">' + esc(p.title) + '</h1>' +
        '<a class="rating-inline" href="#/s/' + esc(t.slug) + '">' + starsHtml(t.rating) +
          '<span>' + (t.ratingCount ? t.rating + ' (' + t.ratingCount + ' تقييم)' : 'لسه مفيش تقييم') + '</span></a>' +
        '<div class="pdp-price"><span class="price">' + fmt(p.price) + '</span>' +
          (p.comparePrice > p.price ? '<span class="price-old">' + fmt(p.comparePrice) + '</span><span class="pill off" style="position:static">-' + off + '%</span>' : '') +
        '</div>' +
        '<p class="pdp-desc">' + esc(p.description) + '</p>' +
        '<div class="buyrow">' +
          '<div class="qty"><button data-q="-1" aria-label="أقل">−</button><span id="qtyVal">1</span><button data-q="1" aria-label="أكثر">+</button></div>' +
          '<button class="btn btn-primary" id="addBtn"' + (p.stock <= 0 ? ' disabled' : '') + '>' + I.cart + ' ضيف للسلة</button>' +
          '<button class="btn btn-ghost" id="buyBtn"' + (p.stock <= 0 ? ' disabled' : '') + '>اطلب دلوقتي</button>' +
        '</div>' +
        '<div class="perks">' +
          '<div class="perk">' + I.truck + ' توصيل لكل المحافظات — الشحن مجاني فوق ' + fmt(BRAND.freeShippingOver) + '</div>' +
          '<div class="perk">' + I.shield + ' الدفع عند الاستلام، وتقدر تلغي الطلب قبل التأكيد</div>' +
          '<div class="perk">' + I.star2 + ' تقييمات المتجر ظاهرة للكل تحت اسمه</div>' +
        '</div>' +
        '<a class="seller-box" href="#/s/' + esc(t.slug) + '">' +
          '<span class="avatar">' + (t.logo ? '<img src="' + esc(t.logo) + '" alt="">' : esc(initials(t.storeName))) + '</span>' +
          '<span class="grow"><h4>' + esc(t.storeName) + '</h4>' +
            '<span class="dim tiny">' + esc(t.city) + ' · ' + t.productCount + ' منتج</span></span>' +
          '<span style="text-align:center">' + starsHtml(t.rating) +
            '<span class="dim tiny" style="display:block">' + (t.ratingCount ? t.ratingCount + ' تقييم' : '—') + '</span></span>' +
        '</a>' +
      '</div>' +
    '</div>' +
    (data.related.length ? '<section class="section">' + sectionHead('منتجات مشابهة', '', '#/search?cat=' + esc(p.category), 'شوف القسم') +
      '<div class="grid">' + data.related.map(productCard).join('') + '</div></section>' : '') +
  '</div>';

  let qty = 1;
  $$('[data-q]').forEach((b) => b.addEventListener('click', () => {
    qty = Math.max(1, Math.min(p.stock || 1, qty + Number(b.dataset.q)));
    $('#qtyVal').textContent = qty;
  }));
  $$('[data-img]').forEach((b) => b.addEventListener('click', () => {
    $('#mainImg').src = b.dataset.img;
    $$('[data-img]').forEach((x) => x.classList.toggle('on', x === b));
  }));
  $('#addBtn').addEventListener('click', () => addToCart(p, qty));
  $('#buyBtn').addEventListener('click', () => { addToCart(p, qty); go('#/checkout'); });
  bindAddButtons(app);
}

async function pageStore(app, key) {
  setActiveNav('');
  paintMobileNav('');
  const data = await api('/api/traders/' + encodeURIComponent(key));
  const t = data.trader;
  const total = data.rating.count;
  const bars = data.rating.breakdown.map((count, i) => {
    const starNum = 5 - i;
    const pct = total ? Math.round((count / total) * 100) : 0;
    return '<div class="bar-row"><span>' + starNum + ' ★</span><span class="bar"><i style="width:' + pct + '%"></i></span><span>' + count + '</span></div>';
  }).join('');

  const reviewForm = data.canReview
    ? '<div class="panel" style="margin-top:14px"><div class="panel-head"><h3>' +
        (data.myReview ? 'عدّل تقييمك' : 'قيّم المتجر') + '</h3>' +
        (data.myReview ? '<span class="status delivered">تقييمك محفوظ</span>' : '') + '</div>' +
      '<div class="panel-body">' +
        '<form id="reviewForm">' +
          '<div class="field"><span class="label">تقييمك</span>' +
            '<div class="rowflex" id="rateRow">' +
              [1, 2, 3, 4, 5].map((n) => '<button type="button" class="addbtn" data-rate="' + n + '" aria-label="' + n + ' نجوم" style="color:' +
                (n <= (data.myReview ? data.myReview.rating : 5) ? 'var(--cyan)' : 'var(--dim)') + '">' + I.star + '</button>').join('') +
            '</div>' +
            '<span class="hint" id="rateHint">' + (data.hasOrdered ? 'إنت اشتريت من المتجر ده — تقييمك هيتحسب "شراء موثّق".' : 'تقييمك هيظهر باسمك تحت المتجر.') + '</span>' +
          '</div>' +
          '<div class="field"><label class="label" for="rvComment">تعليقك</label>' +
            '<textarea class="textarea" id="rvComment" maxlength="800" placeholder="اكتب تجربتك: الخامة، التغليف، سرعة التوصيل…">' +
            esc(data.myReview ? data.myReview.comment : '') + '</textarea></div>' +
          '<button class="btn btn-primary" type="submit">' + (data.myReview ? 'حدّث التقييم' : 'انشر التقييم') + '</button>' +
        '</form>' +
      '</div></div>'
    : (state.user
        ? '<p class="hint" style="margin-top:14px">التقييم متاح لحسابات الزباين بس.</p>'
        : '<p class="hint" style="margin-top:14px"><a href="#/login" style="color:var(--cyan)">سجّل دخولك كزبون</a> عشان تقيّم المتجر.</p>');

  app.innerHTML =
  '<div class="wrap">' +
    '<div class="store-cover">' + (t.cover ? '<img src="' + esc(t.cover) + '" alt="">' : '') + '</div>' +
    '<div class="store-head">' +
      '<span class="store-logo">' + (t.logo ? '<img src="' + esc(t.logo) + '" alt="">' : esc(initials(t.storeName))) + '</span>' +
      '<div class="store-id"><h1>' + esc(t.storeName) + '</h1>' +
        '<div class="meta">' +
          '<span class="rowflex" style="gap:6px">' + starsHtml(t.rating) +
            '<b style="color:var(--text)">' + (t.ratingCount ? t.rating : '—') + '</b>' +
            '<span>(' + t.ratingCount + ' تقييم)</span></span>' +
          '<span>' + I.store + ' ' + t.productCount + ' منتج</span>' +
          '<span>' + esc(t.city) + '</span>' +
          '<span class="status approved">معتمد من الإدارة</span>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="store-body">' +
      '<div>' +
        '<p class="muted" style="margin:16px 0 18px;line-height:1.9">' + esc(t.bio) + '</p>' +
        '<div class="tabs"><button class="tab on" data-tab="products">المنتجات (' + data.products.length + ')</button>' +
          '<button class="tab" data-tab="reviews">التقييمات (' + data.reviews.length + ')</button></div>' +
        '<div id="tabProducts">' +
          (data.products.length
            ? '<div class="grid grid-3">' + data.products.map(productCard).join('') + '</div>'
            : emptyState('المتجر لسه مضافش منتجات', 'تابع المتجر، أول ما ينزل منتجات هتلاقيها هنا.')) +
        '</div>' +
        '<div id="tabReviews" class="hide">' +
          (data.reviews.length ? data.reviews.map((r) =>
            '<div class="review"><div class="review-head">' +
              '<span class="av">' + esc(initials(r.customerName)) + '</span>' +
              '<div style="flex:1"><div class="who">' + esc(r.customerName) + '</div>' +
                '<div class="rowflex" style="gap:8px">' + starsHtml(r.rating) +
                '<span class="dim tiny">' + timeAgo(r.createdAt) + '</span>' +
                (r.verifiedPurchase ? '<span class="verified">شراء موثّق</span>' : '') + '</div></div>' +
            '</div><p>' + esc(r.comment) + '</p></div>').join('')
            : emptyState('لسه مفيش تقييمات', 'كن أول واحد يقيّم المتجر ده.')) +
          reviewForm +
        '</div>' +
      '</div>' +
      '<aside>' +
        '<div class="rating-summary">' +
          '<div style="text-align:center"><div class="rating-big">' + (t.ratingCount ? t.rating : '—') + '</div>' +
            starsHtml(t.rating) +
            '<div class="dim tiny" style="margin-top:4px">' + t.ratingCount + ' تقييم</div></div>' +
          '<div class="bars">' + bars + '</div>' +
        '</div>' +
        '<div class="panel" style="margin-top:14px"><div class="panel-body">' +
          '<h4 style="font-size:14px;margin-bottom:10px">معلومات المتجر</h4>' +
          '<div class="perk" style="margin-bottom:8px">' + I.shield + ' متجر متحقّق منه بواسطة إدارة ElNinja</div>' +
          '<div class="perk" style="margin-bottom:8px">' + I.truck + ' شحن لكل المحافظات</div>' +
          (t.phone ? '<div class="perk">' + I.user + ' ' + esc(t.phone) + '</div>' : '') +
          '<div class="dim tiny" style="margin-top:10px">انضم في ' + esc(t.joinedLabel) + '</div>' +
        '</div></div>' +
      '</aside>' +
    '</div>' +
  '</div>';

  $$('.tab').forEach((tab) => tab.addEventListener('click', () => {
    $$('.tab').forEach((x) => x.classList.toggle('on', x === tab));
    $('#tabProducts').classList.toggle('hide', tab.dataset.tab !== 'products');
    $('#tabReviews').classList.toggle('hide', tab.dataset.tab !== 'reviews');
  }));

  bindAddButtons(app);

  if (data.canReview) {
    let rating = data.myReview ? data.myReview.rating : 5;
    const paint = () => $$('[data-rate]').forEach((b) => {
      b.style.color = Number(b.dataset.rate) <= rating ? 'var(--cyan)' : 'var(--dim)';
    });
    $$('[data-rate]').forEach((b) => b.addEventListener('click', () => { rating = Number(b.dataset.rate); paint(); }));
    paint();
    $('#reviewForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const comment = $('#rvComment').value.trim();
      if (comment.length < 3) return toast('اكتب تعليق قصير', 'err');
      try {
        await api('/api/traders/' + t.id + '/reviews', { method: 'POST', body: { rating, comment } });
        toast('تم نشر التقييم، شكراً!', 'ok');
        render();
      } catch (err) { toast(err.message, 'err'); }
    });
  }
}
