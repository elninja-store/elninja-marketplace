/* ElNinja — admin dashboard */
'use strict';

async function pageAdmin(app) {
  paintMobileNav('');
  setActiveNav('');
  if (!state.user) {
    app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:520px">' +
      emptyState('دخول الإدارة', 'لوحة الإدارة متاحة لحساب الأدمن فقط.',
        '<a class="btn btn-primary btn-sm" style="margin-top:14px" href="#/login">دخول</a>') + '</div>';
    return;
  }
  if (state.user.role !== 'admin') {
    app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:520px">' +
      emptyState('الصفحة دي للإدارة', 'الحساب ده مش حساب إدارة.',
        '<a class="btn btn-ghost btn-sm" style="margin-top:14px" href="#/">رجوع للرئيسية</a>') + '</div>';
    return;
  }

  const tab = parseHash().query.get('tab') || 'pending';
  const overview = await api('/api/admin/overview');
  const [tradersRes, ordersRes] = await Promise.all([
    api('/api/admin/traders?status=all'),
    api('/api/orders?scope=all'),
  ]);
  const s = overview.stats;
  const pending = overview.pendingTraders;

  const tabs = [
    ['pending', 'طلبات الانضمام (' + pending.length + ')', I.shield],
    ['traders', 'التجار (' + tradersRes.traders.length + ')', I.store],
    ['orders', 'الطلبات (' + ordersRes.orders.length + ')', I.truck],
    ['overview', 'نظرة عامة', I.chart],
  ];

  app.innerHTML =
  '<div class="wrap"><div class="shell">' +
    '<aside class="side">' +
      '<div style="padding:10px 12px 14px;border-bottom:1px solid var(--line);margin-bottom:8px">' +
        '<div style="font-weight:600;font-size:14px">لوحة الإدارة</div>' +
        '<div class="dim tiny">ElNinja</div></div>' +
      tabs.map(([k, label, ico]) =>
        '<a href="#/admin?tab=' + k + '" class="' + (tab === k ? 'on' : '') + '">' + ico + ' ' + label + '</a>').join('') +
      '<a href="#/">' + I.home + ' الموقع</a>' +
    '</aside>' +
    '<div>' +
      '<div class="stat-grid">' +
        '<div class="stat accent"><b>' + pending.length + '</b><span>مستني موافقة</span></div>' +
        '<div class="stat"><b>' + s.traders + '</b><span>متجر معتمد</span></div>' +
        '<div class="stat"><b>' + s.products + '</b><span>منتج</span></div>' +
        '<div class="stat"><b>' + fmt(s.revenue) + '</b><span>إجمالي المبيعات</span></div>' +
      '</div>' +
      renderAdminTab(tab, pending, tradersRes.traders, ordersRes.orders, overview) +
    '</div>' +
  '</div></div>';

  bindAdminEvents();
}

function renderAdminTab(tab, pending, traders, orders, overview) {
  if (tab === 'pending') {
    return '<div class="panel"><div class="panel-head"><h3>طلبات انضمام التجار</h3>' +
      '<span class="dim tiny">راجع البيانات قبل الموافقة</span></div>' +
      '<div class="panel-body">' +
      (pending.length ? pending.map((t) =>
        '<div class="queue-card">' +
          '<div>' +
            '<div class="rowflex" style="gap:10px">' +
              '<span class="avatar" style="width:44px;height:44px;border-radius:12px">' +
                (t.logo ? '<img src="' + esc(t.logo) + '" alt="">' : esc(initials(t.storeName))) + '</span>' +
              '<div><h4>' + esc(t.storeName) + '</h4>' +
                '<div class="qmeta">' + esc(t.ownerName) + ' · ' + esc(t.ownerEmail) + ' · ' + esc(t.city) +
                ' · طلب ' + timeAgo(t.createdAt) + '</div></div>' +
            '</div>' +
            '<p class="qbio">' + esc(t.bio || 'مفيش نبذة.') + '</p>' +
          '</div>' +
          '<div class="qactions">' +
            '<button class="btn btn-sm btn-ok" data-approve="' + t.id + '">' + I.check + ' موافقة</button>' +
            '<button class="btn btn-sm btn-danger" data-reject="' + t.id + '">' + I.x + ' رفض</button>' +
          '</div>' +
        '</div>').join('')
        : emptyState('مفيش طلبات معلّقة', 'كل طلبات التجار اتراجعت.')) +
      '</div></div>';
  }

  if (tab === 'traders') {
    return '<div class="panel"><div class="panel-head"><h3>كل التجار</h3></div>' +
      '<div class="panel-body" style="padding:0">' +
      '<table class="table"><thead><tr><th>المتجر</th><th>المالك</th><th>منتجات</th><th>تقييم</th><th>الحالة</th><th></th></tr></thead><tbody>' +
      traders.map((t) => '<tr>' +
        '<td><div class="rowflex"><span class="avatar" style="width:34px;height:34px;border-radius:9px;font-size:13px">' +
          (t.logo ? '<img src="' + esc(t.logo) + '" alt="">' : esc(initials(t.storeName))) + '</span>' +
          '<div><a href="#/s/' + esc(t.slug) + '" style="font-weight:600">' + esc(t.storeName) + '</a>' +
          '<div class="dim tiny">' + esc(t.city) + '</div></div></div></td>' +
        '<td>' + esc(t.ownerName) + '</td>' +
        '<td>' + t.productCount + '</td>' +
        '<td class="num">' + (t.ratingCount ? t.rating + ' (' + t.ratingCount + ')' : '—') + '</td>' +
        '<td>' + statusChip(t.status) + '</td>' +
        '<td>' + (t.status === 'pending'
          ? '<div class="rowflex"><button class="btn btn-sm btn-ok" data-approve="' + t.id + '">موافقة</button>' +
            '<button class="btn btn-sm btn-danger" data-reject="' + t.id + '">رفض</button></div>'
          : (t.status === 'approved' ? '<button class="btn btn-sm btn-ghost" data-suspend="' + t.id + '">إيقاف</button>'
             : '<button class="btn btn-sm btn-ok" data-approve="' + t.id + '">اعتماد</button>')) + '</td>' +
      '</tr>').join('') + '</tbody></table></div></div>';
  }

  if (tab === 'orders') {
    return '<div class="panel"><div class="panel-head"><h3>كل الطلبات</h3>' +
      '<span class="dim tiny">' + orders.length + ' طلب</span></div>' +
      '<div class="panel-body" style="padding:0">' +
      (orders.length ? '<table class="table"><thead><tr><th>الطلب</th><th>المتجر</th><th>العميل</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>' +
        orders.map((o) => '<tr><td><b>' + esc(o.code) + '</b><div class="dim tiny">' + timeAgo(o.createdAt) + '</div></td>' +
          '<td>' + esc(o.traderName) + '</td><td>' + esc(o.customerName) + '</td>' +
          '<td class="num">' + fmt(o.total) + '</td><td>' + statusChip(o.status) + '</td></tr>').join('') +
        '</tbody></table>' : '<p class="muted" style="padding:18px">مفيش طلبات.</p>') +
      '</div></div>';
  }

  return '<div class="panel"><div class="panel-head"><h3>نظرة عامة على المنصة</h3></div>' +
    '<div class="panel-body">' +
      '<div class="stat-grid" style="margin-bottom:0">' +
        '<div class="stat"><b>' + overview.stats.customers + '</b><span>زبون مسجّل</span></div>' +
        '<div class="stat"><b>' + overview.stats.orders + '</b><span>طلب</span></div>' +
        '<div class="stat"><b>' + overview.stats.traders + '</b><span>متجر</span></div>' +
        '<div class="stat"><b>' + fmt(overview.stats.revenue) + '</b><span>مبيعات</span></div>' +
      '</div>' +
      '<h4 style="font-size:14px;margin:20px 0 10px">آخر الطلبات</h4>' +
      '<table class="table"><tbody>' + overview.recentOrders.map((o) =>
        '<tr><td><b>' + esc(o.code) + '</b></td><td>' + esc(o.traderName) + '</td>' +
        '<td class="num">' + fmt(o.total) + '</td><td>' + statusChip(o.status) + '</td></tr>').join('') +
      '</tbody></table>' +
    '</div></div>';
}

function bindAdminEvents() {
  $$('[data-approve]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await api('/api/admin/traders/' + b.dataset.approve + '/decision', { method: 'POST', body: { action: 'approve' } });
      toast('تم اعتماد المتجر', 'ok');
      render();
    } catch (err) { toast(err.message, 'err'); }
  }));
  $$('[data-reject]').forEach((b) => b.addEventListener('click', () => {
    openModal('' +
      '<div class="modal-head"><h3>رفض طلب المتجر</h3>' +
        '<button class="iconbtn" onclick="closeModal()" aria-label="إغلاق">' + I.x + '</button></div>' +
      '<div class="modal-body"><div class="field"><label class="label" for="rejReason">سبب الرفض</label>' +
        '<textarea class="textarea" id="rejReason" placeholder="مثال: بيانات المتجر غير مكتملة، أو مفيش منتجات واضحة."></textarea>' +
        '<span class="hint">السبب بيظهر للتاجر في لوحته.</span></div></div>' +
      '<div class="modal-foot"><button class="btn btn-danger" id="doReject">تأكيد الرفض</button>' +
        '<button class="btn btn-ghost" onclick="closeModal()">إلغاء</button></div>');
    $('#doReject').addEventListener('click', async () => {
      try {
        await api('/api/admin/traders/' + b.dataset.reject + '/decision', {
          method: 'POST', body: { action: 'reject', reason: $('#rejReason').value.trim() },
        });
        closeModal();
        toast('تم رفض الطلب', 'ok');
        render();
      } catch (err) { toast(err.message, 'err'); }
    });
  }));
  $$('[data-suspend]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('توقف المتجر مؤقتًا؟')) return;
    try {
      await api('/api/admin/traders/' + b.dataset.suspend + '/decision', { method: 'POST', body: { action: 'suspend' } });
      toast('تم إيقاف المتجر', 'ok');
      render();
    } catch (err) { toast(err.message, 'err'); }
  }));
}
