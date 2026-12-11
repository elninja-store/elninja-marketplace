/* ElNinja — home, stores list, about */
'use strict';

async function pageHome(app) {
  setActiveNav('home');
  paintMobileNav('home');
  const [feat, fresh, traders, cats] = await Promise.all([
    api('/api/products?featured=1&limit=8'),
    api('/api/products?sort=new&limit=12'),
    api('/api/traders'),
    api('/api/categories'),
  ]);
  state.categories = cats.categories || [];
  const productCount = fresh.total || fresh.products.length;
  const topTraders = traders.traders.slice(0, 4);

  app.innerHTML = '' +
  '<section class="hero"><div class="wrap"><div class="hero-grid">' +
    '<div>' +
      '<span class="eyebrow">' + I.shield + ' تجار معتمدين + تقييمات حقيقية</span>' +
      '<h1>كل حاجة محتاجها، من <em>تجار</em> بنراجعهم قبل ما يفتحوا.</h1>' +
      '<p class="lead">تصفّح المنتجات، اطلب في دقيقة، وقيّم التاجر بعد ما تستلم. كل تقييم هنا من حد اشترى فعلاً.</p>' +
      '<form class="hero-search" id="heroSearch">' +
        '<input id="heroQ" type="search" placeholder="بتدوّر على إيه؟ (سماعة، شنطة، عطر…)" aria-label="بحث">' +
        '<button class="btn btn-primary" type="submit">' + I.search + ' دوّر</button>' +
      '</form>' +
      '<div class="hero-stats">' +
        '<div><b>' + fmtShort(traders.traders.length) + '</b><span>متجر معتمد</span></div>' +
        '<div><b>' + fmtShort(productCount) + '</b><span>منتج معروض</span></div>' +
        '<div><b>100%</b><span>تقييمات موثّقة</span></div>' +
      '</div>' +
    '</div>' +
    '<div class="role-cards">' +
      '<a class="role-card" href="#/register?role=customer">' +
        '<span class="rc-ico">' + I.cart + '</span>' +
        '<h3>أنا زبون</h3><p>اعمل حساب، اطلب من أي متجر، وقيّم تجربتك.</p>' +
        '<span class="arrow">' + I.arrow + '</span>' +
      '</a>' +
      '<a class="role-card" href="#/register?role=trader">' +
        '<span class="rc-ico">' + I.store + '</span>' +
        '<h3>أنا تاجر</h3><p>اعرض منتجاتك، واستقبل الطلبات بعد موافقة الإدارة.</p>' +
        '<span class="arrow">' + I.arrow + '</span>' +
      '</a>' +
    '</div>' +
  '</div></div></section>' +

  '<section class="section"><div class="wrap">' +
    '<div class="chips" id="catChips">' +
      '<a class="chip on" href="#/search">كل الأقسام</a>' +
      state.categories.filter((c) => c.count > 0).map((c) =>
        '<a class="chip" href="#/search?cat=' + c.slug + '">' + esc(c.name) +
        '<span class="n">' + c.count + '</span></a>').join('') +
    '</div>' +
  '</div></section>' +

  '<section class="section" style="padding-top:0"><div class="wrap">' +
    sectionHead('مختار النهاردة', 'منتجات التجار اللي بنرشحها دلوقتي', '#/search', 'كل المنتجات') +
    '<div class="scroller">' + feat.products.map(productCard).join('') + '</div>' +
  '</div></section>' +

  '<section class="section"><div class="wrap">' +
    sectionHead('متاجر موثوقة', 'أعلى تقييم من الزباين', '#/stores', 'كل المتاجر') +
    '<div class="grid">' + topTraders.map(traderCard).join('') + '</div>' +
  '</div></section>' +

  '<section class="section"><div class="wrap">' +
    sectionHead('وصل حديثًا', 'آخر اللي اتضاف على المنصة', '#/search?sort=new', 'شوف الكل') +
    '<div class="grid">' + fresh.products.slice(0, 8).map(productCard).join('') + '</div>' +
  '</div></section>' +

  '<section class="section"><div class="wrap">' +
    '<div style="border:1px solid rgba(5,234,255,.25);background:linear-gradient(120deg,rgba(5,234,255,.10),rgba(5,234,255,.02));border-radius:22px;padding:30px;display:flex;gap:22px;align-items:center;flex-wrap:wrap">' +
      '<div style="flex:1;min-width:240px">' +
        '<h2 style="font-size:23px">عندك حاجة تبيعها؟</h2>' +
        '<p class="muted" style="margin-top:6px">افتح متجرك في دقايق. الإدارة بتراجع الطلب، وبعد الموافقة تقدر تعرض منتجاتك وتستقبل طلبات.</p>' +
      '</div>' +
      '<a class="btn btn-primary" href="#/register?role=trader">افتح متجرك دلوقتي</a>' +
    '</div>' +
  '</div></section>';

  $('#heroSearch').addEventListener('submit', (e) => {
    e.preventDefault();
    go('#/search' + qs({ q: $('#heroQ').value.trim() }));
  });
  bindAddButtons(app);
  maybeWelcome();
}

function maybeWelcome() {
  if (localStorage.getItem('elninja_welcomed') === '1') return;
  if (state.user) return;
  openModal('' +
    '<div class="modal-head"><h3>إنت داخل كإيه؟</h3>' +
      '<button class="iconbtn" onclick="closeModal()" aria-label="إغلاق">' + I.x + '</button></div>' +
    '<div class="modal-body">' +
      '<p class="muted" style="margin-bottom:16px">اختار نوع حسابك عشان نجهّز لك التجربة المناسبة. تقدر تتفرج الأول وتقرر بعدين.</p>' +
      '<div class="role-cards">' +
        '<a class="role-card" href="#/register?role=customer">' +
          '<span class="rc-ico">' + I.cart + '</span><h3>زبون</h3>' +
          '<p>تصفّح، اطلب، وقيّم المتاجر بعد الاستلام.</p><span class="arrow">' + I.arrow + '</span></a>' +
        '<a class="role-card" href="#/register?role=trader">' +
          '<span class="rc-ico">' + I.store + '</span><h3>تاجر</h3>' +
          '<p>افتح متجرك واعرض منتجاتك (بعد موافقة الإدارة).</p><span class="arrow">' + I.arrow + '</span></a>' +
      '</div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn btn-ghost btn-block" onclick="dismissWelcome()">خليني أتفرج الأول</button></div>');
  localStorage.setItem('elninja_welcomed', '1');
}
function dismissWelcome() { closeModal(); }

async function pageStores(app) {
  setActiveNav('stores');
  paintMobileNav('stores');
  const { traders } = await api('/api/traders');
  app.innerHTML =
  '<div class="wrap" style="padding-top:28px">' +
    '<h1 style="font-size:clamp(24px,3vw,32px)">كل المتاجر</h1>' +
    '<p class="muted" style="margin-top:6px">' + traders.length + ' متجر معتمد. مرتّبين حسب التقييم.</p>' +
    '<div class="grid grid-3" style="margin-top:22px">' + traders.map(traderCard).join('') + '</div>' +
  '</div>';
}

async function pageAbout(app) {
  setActiveNav('');
  paintMobileNav('');
  app.innerHTML =
  '<div class="wrap" style="padding:30px 0;max-width:820px">' +
    '<h1 style="font-size:clamp(24px,3vw,32px)">إزاي ElNinja بيشتغل؟</h1>' +
    '<div class="panel" style="margin-top:20px"><div class="panel-body">' +
      ['بتدخل الموقع وتختار: زبون ولا تاجر.',
       'التاجر بيسجّل باسم المتجر، والإدارة بتراجع الطلب وتوافق أو ترفض.',
       'بعد الموافقة، التاجر بيضيف منتجاته بصور وأسعار ومخزون.',
       'الزبون بيدوّر، بيضيف للسلة، وبيكمّل الطلب بعنوانه ورقمه.',
       'الطلب بيوصل للتاجر في لوحته، وهو اللي بيغيّر حالته: تأكيد ← شحن ← تسليم.',
       'بعد التسليم، الزبون بيقيّم التاجر ويكتب تعليق، والتقييم بيظهر للكل تحت اسم المتجر.'
      ].map((t, i) =>
        '<div style="display:flex;gap:14px;padding:12px 0;border-bottom:1px solid var(--line)">' +
          '<span style="width:28px;height:28px;border-radius:9px;background:var(--cyan-soft);color:var(--cyan);display:grid;place-items:center;font-weight:700;flex-shrink:0">' + (i + 1) + '</span>' +
          '<p>' + esc(t) + '</p></div>').join('') +
    '</div></div>' +
    '<p class="dim tiny" style="margin-top:16px">الدفع حالياً عند الاستلام. النسخة دي تجريبية للتجربة قبل التشغيل الحقيقي.</p>' +
  '</div>';
}
