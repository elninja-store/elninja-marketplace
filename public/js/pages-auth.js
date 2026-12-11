/* ElNinja — auth (login / register) + account */
'use strict';

function pageLogin(app) {
  paintMobileNav('');
  setActiveNav('');
  const next = parseHash().query.get('next') || '';
  app.innerHTML =
  '<div class="auth-wrap"><div class="auth-card">' +
    '<div style="text-align:center;margin-bottom:18px">' +
      '<img src="' + esc(BRAND.logoFull || '/assets/logo.png') + '" alt="ElNinja" style="width:120px;border-radius:16px;margin:0 auto 12px">' +
      '<h1 style="font-size:21px">تسجيل الدخول</h1>' +
      '<p class="muted tiny">ادخل على حسابك كمعلّق أو زبون أو إدارة.</p>' +
    '</div>' +
    '<form id="loginForm">' +
      '<div class="field"><label class="label" for="lEmail">الإيميل</label>' +
        '<input class="input" id="lEmail" type="email" autocomplete="email" required></div>' +
      '<div class="field"><label class="label" for="lPass">الباسورد</label>' +
        '<input class="input" id="lPass" type="password" autocomplete="current-password" required></div>' +
      '<div class="err hide" id="lErr"></div>' +
      '<button class="btn btn-primary btn-block" type="submit" style="margin-top:6px">دخول</button>' +
    '</form>' +
    '<p class="muted tiny" style="text-align:center;margin-top:16px">مفيش حساب؟ ' +
      '<a href="#/register" style="color:var(--cyan)">اعمل حساب جديد</a></p>' +
    '<div class="panel" style="margin-top:18px;background:var(--bg-2)"><div class="panel-body" style="padding:12px 14px">' +
      '<p class="dim tiny" style="line-height:1.9"><b style="color:var(--muted)">حسابات تجريبية:</b><br>' +
      'إدارة: admin@elninja.store / Admin@12345<br>' +
      'تاجر: tech@elninja.store / 123456<br>' +
      'زبون: mariam@example.com / 123456</p>' +
    '</div></div>' +
  '</div></div>';

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#lErr');
    err.classList.add('hide');
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: { email: $('#lEmail').value.trim(), password: $('#lPass').value },
      });
      state.user = res.user;
      renderAccount();
      toast('أهلاً ' + res.user.name.split(' ')[0], 'ok');
      const dest = next === 'checkout' ? '#/checkout'
        : res.user.role === 'admin' ? '#/admin'
        : res.user.trader ? '#/dashboard' : '#/';
      go(dest);
    } catch (ex) {
      err.textContent = ex.message;
      err.classList.remove('hide');
    }
  });
}

function pageRegister(app) {
  paintMobileNav('');
  setActiveNav('');
  const query = parseHash().query;
  const role = query.get('role') === 'trader' ? 'trader' : 'customer';
  const next = query.get('next') || '';

  app.innerHTML =
  '<div class="auth-wrap" style="max-width:560px"><div class="auth-card">' +
    '<h1 style="font-size:22px;margin-bottom:4px">حساب جديد</h1>' +
    '<p class="muted tiny" style="margin-bottom:16px">اختار نوع الحساب، وباقي البيانات دقيقة واحدة.</p>' +
    '<div class="role-toggle" id="roleToggle">' +
      '<button type="button" data-role="customer" class="' + (role === 'customer' ? 'on' : '') + '">أنا زبون</button>' +
      '<button type="button" data-role="trader" class="' + (role === 'trader' ? 'on' : '') + '">أنا تاجر</button>' +
    '</div>' +
    '<form id="regForm">' +
      '<div class="row-2">' +
        '<div class="field"><label class="label" for="rName">الاسم</label>' +
          '<input class="input" id="rName" required autocomplete="name"></div>' +
        '<div class="field"><label class="label" for="rPhone">الموبايل</label>' +
          '<input class="input" id="rPhone" inputmode="tel" placeholder="01xxxxxxxxx"></div>' +
      '</div>' +
      '<div class="field"><label class="label" for="rEmail">الإيميل</label>' +
        '<input class="input" id="rEmail" type="email" required autocomplete="email"></div>' +
      '<div class="field"><label class="label" for="rPass">الباسورد</label>' +
        '<input class="input" id="rPass" type="password" minlength="6" required autocomplete="new-password">' +
        '<span class="hint">٦ حروف على الأقل.</span></div>' +
      '<div id="traderFields" class="' + (role === 'trader' ? '' : 'hide') + '">' +
        '<div style="border-top:1px solid var(--line);margin:6px 0 14px"></div>' +
        '<div class="row-2">' +
          '<div class="field"><label class="label" for="rStore">اسم المتجر</label>' +
            '<input class="input" id="rStore" placeholder="مثال: تِك نينجا"></div>' +
          '<div class="field"><label class="label" for="rCity">المدينة</label>' +
            '<input class="input" id="rCity" placeholder="القاهرة"></div>' +
        '</div>' +
        '<div class="field"><label class="label" for="rCat">القسم الأساسي</label>' +
          '<select class="select" id="rCat">' +
            [['electronics', 'إلكترونيات'], ['fashion', 'أزياء'], ['home', 'منزل وديكور'],
             ['beauty', 'جمال وعناية'], ['sports', 'رياضة'], ['kids', 'أطفال'], ['handmade', 'هاند ميد']]
              .map(([v, l]) => '<option value="' + v + '">' + l + '</option>').join('') +
          '</select></div>' +
        '<div class="field"><label class="label" for="rBio">نبذة عن المتجر</label>' +
          '<textarea class="textarea" id="rBio" style="min-height:90px" placeholder="بتبيع إيه؟ وإيه اللي يميزك؟"></textarea></div>' +
        '<p class="hint" style="margin-bottom:12px">حساب التاجر بيتراجع من الإدارة قبل ما يظهر في الموقع.</p>' +
      '</div>' +
      '<div class="err hide" id="rErr"></div>' +
      '<button class="btn btn-primary btn-block" type="submit">إنشاء الحساب</button>' +
    '</form>' +
    '<p class="muted tiny" style="text-align:center;margin-top:16px">عندك حساب؟ ' +
      '<a href="#/login" style="color:var(--cyan)">دخول</a></p>' +
  '</div></div>';

  let currentRole = role;
  $$('#roleToggle button').forEach((b) => b.addEventListener('click', () => {
    currentRole = b.dataset.role;
    $$('#roleToggle button').forEach((x) => x.classList.toggle('on', x === b));
    $('#traderFields').classList.toggle('hide', currentRole !== 'trader');
  }));

  $('#regForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#rErr');
    err.classList.add('hide');
    const body = {
      name: $('#rName').value.trim(),
      phone: $('#rPhone').value.trim(),
      email: $('#rEmail').value.trim(),
      password: $('#rPass').value,
      role: currentRole,
    };
    if (currentRole === 'trader') {
      body.storeName = $('#rStore').value.trim();
      body.city = $('#rCity').value.trim();
      body.category = $('#rCat').value;
      body.bio = $('#rBio').value.trim();
    }
    try {
      const res = await api('/api/auth/register', { method: 'POST', body });
      state.user = res.user;
      renderAccount();
      toast('تم إنشاء الحساب', 'ok');
      if (next === 'checkout') return go('#/checkout');
      if (currentRole === 'trader') {
        openModal('' +
          '<div class="modal-head"><h3>تم إنشاء حساب التاجر</h3></div>' +
          '<div class="modal-body"><p class="muted">طلبك وصل للإدارة وهيراجعوه. بعد الموافقة تقدر تضيف منتجاتك وتستقبل طلبات.</p>' +
          '<p class="muted tiny" style="margin-top:10px">تقدر من دلوقتي تجهّز بيانات متجرك من لوحة التاجر.</p></div>' +
          '<div class="modal-foot"><a class="btn btn-primary" href="#/dashboard">لوحة التاجر</a></div>');
        return;
      }
      go('#/');
    } catch (ex) {
      err.textContent = ex.message;
      err.classList.remove('hide');
    }
  });
}

async function pageAccount(app) {
  paintMobileNav('account');
  setActiveNav('');
  if (!state.user) {
    app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:520px">' +
      emptyState('سجّل دخولك', 'بيانات حسابك وإعداداته هنا.', '<a class="btn btn-primary btn-sm" style="margin-top:14px" href="#/login">دخول</a>') + '</div>';
    return;
  }
  const u = state.user;
  const t = u.trader;
  app.innerHTML =
  '<div class="wrap" style="padding:26px 0 40px;max-width:760px">' +
    '<div class="panel"><div class="panel-body">' +
      '<div class="rowflex" style="gap:14px;margin-bottom:18px">' +
        '<span class="avatar" style="width:62px;height:62px;border-radius:18px;font-size:22px">' + esc(initials(u.name)) + '</span>' +
        '<div><h2 style="font-size:19px">' + esc(u.name) + '</h2>' +
          '<p class="dim tiny">' + esc(u.email) + ' · ' +
            (u.role === 'trader' ? 'حساب تاجر' : u.role === 'admin' ? 'إدارة' : 'زبون') + '</p></div>' +
      '</div>' +
      '<form id="accForm">' +
        '<div class="row-2">' +
          '<div class="field"><label class="label" for="aName">الاسم</label>' +
            '<input class="input" id="aName" value="' + esc(u.name) + '"></div>' +
          '<div class="field"><label class="label" for="aPhone">الموبايل</label>' +
            '<input class="input" id="aPhone" value="' + esc(u.phone || '') + '"></div>' +
        '</div>' +
        (t ? '<div class="field"><label class="label" for="aStore">اسم المتجر</label>' +
          '<input class="input" id="aStore" value="' + esc(t.storeName) + '"></div>' +
          '<div class="field"><label class="label" for="aBio">نبذة المتجر</label>' +
          '<textarea class="textarea" id="aBio">' + esc(t.bio) + '</textarea></div>' +
          '<div class="row-2"><div class="field"><label class="label" for="aCity">المدينة</label>' +
          '<input class="input" id="aCity" value="' + esc(t.city) + '"></div>' +
          '<div class="field"><label class="label" for="aWapp">واتساب</label>' +
          '<input class="input" id="aWapp" value="' + esc(t.whatsapp || '') + '"></div></div>' : '') +
        '<button class="btn btn-primary" type="submit">حفظ التغييرات</button>' +
      '</form>' +
    '</div></div>' +
    '<div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">' +
      '<a class="btn btn-ghost" href="#/orders">طلباتي</a>' +
      (t ? '<a class="btn btn-ghost" href="#/dashboard">لوحة التاجر</a>' : '<a class="btn btn-ghost" href="#/register?role=trader">افتح متجر</a>') +
      (u.role === 'admin' ? '<a class="btn btn-ghost" href="#/admin">لوحة الإدارة</a>' : '') +
      '<button class="btn btn-danger" id="logout2">خروج</button>' +
    '</div>' +
  '</div>';

  $('#accForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = { name: $('#aName').value.trim(), phone: $('#aPhone').value.trim() };
    if (t) {
      body.storeName = $('#aStore').value.trim();
      body.bio = $('#aBio').value.trim();
      body.city = $('#aCity').value.trim();
      body.whatsapp = $('#aWapp').value.trim();
    }
    try {
      const res = await api('/api/me', { method: 'PATCH', body });
      state.user = res.user;
      renderAccount();
      toast('تم الحفظ', 'ok');
    } catch (err) { toast(err.message, 'err'); }
  });
  $('#logout2').addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    state.user = null;
    renderAccount();
    go('#/');
  });
}
