/* ElNinja — cart, checkout, customer orders */
'use strict';

function shippingFor(subtotal) {
  return subtotal >= (BRAND.freeShippingOver || 1500) ? 0 : (BRAND.shippingFee || 45);
}

function pageCart(app) {
  paintMobileNav('cart');
  setActiveNav('');
  const sub = cartSubtotal();
  const ship = state.cart.length ? shippingFor(sub) : 0;

  app.innerHTML =
  '<div class="wrap"><div class="two-col">' +
    '<div>' +
      '<h1 style="font-size:24px;margin-bottom:14px">السلة</h1>' +
      (state.cart.length ? state.cart.map((l) =>
        '<div class="order-card"><div class="order-items">' +
          '<div class="order-line" style="align-items:flex-start">' +
            '<img src="' + esc(l.image) + '" alt="">' +
            '<div style="flex:1;min-width:0">' +
              '<a href="#/p/' + l.productId + '" style="font-weight:600">' + esc(l.title) + '</a>' +
              '<div class="dim tiny">' + esc(l.storeName) + '</div>' +
              '<div class="rowflex" style="margin-top:8px;gap:8px">' +
                '<div class="qty" style="height:34px"><button data-dec="' + l.productId + '" style="height:34px;width:34px">−</button>' +
                '<span style="min-width:34px;font-size:14px">' + l.qty + '</span>' +
                '<button data-inc="' + l.productId + '" style="height:34px;width:34px">+</button></div>' +
                '<button class="btn btn-sm btn-ghost" data-del="' + l.productId + '">' + I.trash + ' شيل</button>' +
              '</div>' +
            '</div>' +
            '<b class="num" style="white-space:nowrap">' + fmt(l.price * l.qty) + '</b>' +
          '</div>' +
        '</div></div>').join('')
        : emptyState('السلة فاضية', 'ابدأ من المنتجات المميزة أو دوّر على اللي محتاجه.',
            '<a class="btn btn-primary btn-sm" style="margin-top:14px" href="#/search">تصفّح المنتجات</a>')) +
    '</div>' +
    '<aside class="summary">' +
      '<h3 style="font-size:16px;margin-bottom:10px">ملخص الطلب</h3>' +
      '<div class="sum-row"><span>المجموع الفرعي</span><b class="num">' + fmt(sub) + '</b></div>' +
      '<div class="sum-row"><span>الشحن</span><b class="num">' + (ship ? fmt(ship) : 'مجاني') + '</b></div>' +
      (sub && sub < BRAND.freeShippingOver && state.cart.length
        ? '<p class="hint" style="margin-top:6px">باقي ' + fmt(BRAND.freeShippingOver - sub) + ' وتوصيلك يبقى مجاني.</p>' : '') +
      '<div class="sum-row total"><span>الإجمالي</span><span class="num">' + fmt(sub + ship) + '</span></div>' +
      '<button class="btn btn-primary btn-block" id="toCheckout" style="margin-top:14px"' + (state.cart.length ? '' : ' disabled') + '>كمّل الطلب</button>' +
      '<p class="dim tiny" style="margin-top:10px">الدفع عند الاستلام. بتختار العنوان في الخطوة الجاية.</p>' +
    '</aside>' +
  '</div></div>';

  $$('[data-inc]').forEach((b) => b.addEventListener('click', () => {
    const l = state.cart.find((x) => x.productId === b.dataset.inc);
    setQty(b.dataset.inc, l.qty + 1); render();
  }));
  $$('[data-dec]').forEach((b) => b.addEventListener('click', () => {
    const l = state.cart.find((x) => x.productId === b.dataset.dec);
    setQty(b.dataset.dec, l.qty - 1); render();
  }));
  $$('[data-del]').forEach((b) => b.addEventListener('click', () => {
    state.cart = state.cart.filter((x) => x.productId !== b.dataset.del);
    saveCart(); render();
  }));
  const btn = $('#toCheckout');
  if (btn) btn.addEventListener('click', () => go('#/checkout'));
}

function pageCheckout(app) {
  paintMobileNav('cart');
  setActiveNav('');
  if (!state.user) {
    app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:520px">' +
      emptyState('محتاج تسجّل دخول', 'الطلب محتاج حساب زبون عشان تقدر تتابعه وتقيّم التاجر بعد الاستلام.',
        '<div style="display:flex;gap:10px;justify-content:center;margin-top:16px">' +
        '<a class="btn btn-primary btn-sm" href="#/login?next=checkout">دخول</a>' +
        '<a class="btn btn-ghost btn-sm" href="#/register?role=customer&next=checkout">حساب جديد</a></div>') +
      '</div>';
    return;
  }
  if (state.user.role !== 'customer') {
    app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:520px">' +
      emptyState('الشراء لحسابات الزباين', 'إنت داخل بحساب تاجر. سجّل بحساب زبون عشان تقدر تشتري.',
        '<a class="btn btn-ghost btn-sm" style="margin-top:14px" href="#/dashboard">لوحة متجري</a>') + '</div>';
    return;
  }
  if (!state.cart.length) {
    app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:520px">' +
      emptyState('السلة فاضية', 'ضيف منتجات الأول.', '<a class="btn btn-primary btn-sm" style="margin-top:14px" href="#/search">تصفّح</a>') + '</div>';
    return;
  }

  const sub = cartSubtotal();
  const ship = shippingFor(sub);
  const groups = {};
  state.cart.forEach((l) => { groups[l.storeName] = (groups[l.storeName] || 0) + 1; });

  app.innerHTML =
  '<div class="wrap"><div class="two-col">' +
    '<div>' +
      '<h1 style="font-size:24px;margin-bottom:6px">إتمام الطلب</h1>' +
      '<p class="muted tiny" style="margin-bottom:18px">هيتم إنشاء طلب منفصل لكل متجر (' + Object.keys(groups).length + ' متجر).</p>' +
      '<form class="panel"><div class="panel-body">' +
        '<div class="row-2">' +
          '<div class="field"><label class="label" for="cName">اسم المستلم</label>' +
            '<input class="input" id="cName" value="' + esc(state.user.name) + '" required></div>' +
          '<div class="field"><label class="label" for="cPhone">رقم الموبايل</label>' +
            '<input class="input" id="cPhone" inputmode="tel" value="' + esc(state.user.phone || '') + '" placeholder="01xxxxxxxxx" required></div>' +
        '</div>' +
        '<div class="field"><label class="label" for="cCity">المحافظة / المدينة</label>' +
          '<input class="input" id="cCity" placeholder="مثال: الإسكندرية" required></div>' +
        '<div class="field"><label class="label" for="cAddr">العنوان بالتفصيل</label>' +
          '<textarea class="textarea" id="cAddr" placeholder="الشارع، رقم العمارة، الدور، علامة مميزة" required></textarea></div>' +
        '<div class="field"><label class="label" for="cNotes">ملاحظات للتاجر (اختياري)</label>' +
          '<textarea class="textarea" id="cNotes" style="min-height:80px" placeholder="وقت التوصيل المناسب، تعليمات التغليف…"></textarea></div>' +
        '<button class="btn btn-primary btn-block" type="submit" id="placeBtn">تأكيد الطلب — ' + fmt(sub + ship) + '</button>' +
        '<p class="dim tiny" style="margin-top:10px">بالضغط على تأكيد، الطلب بيتبعت للتاجر ويظهر في "طلباتي". الدفع عند الاستلام.</p>' +
      '</div></form>' +
    '</div>' +
    '<aside class="summary">' +
      '<h3 style="font-size:16px;margin-bottom:10px">الطلب</h3>' +
      state.cart.map((l) => '<div class="sum-row" style="align-items:flex-start"><span style="color:var(--text)">' +
        esc(l.title) + ' <span class="dim">×' + l.qty + '</span></span><b class="num">' + fmt(l.price * l.qty) + '</b></div>').join('') +
      '<div class="sum-row" style="border-top:1px solid var(--line);margin-top:8px;padding-top:12px"><span>المجموع</span><b class="num">' + fmt(sub) + '</b></div>' +
      '<div class="sum-row"><span>الشحن</span><b class="num">' + (ship ? fmt(ship) : 'مجاني') + '</b></div>' +
      '<div class="sum-row total"><span>الإجمالي</span><span class="num">' + fmt(sub + ship) + '</span></div>' +
    '</aside>' +
  '</div></div>';

  $('form.panel').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#placeBtn');
    btn.disabled = true;
    btn.textContent = 'بيتم إنشاء الطلب…';
    try {
      const res = await api('/api/orders', {
        method: 'POST',
        body: {
          items: state.cart.map((l) => ({ productId: l.productId, qty: l.qty })),
          name: $('#cName').value.trim(),
          phone: $('#cPhone').value.trim(),
          city: $('#cCity').value.trim(),
          address: $('#cAddr').value.trim(),
          notes: $('#cNotes').value.trim(),
        },
      });
      state.cart = [];
      saveCart();
      const codes = res.orders.map((o) => o.code).join(' · ');
      openModal('' +
        '<div class="modal-head"><h3>تم إنشاء الطلب ✓</h3></div>' +
        '<div class="modal-body">' +
          '<p class="muted">أرقام الطلبات: <b style="color:var(--cyan)">' + esc(codes) + '</b></p>' +
          '<p class="muted tiny" style="margin-top:10px">التاجر هيأكد الطلب ويبدأ الشحن. تقدر تتابع الحالة من "طلباتي"، وبعد التسليم تقيّم المتجر.</p>' +
        '</div>' +
        '<div class="modal-foot"><a class="btn btn-primary" href="#/orders">طلباتي</a>' +
        '<a class="btn btn-ghost" href="#/">كمّل تسوّق</a></div>', { dismissable: false });
      paintCartCount();
    } catch (err) {
      toast(err.message, 'err');
      btn.disabled = false;
      btn.textContent = 'تأكيد الطلب';
    }
  });
}

async function pageOrders(app) {
  paintMobileNav('orders');
  setActiveNav('');
  if (!state.user) {
    app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:520px">' +
      emptyState('سجّل دخولك', 'طلباتك بتظهر هنا بعد الدخول.',
        '<a class="btn btn-primary btn-sm" style="margin-top:14px" href="#/login">دخول</a>') + '</div>';
    return;
  }
  const { orders } = await api('/api/orders?scope=mine');
  app.innerHTML =
  '<div class="wrap" style="padding:26px 0 40px;max-width:900px">' +
    '<h1 style="font-size:24px;margin-bottom:4px">طلباتي</h1>' +
    '<p class="muted tiny" style="margin-bottom:18px">' + orders.length + ' طلب</p>' +
    (orders.length ? orders.map((o) =>
      '<div class="order-card">' +
        '<div class="order-head">' +
          '<div><b>' + esc(o.code) + '</b> <span class="dim tiny">· ' + timeAgo(o.createdAt) + '</span>' +
            '<div class="dim tiny">من ' + esc(o.traderName) + '</div></div>' +
          '<div class="rowflex">' + statusChip(o.status) +
            (o.status === 'new' ? '<button class="btn btn-sm btn-ghost" data-cancel="' + o.id + '">إلغاء</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="order-items">' + o.items.map((it) =>
          '<div class="order-line"><img src="' + esc(it.image) + '" alt="">' +
            '<div style="flex:1"><a href="#/p/' + it.productId + '" style="font-weight:600">' + esc(it.title) + '</a>' +
            '<div class="dim tiny">' + it.qty + ' × ' + fmt(it.price) + '</div></div>' +
            '<b class="num">' + fmt(it.lineTotal) + '</b></div>').join('') +
        '</div>' +
        '<div class="order-foot">' +
          '<span class="dim tiny">التوصيل: ' + esc(o.city) + ' — ' + esc(o.address) + '</span>' +
          '<b class="num">' + fmt(o.total) + '</b>' +
        '</div>' +
        '<div class="order-foot" style="background:transparent;border-top:1px solid var(--line)">' +
          '<div class="rowflex" style="gap:14px;flex-wrap:wrap">' +
            ['new', 'confirmed', 'shipped', 'delivered'].map((s, i) => {
              const idx = ['new', 'confirmed', 'shipped', 'delivered'].indexOf(o.status);
              const done = o.status === 'canceled' ? false : i <= idx;
              return '<span class="rowflex" style="gap:6px;color:' + (done ? 'var(--cyan)' : 'var(--dim)') + ';font-size:12.5px">' +
                (done ? I.check : '<span style="width:16px;height:16px;border:1.5px solid currentColor;border-radius:50%;display:inline-block"></span>') +
                STATUS_LABEL[s] + '</span>';
            }).join('<span style="color:var(--line-2)">—</span>') +
          '</div>' +
          '<a class="btn btn-sm btn-soft" href="#/s/' + esc(o.traderId) + '">زيارة المتجر</a>' +
        '</div>' +
      '</div>').join('')
      : emptyState('مفيش طلبات لسه', 'أول ما تطلب حاجة هتظهر هنا مع حالتها.',
          '<a class="btn btn-primary btn-sm" style="margin-top:14px" href="#/search">تصفّح المنتجات</a>')) +
  '</div>';

  $$('[data-cancel]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('تلغي الطلب ده؟')) return;
    try {
      await api('/api/orders/' + b.dataset.cancel + '/status', { method: 'PATCH', body: { status: 'canceled' } });
      toast('تم إلغاء الطلب', 'ok');
      render();
    } catch (err) { toast(err.message, 'err'); }
  }));
}
