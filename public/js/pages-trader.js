/* ElNinja — trader dashboard */
'use strict';

async function pageDashboard(app) {
  paintMobileNav('');
  setActiveNav('');
  if (!state.user) {
    app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:520px">' +
      emptyState('سجّل دخولك', 'لوحة التاجر متاحة بعد الدخول.', '<a class="btn btn-primary btn-sm" style="margin-top:14px" href="#/login">دخول</a>') + '</div>';
    return;
  }
  if (!state.user.trader) {
    app.innerHTML = '<div class="wrap" style="padding:40px 0;max-width:560px">' +
      emptyState('مفيش متجر مرتبط بالحساب', 'لو عايز تبيع على ElNinja، افتح متجر وانتظر موافقة الإدارة.',
        '<a class="btn btn-primary btn-sm" style="margin-top:14px" href="#/register?role=trader">افتح متجر</a>') + '</div>';
    return;
  }

  const data = await api('/api/dashboard');
  const t = data.trader;
  const tab = parseHash().query.get('tab') || 'overview';
  const pending = t.status === 'pending';
  const rejected = t.status === 'rejected';

  const tabs = [
    ['overview', 'نظرة عامة', I.chart],
    ['products', 'منتجاتي (' + data.products.length + ')', I.box],
    ['orders', 'الطلبات (' + data.orders.length + ')', I.truck],
    ['reviews', 'التقييمات (' + data.reviews.length + ')', I.star2],
    ['settings', 'إعدادات المتجر', I.store],
  ];

  app.innerHTML =
  '<div class="wrap"><div class="shell">' +
    '<aside class="side">' +
      '<div style="padding:10px 12px 14px;border-bottom:1px solid var(--line);margin-bottom:8px">' +
        '<div class="rowflex"><span class="avatar" style="width:38px;height:38px;border-radius:11px">' +
          (t.logo ? '<img src="' + esc(t.logo) + '" alt="">' : esc(initials(t.storeName))) + '</span>' +
          '<div style="min-width:0"><div style="font-weight:600;font-size:14px">' + esc(t.storeName) + '</div>' +
          '<div class="dim tiny">' + (pending ? 'مستني الموافقة' : rejected ? 'مرفوض' : 'متجر معتمد') + '</div></div></div>' +
      '</div>' +
      tabs.map(([k, label, ico]) =>
        '<a href="#/dashboard?tab=' + k + '" class="' + (tab === k ? 'on' : '') + '">' + ico + ' ' + label + '</a>').join('') +
      '<a href="#/s/' + esc(t.slug) + '">' + I.search + ' شوف المتجر</a>' +
    '</aside>' +
    '<div>' +
      (pending ? '<div class="panel" style="margin-bottom:16px;border-color:rgba(255,176,32,.35)"><div class="panel-body">' +
        '<div class="rowflex" style="gap:10px"><span style="color:var(--warn)">' + I.shield + '</span>' +
        '<div><b>متجرك مستني موافقة الإدارة.</b>' +
        '<p class="muted tiny">هيظهر في الموقع بعد الموافقة. تقدر تجهّز منتجاتك من دلوقتي، وهتتنشر أول ما يتم الاعتماد.</p></div></div>' +
        '</div></div>' : '') +
      (rejected ? '<div class="panel" style="margin-bottom:16px;border-color:rgba(255,93,93,.35)"><div class="panel-body">' +
        '<b>الطلب مرفوض.</b><p class="muted tiny">السبب: ' + esc(t.rejectReason) + '</p></div></div>' : '') +
      renderDashTab(tab, data, t) +
    '</div>' +
  '</div></div>';

  bindDashEvents(tab, data, t);
}

function renderDashTab(tab, data, t) {
  if (tab === 'overview') {
    const s = data.stats;
    const recent = data.orders.slice(0, 4);
    return '' +
      '<div class="stat-grid">' +
        '<div class="stat accent"><b>' + fmt(s.revenue) + '</b><span>إجمالي المبيعات</span></div>' +
        '<div class="stat"><b>' + s.orders + '</b><span>طلبات</span></div>' +
        '<div class="stat"><b>' + s.newOrders + '</b><span>طلبات جديدة</span></div>' +
        '<div class="stat"><b>' + (s.rating || '—') + '</b><span>تقييم المتجر (' + data.rating.count + ')</span></div>' +
      '</div>' +
      '<div class="panel"><div class="panel-head"><h3>آخر الطلبات</h3>' +
        '<a class="link-more" href="#/dashboard?tab=orders">كل الطلبات ' + I.arrow + '</a></div>' +
        '<div class="panel-body" style="padding:0">' +
        (recent.length ? '<table class="table"><thead><tr><th>الطلب</th><th>العميل</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>' +
          recent.map((o) => '<tr><td><b>' + esc(o.code) + '</b><div class="dim tiny">' + timeAgo(o.createdAt) + '</div></td>' +
            '<td>' + esc(o.customerName) + '</td><td class="num">' + fmt(o.total) + '</td>' +
            '<td>' + statusChip(o.status) + '</td></tr>').join('') + '</tbody></table>'
          : '<p class="muted" style="padding:18px">لسه مفيش طلبات.</p>') +
        '</div></div>';
  }

  if (tab === 'products') {
    return '<div class="panel"><div class="panel-head"><h3>منتجاتي</h3>' +
      '<button class="btn btn-primary btn-sm" id="addProduct">' + I.plus + ' منتج جديد</button></div>' +
      '<div class="panel-body" style="padding:0">' +
      (data.products.length ? '<table class="table"><thead><tr><th>المنتج</th><th>السعر</th><th>المخزون</th><th>الحالة</th><th></th></tr></thead><tbody>' +
        data.products.map((p) => '<tr>' +
          '<td><div class="rowflex"><img class="thumb" src="' + esc((p.images || [])[0] || '') + '" alt="">' +
            '<div><div style="font-weight:600">' + esc(p.title) + '</div>' +
            '<div class="dim tiny">' + esc(p.category) + ' · ' + p.sales + ' مبيع</div></div></div></td>' +
          '<td class="num">' + fmt(p.price) + '</td>' +
          '<td>' + p.stock + '</td>' +
          '<td>' + (p.status === 'active' ? '<span class="status delivered">ظاهر</span>' : '<span class="status canceled">مخفي</span>') + '</td>' +
          '<td><div class="rowflex"><button class="btn btn-sm btn-ghost" data-edit="' + p.id + '">' + I.edit + '</button>' +
            '<button class="btn btn-sm btn-danger" data-del="' + p.id + '">' + I.trash + '</button></div></td>' +
        '</tr>').join('') + '</tbody></table>'
        : '<p class="muted" style="padding:18px">لسه مفيش منتجات. اضغط "منتج جديد" وابدأ.</p>') +
      '</div></div>';
  }

  if (tab === 'orders') {
    return (data.orders.length ? data.orders.map((o) => {
      const next = { new: 'confirmed', confirmed: 'shipped', shipped: 'delivered' }[o.status];
      return '<div class="order-card">' +
        '<div class="order-head"><div><b>' + esc(o.code) + '</b>' +
          '<span class="dim tiny"> · ' + timeAgo(o.createdAt) + '</span>' +
          '<div class="dim tiny">' + esc(o.customerName) + ' · ' + esc(o.phone) + '</div></div>' +
          statusChip(o.status) + '</div>' +
        '<div class="order-items">' + o.items.map((it) =>
          '<div class="order-line"><img src="' + esc(it.image) + '" alt="">' +
          '<div style="flex:1"><div style="font-weight:600">' + esc(it.title) + '</div>' +
          '<div class="dim tiny">' + it.qty + ' × ' + fmt(it.price) + '</div></div>' +
          '<b class="num">' + fmt(it.lineTotal) + '</b></div>').join('') + '</div>' +
        '<div class="order-foot"><span class="dim tiny">' + esc(o.city) + ' — ' + esc(o.address) +
          (o.notes ? ' · ملاحظات: ' + esc(o.notes) : '') + '</span>' +
          '<b class="num">' + fmt(o.total) + '</b></div>' +
        '<div class="order-foot" style="background:transparent;border-top:1px solid var(--line)">' +
          '<div class="rowflex">' +
            (next ? '<button class="btn btn-sm btn-primary" data-advance="' + o.id + '" data-to="' + next + '">' +
              (next === 'confirmed' ? 'أكّد الطلب' : next === 'shipped' ? 'اتشحن' : 'تم التسليم') + '</button>' : '') +
            (o.status !== 'canceled' && o.status !== 'delivered'
              ? '<button class="btn btn-sm btn-danger" data-advance="' + o.id + '" data-to="canceled">إلغاء</button>' : '') +
          '</div>' +
          '<span class="dim tiny">' + (o.timeline || []).map((x) => STATUS_LABEL[x.status] || x.status).join(' ← ') + '</span>' +
        '</div>' +
      '</div>';
    }).join('') : emptyState('مفيش طلبات لسه', 'أول ما حد يطلب من متجرك هيظهر هنا.'));
  }

  if (tab === 'reviews') {
    return '<div class="panel"><div class="panel-head"><h3>تقييمات الزباين</h3>' +
      '<span class="rowflex" style="gap:8px">' + starsHtml(data.rating.avg) +
      '<b>' + (data.rating.avg || '—') + '</b><span class="dim tiny">(' + data.rating.count + ')</span></span></div>' +
      '<div class="panel-body">' +
      (data.reviews.length ? data.reviews.map((r) =>
        '<div class="review"><div class="review-head">' +
          '<span class="av">' + esc(initials(r.customerName)) + '</span>' +
          '<div style="flex:1"><div class="who">' + esc(r.customerName) + '</div>' +
          '<div class="rowflex" style="gap:8px">' + starsHtml(r.rating) +
          '<span class="dim tiny">' + timeAgo(r.createdAt) + '</span>' +
          (r.verifiedPurchase ? '<span class="verified">شراء موثّق</span>' : '') + '</div></div></div>' +
        '<p>' + esc(r.comment) + '</p></div>').join('')
        : '<p class="muted">لسه مفيش تقييمات.</p>') +
      '</div></div>';
  }

  // settings
  return '<div class="panel"><div class="panel-head"><h3>إعدادات المتجر</h3></div><div class="panel-body">' +
    '<form id="storeForm">' +
      '<div class="field"><label class="label" for="sName">اسم المتجر</label>' +
        '<input class="input" id="sName" value="' + esc(t.storeName) + '"></div>' +
      '<div class="row-2">' +
        '<div class="field"><label class="label" for="sCity">المدينة</label>' +
          '<input class="input" id="sCity" value="' + esc(t.city) + '"></div>' +
        '<div class="field"><label class="label" for="sPhone">رقم التواصل</label>' +
          '<input class="input" id="sPhone" value="' + esc(t.phone) + '"></div>' +
      '</div>' +
      '<div class="field"><label class="label" for="sBio">نبذة المتجر</label>' +
        '<textarea class="textarea" id="sBio">' + esc(t.bio) + '</textarea></div>' +
      '<button class="btn btn-primary" type="submit">حفظ</button>' +
    '</form></div></div>';
}

function bindDashEvents(tab, data, t) {
  const app = $('#app');
  if (tab === 'products') {
    $('#addProduct').addEventListener('click', () => productModal(null, t));
    $$('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      const p = data.products.find((x) => x.id === b.dataset.edit);
      productModal(p, t);
    }));
    $$('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('تشيل المنتج من العرض؟')) return;
      try {
        await api('/api/products/' + b.dataset.del, { method: 'DELETE' });
        toast('تم حذف المنتج', 'ok');
        render();
      } catch (err) { toast(err.message, 'err'); }
    }));
  }
  if (tab === 'orders') {
    $$('[data-advance]').forEach((b) => b.addEventListener('click', async () => {
      try {
        await api('/api/orders/' + b.dataset.advance + '/status', { method: 'PATCH', body: { status: b.dataset.to } });
        toast('تم تحديث حالة الطلب', 'ok');
        render();
      } catch (err) { toast(err.message, 'err'); }
    }));
  }
  if (tab === 'settings') {
    $('#storeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await api('/api/me', { method: 'PATCH', body: {
          storeName: $('#sName').value.trim(), city: $('#sCity').value.trim(),
          phone: $('#sPhone').value.trim(), bio: $('#sBio').value.trim(),
        } });
        state.user = res.user;
        renderAccount();
        toast('تم الحفظ', 'ok');
        render();
      } catch (err) { toast(err.message, 'err'); }
    });
  }
}

function productModal(product, trader) {
  const isEdit = !!product;
  const cats = [['electronics', 'إلكترونيات'], ['fashion', 'أزياء'], ['home', 'منزل وديكور'],
    ['beauty', 'جمال وعناية'], ['sports', 'رياضة'], ['kids', 'أطفال'], ['handmade', 'هاند ميد']];
  let images = (product && product.images) ? product.images.slice() : [];

  openModal('' +
    '<div class="modal-head"><h3>' + (isEdit ? 'تعديل المنتج' : 'منتج جديد') + '</h3>' +
      '<button class="iconbtn" onclick="closeModal()" aria-label="إغلاق">' + I.x + '</button></div>' +
    '<div class="modal-body">' +
      '<form id="prodForm">' +
        '<div class="field"><label class="label" for="pTitle">اسم المنتج</label>' +
          '<input class="input" id="pTitle" value="' + esc(product ? product.title : '') + '" required></div>' +
        '<div class="field"><label class="label" for="pDesc">الوصف</label>' +
          '<textarea class="textarea" id="pDesc" placeholder="الخامة، المقاسات، إيه اللي بيميزه…">' + esc(product ? product.description : '') + '</textarea></div>' +
        '<div class="row-2">' +
          '<div class="field"><label class="label" for="pPrice">السعر</label>' +
            '<input class="input" id="pPrice" type="number" min="1" step="1" value="' + (product ? product.price : '') + '" required></div>' +
          '<div class="field"><label class="label" for="pCompare">السعر قبل الخصم (اختياري)</label>' +
            '<input class="input" id="pCompare" type="number" min="0" step="1" value="' + (product && product.comparePrice ? product.comparePrice : '') + '"></div>' +
        '</div>' +
        '<div class="row-2">' +
          '<div class="field"><label class="label" for="pStock">المخزون</label>' +
            '<input class="input" id="pStock" type="number" min="0" step="1" value="' + (product ? product.stock : 10) + '"></div>' +
          '<div class="field"><label class="label" for="pCat">القسم</label>' +
            '<select class="select" id="pCat">' + cats.map(([v, l]) =>
              '<option value="' + v + '"' + ((product ? product.category : trader.category) === v ? ' selected' : '') + '>' + l + '</option>').join('') +
            '</select></div>' +
        '</div>' +
        '<div class="field"><span class="label">الصور (حتى ٥)</span>' +
          '<div class="rowflex" id="imgRow" style="flex-wrap:wrap;gap:8px"></div>' +
          '<label class="btn btn-ghost btn-sm" style="margin-top:8px;width:fit-content">' + I.plus + ' ضيف صورة' +
            '<input type="file" id="pFile" accept="image/*" multiple class="hide"></label>' +
          '<span class="hint">الصور بتتصغّر تلقائيًا قبل الرفع. أول صورة هي الرئيسية.</span>' +
        '</div>' +
        '<div class="err hide" id="pErr"></div>' +
      '</form>' +
    '</div>' +
    '<div class="modal-foot">' +
      '<button class="btn btn-primary" id="saveProd">' + (isEdit ? 'حفظ التعديلات' : 'نشر المنتج') + '</button>' +
      '<button class="btn btn-ghost" onclick="closeModal()">إلغاء</button>' +
    '</div>');

  const paintImages = () => {
    $('#imgRow').innerHTML = images.map((src, i) =>
      '<span style="position:relative"><img src="' + esc(src) + '" style="width:66px;height:66px;border-radius:10px;object-fit:cover;border:1px solid ' +
        (i === 0 ? 'var(--cyan)' : 'var(--line)') + '">' +
        '<button type="button" data-rmimg="' + i + '" style="position:absolute;top:-6px;inset-inline-end:-6px;width:20px;height:20px;border-radius:50%;border:0;background:var(--bad);color:#fff;cursor:pointer;font-size:11px;line-height:1">×</button></span>').join('');
    $$('[data-rmimg]').forEach((b) => b.addEventListener('click', () => {
      images.splice(Number(b.dataset.rmimg), 1); paintImages();
    }));
  };
  paintImages();

  $('#pFile').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 5 - images.length);
    for (const f of files) {
      try {
        const dataUrl = await fileToDataUrl(f, 1200);
        const res = await api('/api/upload', { method: 'POST', body: { dataUrl } });
        images.push(res.url);
        paintImages();
      } catch (err) { toast(err.message, 'err'); }
    }
    e.target.value = '';
  });

  $('#saveProd').addEventListener('click', async () => {
    const err = $('#pErr');
    err.classList.add('hide');
    const body = {
      title: $('#pTitle').value.trim(),
      description: $('#pDesc').value.trim(),
      price: Number($('#pPrice').value),
      comparePrice: Number($('#pCompare').value) || 0,
      stock: Number($('#pStock').value) || 0,
      category: $('#pCat').value,
      images,
    };
    if (body.title.length < 3) { err.textContent = 'اسم المنتج قصير'; err.classList.remove('hide'); return; }
    if (!(body.price > 0)) { err.textContent = 'السعر لازم يكون أكبر من صفر'; err.classList.remove('hide'); return; }
    try {
      if (isEdit) await api('/api/products/' + product.id, { method: 'PATCH', body });
      else await api('/api/products', { method: 'POST', body });
      closeModal();
      toast(isEdit ? 'تم تعديل المنتج' : 'تم نشر المنتج', 'ok');
      render();
    } catch (ex) {
      err.textContent = ex.message;
      err.classList.remove('hide');
    }
  });
}
