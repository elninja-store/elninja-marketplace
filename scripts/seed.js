'use strict';
/**
 * Seeds a demo database: traders, products, reviews and orders.
 * Runs automatically the first time the server starts (when data/db.json is missing).
 * Re-run manually:  node scripts/seed.js --write
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  return { salt, hash: crypto.scryptSync(String(password), salt, 64).toString('hex') };
}
const iso = (daysAgo, hour) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  if (hour != null) d.setHours(hour, 20, 0, 0);
  return d.toISOString();
};
let n = 0;
const id = (p) => p + '_seed' + String(++n).padStart(3, '0');

function buildSeed() {
  const db = {
    meta: { version: 1, createdAt: new Date().toISOString() },
    users: [], traders: [], products: [], reviews: [], orders: [], sessions: {},
  };

  const mkUser = (name, email, phone, role, password, createdAt) => {
    const u = { id: id('usr'), name, email, phone, role, createdAt, password: hashPassword(password) };
    db.users.push(u);
    return u;
  };

  /* ---------------- users ---------------- */
  const admin = mkUser('إدارة ElNinja', 'admin@elninja.store', '01000000000', 'admin', 'Admin@12345', iso(120));

  const mkTrader = (user, storeName, slug, category, city, bio, status, opts) => {
    const t = Object.assign({
      id: id('trd'), userId: user.id, storeName, slug, bio, city,
      phone: user.phone, whatsapp: user.phone, category,
      logo: '/img/t/' + slug + '.svg', cover: '/img/c/' + slug + '.svg',
      status, createdAt: opts.createdAt || iso(90), approvedAt: status === 'approved' ? (opts.approvedAt || iso(88)) : null,
      rejectReason: '',
    }, opts.extra || {});
    db.traders.push(t);
    return t;
  };

  const uTech = mkUser('كريم الشاذلي', 'tech@elninja.store', '01011223344', 'trader', '123456', iso(92));
  const uHome = mkUser('نور الجندي', 'home@elninja.store', '01099887766', 'trader', '123456', iso(80));
  const uStyle = mkUser('ياسمين فؤاد', 'style@elninja.store', '01122334455', 'trader', '123456', iso(64));
  const uScent = mkUser('عمر عادل', 'scent@elninja.store', '01233445566', 'trader', '123456', iso(50));
  const uPending1 = mkUser('هند مصطفى', 'handmade@elninja.store', '01555667788', 'trader', '123456', iso(2));
  const uPending2 = mkUser('محمود سامي', 'kids@elninja.store', '01277889900', 'trader', '123456', iso(1));

  const tTech = mkTrader(uTech, 'تِك نينجا', 'tech-ninja', 'electronics', 'القاهرة',
    'متجر متخصص في الأجهزة الصغيرة اللي بتفرق في يومك: سماعات، ساعات ذكية، وإكسسوارات مختارة واحدة واحدة. ضمان سنة على كل جهاز.', 'approved', {});
  const tHome = mkTrader(uHome, 'بيت الحرفة', 'beit-elherfa', 'home', 'الإسكندرية',
    'قطع منزلية من ورش مصرية صغيرة. سيراميك وأخشاب ونحاس، كل قطعة مصنوعة بإيد وبتتشحن في تغليف آمن.', 'approved', {});
  const tStyle = mkTrader(uStyle, 'ستايل كود', 'style-code', 'fashion', 'الجيزة',
    'شنط ونظارات بجودة جلد طبيعي وأسعار معقولة. بنختار الموديلات اللي بتعيش أكتر من موسم.', 'approved', {});
  const tScent = mkTrader(uScent, 'دار العطر', 'dar-el-otr', 'beauty', 'المنصورة',
    'عطور شرقية وزيوت عطرية معمولة بتركيز عالي، بتثبت اليوم كله. عينات متاحة قبل الشراء.', 'approved', {});

  mkTrader(uPending1, 'لمسة هاند ميد', 'lamsa-handmade', 'handmade', 'طنطا',
    'كروشيه وتطريز يدوي: مفارش، شنط صغيرة، وهدايا مخصصة بالاسم. كل حاجة بتتعمل بعد الطلب.',
    'pending', { createdAt: iso(2), extra: { logo: '', cover: '' } });
  mkTrader(uPending2, 'عالم الصغار', 'kids-world', 'kids', 'القاهرة',
    'ملابس وألعاب أطفال من ٠ لـ ٨ سنين، قطع قطن ١٠٠٪ ومستوردة من تركيا.',
    'pending', { createdAt: iso(1), extra: { logo: '', cover: '' } });

  const c1 = mkUser('مريم حسن', 'mariam@example.com', '01012345678', 'customer', '123456', iso(40));
  const c2 = mkUser('أحمد سمير', 'ahmed@example.com', '01198765432', 'customer', '123456', iso(30));
  const c3 = mkUser('سلمى رشدي', 'salma@example.com', '01234567890', 'customer', '123456', iso(20));
  const c4 = mkUser('زياد منير', 'ziad@example.com', '01566778899', 'customer', '123456', iso(10));

  /* ---------------- products ---------------- */
  const mkProduct = (trader, o) => {
    const p = {
      id: id('prd'), traderId: trader.id, title: o.title, description: o.description,
      price: o.price, comparePrice: o.comparePrice || 0, category: o.category || trader.category,
      images: ['/img/p/' + o.art + '.svg'], stock: o.stock, status: 'active',
      featured: !!o.featured, sales: o.sales || 0,
      createdAt: o.createdAt || iso(40), updatedAt: o.createdAt || iso(40),
    };
    db.products.push(p);
    return p;
  };

  const pHP = mkProduct(tTech, {
    art: 'headphones', title: 'سماعة لاسلكية Pro ANC', price: 2450, comparePrice: 2990, stock: 14, featured: true, sales: 61,
    description: 'عزل ضوضاء نشط، بطارية ٤٠ ساعة، وشحن سريع ١٠ دقايق تكفي ٥ ساعات. بتوصل بجهازين في نفس الوقت، وبتتطبق على الأذن براحة طول اليوم.',
  });
  const pWatch = mkProduct(tTech, {
    art: 'watch', title: 'ساعة نينجا الذكية S2', price: 1890, comparePrice: 2200, stock: 9, featured: true, sales: 38,
    description: 'شاشة AMOLED ١.٤٣ بوصة، مقاومة للماء، متابعة نبض ونوم و١٢٠ وضع رياضي، وبطارية ١٠ أيام في الاستخدام العادي. متوافقة مع أندرويد وiOS.',
  });
  const pSpeaker = mkProduct(tTech, {
    art: 'speaker', title: 'سبيكر بلوتوث محمول', price: 950, stock: 22, sales: 27,
    description: 'صوت ٢٠ وات، مقاوم للماء IPX7، وبطارية ١٢ ساعة. حجم صغير بيشيل في الشنطة وصوته يكفي أوضة كاملة.',
  });
  const pKeyboard = mkProduct(tTech, {
    art: 'keyboard', title: 'كيبورد ميكانيكي ٦٥٪', price: 1350, stock: 7, sales: 12,
    description: 'سويتشات بنفسجية، إضاءة RGB، وتوصيل بلوتوث أو سلكي. كيبورد عربي وإنجليزي، مناسب للشغل والجيمنج.',
  });

  const pLamp = mkProduct(tHome, {
    art: 'lamp', title: 'أباجورة نحاس يدوية', price: 780, stock: 11, featured: true, sales: 24,
    description: 'قاعدة نحاس مصنوعة في ورشة بالإسكندرية، غطاء كتان طبيعي، ومفتاح في السلك. طولها ٤٥ سم وبتدي ضوء دافي مناسب للقراية.',
  });
  const pMugs = mkProduct(tHome, {
    art: 'mug', title: 'طقم ٢ مج سيراميك', price: 420, comparePrice: 500, stock: 30, sales: 44,
    description: 'سيراميك مصري بطلاء مطفي، ٣٥٠ مل لكل مج، آمن في الميكروويف وغسالة الأطباق. بيتباع كطقم من اتنين.',
  });
  const pCushion = mkProduct(tHome, {
    art: 'cushion', title: 'وسادة كتان مطرزة', price: 260, stock: 25, sales: 33,
    description: 'غطاء كتان ٤٥×٤٥ سم بتطريز يدوي، بسحاب مخفي، والحشوة مشمولة. ألوان ثابتة بعد الغسيل.',
  });
  const pPlant = mkProduct(tHome, {
    art: 'plant', title: 'أصيص سيراميك + نبات', price: 340, stock: 18, sales: 19,
    description: 'أصيص سيراميك ١٤ سم مع نبات زينة داخلي سهل العناية، بيتحمل الإضاءة غير المباشرة وبيحتاج ريّ أسبوعي.',
  });

  const pBag = mkProduct(tStyle, {
    art: 'bag', title: 'شنطة جلد طبيعي كتف', price: 1650, comparePrice: 1950, stock: 6, featured: true, sales: 21,
    description: 'جلد بقري طبيعي مدبوغ نباتي، جيب داخلي بسحاب، وحزام قابل للتعديل. بتشيل لابتوب ١٣ بوصة.',
  });
  const pSun = mkProduct(tStyle, {
    art: 'sunglasses', title: 'نظارة شمس بولارايزد', price: 690, stock: 16, sales: 29,
    description: 'عدسات بولارايزد UV400، إطار أسيتات خفيف، وجراب صلب مع قطعة تنظيف. مريحة مع الاستخدام الطويل.',
  });
  const pBackpack = mkProduct(tStyle, {
    art: 'backpack', title: 'شنطة ظهر قماش مقاوم للماء', price: 540, stock: 20, sales: 17,
    description: 'قماش أوكسفورد مقاوم للماء، مكان مبطّن للابتوب ١٥ بوصة، وحزام ظهر مبطّن. ٢٢ لتر.',
  });

  const pPerfume = mkProduct(tScent, {
    art: 'perfume', title: 'عطر عود ملكي ٥٠ مل', price: 1250, comparePrice: 1450, stock: 12, featured: true, sales: 35,
    description: 'عود كمبودي مع ورد طائفي ومسك أبيض. تركيز ٢٥٪، بيثبت من ٨ لـ ١٠ ساعات. عينة ٢ مل متاحة قبل الشراء.',
  });
  const pSerum = mkProduct(tScent, {
    art: 'serum', title: 'سيروم زيت الأرغان للشعر', price: 320, stock: 40, sales: 52,
    description: 'زيت أرغان مغربي ١٠٠٪ معصور على البارد، ٥٠ مل. للشعر الجاف والتالف، بيتحط على الأطراف بعد الاستحمام.',
  });
  const pCream = mkProduct(tScent, {
    art: 'cream', title: 'كريم مرطب بزبدة الشيا', price: 280, stock: 26, sales: 23,
    description: 'تركيبة خفيفة بزبدة الشيا وفيتامين E، ١٠٠ مل. بتتشرب بسرعة ومناسبة للبشرة الجافة في الشتا.',
  });

  /* ---------------- reviews ---------------- */
  const mkReview = (trader, customer, rating, comment, daysAgo, verified) => {
    db.reviews.push({
      id: id('rev'), traderId: trader.id, customerId: customer.id, customerName: customer.name,
      rating, comment, createdAt: iso(daysAgo), verifiedPurchase: !!verified,
    });
  };

  mkReview(tTech, c1, 5, 'السماعة وصلت قبل الميعاد بيوم، وعزل الصوت أحسن من المتوقع. التغليف كان محترم جدًا.', 12, true);
  mkReview(tTech, c2, 4, 'الساعة حلوة والبطارية فعلاً بتقعد أسبوع، بس التطبيق محتاج شغل شوية في العربي.', 9, true);
  mkReview(tTech, c3, 5, 'اشتريت السبيكر هدية، صوته عالي ونضيف. التجربة كلها سهلة من أول الطلب لحد الاستلام.', 5, true);
  mkReview(tTech, c4, 4, 'الكيبورد ممتاز للشغل، بس كنت أتمنى يكون فيه نسخة TKL كمان.', 3, false);

  mkReview(tHome, c2, 5, 'الأباجورة أجمل من الصور، والنحاس تقيل ومش رخيص. هطلب تاني.', 14, true);
  mkReview(tHome, c3, 5, 'المجّات وصلت سليمة ومتغلفة واحدة واحدة. الخامة ممتازة للسعر.', 8, true);
  mkReview(tHome, c4, 3, 'الوسادة جميلة بس المقاس جه أصغر من اللي كنت متوقعه.', 6, true);

  mkReview(tStyle, c1, 5, 'الشنطة جلد حقيقي بجد، والريحة واللمسة واضح إنها خامة كويسة. تستاهل سعرها.', 11, true);
  mkReview(tStyle, c4, 4, 'النظارة خفيفة جدًا ومريحة، والجراب اللي جاي معاها حلو.', 4, true);

  mkReview(tScent, c2, 5, 'العطر بيثبت معايا اليوم كله، وريحته مش تقيلة. بعتولي عينة قبل ما أشتري وده اللي خلاني أثق.', 10, true);
  mkReview(tScent, c1, 4, 'السيروم كويس للشعر التالف، بس الكمية صغيرة شوية بالنسبة للسعر.', 7, true);

  /* ---------------- orders ---------------- */
  const mkOrder = (customer, trader, lines, status, daysAgo, extra) => {
    const items = lines.map(([p, qty]) => ({
      productId: p.id, title: p.title, price: p.price, qty, image: p.images[0],
      lineTotal: Math.round(p.price * qty * 100) / 100,
    }));
    const subtotal = Math.round(items.reduce((a, x) => a + x.lineTotal, 0) * 100) / 100;
    const shipping = subtotal >= 1500 ? 0 : 45;
    const o = Object.assign({
      id: id('ord'), code: 'ELN-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
      customerId: customer.id, customerName: customer.name, phone: customer.phone,
      address: '٢٧ شارع سوريا، المهندسين، الدور ٤', city: 'الجيزة', notes: '',
      traderId: trader.id, items, subtotal, shipping, total: Math.round((subtotal + shipping) * 100) / 100,
      status, createdAt: iso(daysAgo), updatedAt: iso(daysAgo),
      timeline: [{ status: 'new', at: iso(daysAgo) }],
    }, extra || {});
    if (status !== 'new') o.timeline.push({ status: 'confirmed', at: iso(daysAgo) });
    if (status === 'shipped' || status === 'delivered') o.timeline.push({ status: 'shipped', at: iso(Math.max(0, daysAgo - 1)) });
    if (status === 'delivered') o.timeline.push({ status: 'delivered', at: iso(Math.max(0, daysAgo - 2)) });
    db.orders.push(o);
    return o;
  };

  mkOrder(c1, tTech, [[pHP, 1]], 'delivered', 12);
  mkOrder(c2, tTech, [[pWatch, 1], [pSpeaker, 1]], 'shipped', 3);
  mkOrder(c3, tHome, [[pMugs, 2]], 'delivered', 8);
  mkOrder(c4, tStyle, [[pSun, 1]], 'new', 0);
  mkOrder(c2, tScent, [[pPerfume, 1]], 'confirmed', 2);
  mkOrder(c1, tScent, [[pSerum, 1], [pCream, 1]], 'delivered', 7);

  return db;
}

module.exports = { buildSeed };

if (require.main === module) {
  const out = path.join(__dirname, '..', 'data', 'db.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(buildSeed(), null, 2));
  console.log('seed written to', out);
}
