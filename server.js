'use strict';
/**
 * ElNinja Marketplace — zero-dependency Node.js server.
 * Run: node server.js   (Node 18+)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

/* ------------------------------------------------------------------ */
/* tiny helpers                                                        */
/* ------------------------------------------------------------------ */
const now = () => new Date().toISOString();
const uid = (p) => p + '_' + crypto.randomBytes(9).toString('hex');
const clamp = (s, n) => String(s == null ? '' : s).slice(0, n);
const money = (n) => Math.round(Number(n) * 100) / 100;

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}
function verifyPassword(password, salt, hash) {
  try {
    const h = crypto.scryptSync(String(password), salt, 64);
    const b = Buffer.from(hash, 'hex');
    return h.length === b.length && crypto.timingSafeEqual(h, b);
  } catch (e) { return false; }
}

/* ------------------------------------------------------------------ */
/* data store (JSON file, atomic writes, serialized)                   */
/* ------------------------------------------------------------------ */
let db = null;
let writeQueue = Promise.resolve();

function emptyDb() {
  return {
    meta: { version: 1, createdAt: now() },
    users: [], traders: [], products: [], reviews: [], orders: [], sessions: {},
  };
}

function loadDb() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    db = require('./scripts/seed.js').buildSeed();
    persistNow();
    console.log('[db] created seed database at', DB_FILE);
  } else {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch (e) {
      console.error('[db] corrupt db.json, refusing to start:', e.message);
      process.exit(1);
    }
  }
}

function persistNow() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function save() {
  // serialize writes so concurrent requests never interleave a half-written file
  writeQueue = writeQueue.then(() => { persistNow(); }).catch((e) => console.error('[db] write failed', e));
  return writeQueue;
}

/* ------------------------------------------------------------------ */
/* http helpers                                                        */
/* ------------------------------------------------------------------ */
function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
  });
  res.end(data);
}
function fail(res, status, message, extra) {
  sendJson(res, status, Object.assign({ error: message }, extra || {}));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

function serveFile(res, filePath, cache) {
  fs.readFile(filePath, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': buf.length,
      'Cache-Control': cache || 'no-cache',
    });
    res.end(buf);
  });
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('payload too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJson(req, limit) {
  const raw = await readBody(req, limit || 256 * 1024);
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (e) { throw Object.assign(new Error('invalid JSON body'), { status: 400 }); }
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  raw.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* auth                                                               */
/* ------------------------------------------------------------------ */
const SESSION_COOKIE = 'elninja_sid';

function currentUser(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const userId = db.sessions[token];
  if (!userId) return null;
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;
  return user;
}

function traderFor(user) {
  if (!user) return null;
  return db.traders.find((t) => t.userId === user.id) || null;
}

function publicUser(user) {
  if (!user) return null;
  const trader = traderFor(user);
  return {
    id: user.id, name: user.name, email: user.email, phone: user.phone || '',
    role: user.role, createdAt: user.createdAt,
    trader: trader ? publicTrader(trader) : null,
  };
}

function requireAuth(ctx) {
  if (!ctx.user) { const e = new Error('سجّل الدخول الأول'); e.status = 401; throw e; }
  return ctx.user;
}
function requireRole(ctx, roles) {
  const u = requireAuth(ctx);
  if (!roles.includes(u.role)) { const e = new Error('مالكش صلاحية للخطوة دي'); e.status = 403; throw e; }
  return u;
}
function requireApprovedTrader(ctx) {
  const u = requireRole(ctx, ['trader']);
  const t = traderFor(u);
  if (!t) { const e = new Error('مفيش متجر مرتبط بالحساب'); e.status = 403; throw e; }
  if (t.status !== 'approved') { const e = new Error('متجرك لسه مستني موافقة الإدارة'); e.status = 403; throw e; }
  return t;
}

/* ------------------------------------------------------------------ */
/* serializers                                                        */
/* ------------------------------------------------------------------ */
function ratingFor(traderId) {
  const list = db.reviews.filter((r) => r.traderId === traderId);
  if (!list.length) return { avg: 0, count: 0, breakdown: [0, 0, 0, 0, 0] };
  const sum = list.reduce((a, r) => a + r.rating, 0);
  const breakdown = [0, 0, 0, 0, 0];
  list.forEach((r) => { breakdown[5 - Math.min(5, Math.max(1, r.rating))] += 1; });
  return { avg: Math.round((sum / list.length) * 10) / 10, count: list.length, breakdown };
}

function publicTrader(t) {
  if (!t) return null;
  const r = ratingFor(t.id);
  const productCount = db.products.filter((p) => p.traderId === t.id && p.status === 'active').length;
  return {
    id: t.id, userId: t.userId, storeName: t.storeName, slug: t.slug,
    bio: t.bio || '', city: t.city || '', phone: t.phone || '', whatsapp: t.whatsapp || '',
    category: t.category || '', logo: t.logo || '', cover: t.cover || '',
    status: t.status, rejectReason: t.rejectReason || '',
    createdAt: t.createdAt, approvedAt: t.approvedAt || null,
    rating: r.avg, ratingCount: r.count, productCount,
    joinedLabel: (t.approvedAt || t.createdAt || '').slice(0, 10),
  };
}

function publicProduct(p) {
  const t = db.traders.find((x) => x.id === p.traderId);
  return {
    id: p.id, traderId: p.traderId, title: p.title, description: p.description || '',
    price: p.price, comparePrice: p.comparePrice || 0, category: p.category,
    images: p.images || [], stock: p.stock, status: p.status,
    featured: !!p.featured, createdAt: p.createdAt, updatedAt: p.updatedAt,
    sales: p.sales || 0,
    trader: t ? { id: t.id, storeName: t.storeName, rating: ratingFor(t.id).avg, ratingCount: ratingFor(t.id).count, city: t.city, logo: t.logo, status: t.status } : null,
  };
}

function publicReview(r) {
  return {
    id: r.id, traderId: r.traderId, rating: r.rating, comment: r.comment,
    customerName: r.customerName, createdAt: r.createdAt,
    verifiedPurchase: !!r.verifiedPurchase,
  };
}

function publicOrder(o) {
  const t = db.traders.find((x) => x.id === o.traderId);
  return {
    id: o.id, code: o.code, traderId: o.traderId,
    traderName: t ? t.storeName : '—',
    customerId: o.customerId, customerName: o.customerName, phone: o.phone,
    address: o.address, city: o.city, notes: o.notes || '',
    items: o.items, subtotal: o.subtotal, shipping: o.shipping, total: o.total,
    status: o.status, createdAt: o.createdAt, updatedAt: o.updatedAt,
    timeline: o.timeline || [],
  };
}

const CATEGORIES = [
  { slug: 'electronics', name: 'إلكترونيات' },
  { slug: 'fashion', name: 'أزياء' },
  { slug: 'home', name: 'منزل وديكور' },
  { slug: 'beauty', name: 'جمال وعناية' },
  { slug: 'sports', name: 'رياضة' },
  { slug: 'kids', name: 'أطفال' },
  { slug: 'handmade', name: 'هاند ميد' },
];

function slugify(name) {
  const base = String(name).trim().toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  return base || 'store';
}
function uniqueSlug(base, list, key) {
  let s = base, i = 2;
  while (list.some((x) => x[key] === s)) { s = base + '-' + i; i += 1; }
  return s;
}

/* ------------------------------------------------------------------ */
/* uploads                                                            */
/* ------------------------------------------------------------------ */
const UPLOAD_TYPES = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };

function saveDataUrl(dataUrl) {
  const m = /^data:([a-z/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(dataUrl || ''));
  if (!m) { const e = new Error('صيغة الصورة غير مدعومة'); e.status = 400; throw e; }
  const mime = m[1].toLowerCase();
  const ext = UPLOAD_TYPES[mime];
  if (!ext) { const e = new Error('الصور المسموحة: PNG أو JPG أو WebP'); e.status = 400; throw e; }
  const buf = Buffer.from(m[2].replace(/\s/g, ''), 'base64');
  if (buf.length > 4 * 1024 * 1024) { const e = new Error('حجم الصورة أكبر من 4 ميجا'); e.status = 413; throw e; }
  const name = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 20) + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return '/uploads/' + name;
}

/* ------------------------------------------------------------------ */
/* API routes                                                         */
/* ------------------------------------------------------------------ */
const routes = [];
function route(method, pattern, handler) {
  const keys = [];
  const rx = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, rx, keys, handler });
}

/* --- auth --- */
route('POST', '/api/auth/register', async (ctx) => {
  const b = ctx.body;
  const name = clamp(b.name, 80).trim();
  const email = clamp(b.email, 160).trim().toLowerCase();
  const password = String(b.password || '');
  const role = b.role === 'trader' ? 'trader' : 'customer';

  if (name.length < 3) return fail(ctx.res, 400, 'اكتب اسمك (٣ حروف على الأقل)');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(ctx.res, 400, 'الإيميل مش صحيح');
  if (password.length < 6) return fail(ctx.res, 400, 'الباسورد لازم ٦ حروف على الأقل');
  if (db.users.some((u) => u.email === email)) return fail(ctx.res, 409, 'الإيميل ده مسجّل قبل كده');

  const user = {
    id: uid('usr'), name, email, phone: clamp(b.phone, 30).trim(),
    role, createdAt: now(), password: hashPassword(password),
  };
  db.users.push(user);

  let trader = null;
  if (role === 'trader') {
    const storeName = clamp(b.storeName, 80).trim() || name;
    trader = {
      id: uid('trd'), userId: user.id, storeName,
      slug: uniqueSlug(slugify(storeName), db.traders, 'slug'),
      bio: clamp(b.bio, 600).trim(), city: clamp(b.city, 60).trim() || 'القاهرة',
      phone: clamp(b.phone, 30).trim(), whatsapp: clamp(b.phone, 30).trim(),
      category: CATEGORIES.some((c) => c.slug === b.category) ? b.category : 'electronics',
      logo: '', cover: '', status: 'pending', createdAt: now(), approvedAt: null,
    };
    db.traders.push(trader);
  }

  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = user.id;
  await save();
  ctx.setSession(token);
  sendJson(ctx.res, 201, { user: publicUser(user), trader: trader ? publicTrader(trader) : null });
});

route('POST', '/api/auth/login', async (ctx) => {
  const email = clamp(ctx.body.email, 160).trim().toLowerCase();
  const password = String(ctx.body.password || '');
  const user = db.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.password.salt, user.password.hash)) {
    return fail(ctx.res, 401, 'الإيميل أو الباسورد غلط');
  }
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = user.id;
  await save();
  ctx.setSession(token);
  sendJson(ctx.res, 200, { user: publicUser(user) });
});

route('POST', '/api/auth/logout', async (ctx) => {
  const token = parseCookies(ctx.req)[SESSION_COOKIE];
  if (token) delete db.sessions[token];
  await save();
  ctx.clearSession();
  sendJson(ctx.res, 200, { ok: true });
});

route('GET', '/api/me', async (ctx) => {
  sendJson(ctx.res, 200, { user: publicUser(ctx.user) });
});

route('PATCH', '/api/me', async (ctx) => {
  const user = requireAuth(ctx);
  const b = ctx.body;
  if (b.name != null) user.name = clamp(b.name, 80).trim() || user.name;
  if (b.phone != null) user.phone = clamp(b.phone, 30).trim();
  const trader = traderFor(user);
  if (trader) {
    if (b.storeName != null) trader.storeName = clamp(b.storeName, 80).trim() || trader.storeName;
    if (b.bio != null) trader.bio = clamp(b.bio, 600).trim();
    if (b.city != null) trader.city = clamp(b.city, 60).trim();
    if (b.phone != null) trader.phone = clamp(b.phone, 30).trim();
    if (b.whatsapp != null) trader.whatsapp = clamp(b.whatsapp, 30).trim();
    if (b.category != null && CATEGORIES.some((c) => c.slug === b.category)) trader.category = b.category;
  }
  await save();
  sendJson(ctx.res, 200, { user: publicUser(user) });
});

/* --- catalog --- */
route('GET', '/api/categories', async (ctx) => {
  const counts = {};
  db.products.forEach((p) => {
    if (p.status !== 'active') return;
    const t = db.traders.find((x) => x.id === p.traderId);
    if (!t || t.status !== 'approved') return;
    counts[p.category] = (counts[p.category] || 0) + 1;
  });
  sendJson(ctx.res, 200, { categories: CATEGORIES.map((c) => ({ ...c, count: counts[c.slug] || 0 })) });
});

route('GET', '/api/products', async (ctx) => {
  const q = (ctx.url.searchParams.get('q') || '').trim().toLowerCase();
  const cat = ctx.url.searchParams.get('category') || '';
  const traderId = ctx.url.searchParams.get('traderId') || '';
  const sort = ctx.url.searchParams.get('sort') || 'new';
  const featured = ctx.url.searchParams.get('featured');
  const limit = Math.min(200, Number(ctx.url.searchParams.get('limit') || 60));

  let list = db.products.filter((p) => {
    if (p.status !== 'active') return false;
    const t = db.traders.find((x) => x.id === p.traderId);
    return t && t.status === 'approved';
  });
  if (cat) list = list.filter((p) => p.category === cat);
  if (traderId) list = list.filter((p) => p.traderId === traderId);
  if (featured === '1') list = list.filter((p) => p.featured);
  if (q) {
    list = list.filter((p) => {
      const t = db.traders.find((x) => x.id === p.traderId);
      return (p.title + ' ' + p.description + ' ' + (t ? t.storeName : '')).toLowerCase().includes(q);
    });
  }
  const sorted = list.slice().sort((a, b) => {
    if (sort === 'price-asc') return a.price - b.price;
    if (sort === 'price-desc') return b.price - a.price;
    if (sort === 'rating') {
      return ratingFor(b.traderId).avg - ratingFor(a.traderId).avg;
    }
    if (sort === 'popular') return (b.sales || 0) - (a.sales || 0);
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
  sendJson(ctx.res, 200, { products: sorted.slice(0, limit).map(publicProduct), total: sorted.length });
});

route('GET', '/api/products/:id', async (ctx) => {
  const p = db.products.find((x) => x.id === ctx.params.id);
  if (!p) return fail(ctx.res, 404, 'المنتج مش موجود');
  const trader = db.traders.find((t) => t.id === p.traderId);
  const related = db.products
    .filter((x) => x.id !== p.id && x.category === p.category && x.status === 'active')
    .slice(0, 4).map(publicProduct);
  sendJson(ctx.res, 200, { product: publicProduct(p), trader: publicTrader(trader), related });
});

route('POST', '/api/products', async (ctx) => {
  const trader = requireApprovedTrader(ctx);
  const b = ctx.body;
  const title = clamp(b.title, 120).trim();
  const price = money(b.price);
  if (title.length < 3) return fail(ctx.res, 400, 'اسم المنتج قصير');
  if (!(price > 0)) return fail(ctx.res, 400, 'السعر لازم يكون رقم أكبر من صفر');
  const images = (Array.isArray(b.images) ? b.images : []).filter((x) => typeof x === 'string').slice(0, 5);
  const product = {
    id: uid('prd'), traderId: trader.id, title,
    description: clamp(b.description, 2000).trim(),
    price, comparePrice: money(b.comparePrice) || 0,
    category: CATEGORIES.some((c) => c.slug === b.category) ? b.category : trader.category,
    images, stock: Math.max(0, Math.min(9999, Number(b.stock) || 0)),
    status: 'active', featured: false, sales: 0,
    createdAt: now(), updatedAt: now(),
  };
  db.products.push(product);
  await save();
  sendJson(ctx.res, 201, { product: publicProduct(product) });
});

route('PATCH', '/api/products/:id', async (ctx) => {
  const trader = requireApprovedTrader(ctx);
  const p = db.products.find((x) => x.id === ctx.params.id);
  if (!p) return fail(ctx.res, 404, 'المنتج مش موجود');
  if (p.traderId !== trader.id) return fail(ctx.res, 403, 'المنتج ده مش بتاعك');
  const b = ctx.body;
  if (b.title != null) { const t = clamp(b.title, 120).trim(); if (t.length >= 3) p.title = t; }
  if (b.description != null) p.description = clamp(b.description, 2000).trim();
  if (b.price != null) { const v = money(b.price); if (v > 0) p.price = v; }
  if (b.comparePrice != null) p.comparePrice = money(b.comparePrice) || 0;
  if (b.stock != null) p.stock = Math.max(0, Math.min(9999, Number(b.stock) || 0));
  if (b.category != null && CATEGORIES.some((c) => c.slug === b.category)) p.category = b.category;
  if (Array.isArray(b.images)) p.images = b.images.filter((x) => typeof x === 'string').slice(0, 5);
  if (b.status === 'active' || b.status === 'hidden') p.status = b.status;
  p.updatedAt = now();
  await save();
  sendJson(ctx.res, 200, { product: publicProduct(p) });
});

route('DELETE', '/api/products/:id', async (ctx) => {
  const trader = requireApprovedTrader(ctx);
  const i = db.products.findIndex((x) => x.id === ctx.params.id);
  if (i === -1) return fail(ctx.res, 404, 'المنتج مش موجود');
  if (db.products[i].traderId !== trader.id) return fail(ctx.res, 403, 'المنتج ده مش بتاعك');
  db.products[i].status = 'archived';
  db.products[i].updatedAt = now();
  await save();
  sendJson(ctx.res, 200, { ok: true });
});

/* --- traders & reviews --- */
route('GET', '/api/traders', async (ctx) => {
  const q = (ctx.url.searchParams.get('q') || '').trim().toLowerCase();
  let list = db.traders.filter((t) => t.status === 'approved');
  if (q) list = list.filter((t) => (t.storeName + ' ' + t.bio + ' ' + t.city).toLowerCase().includes(q));
  list = list.slice().sort((a, b) => ratingFor(b.id).avg - ratingFor(a.id).avg);
  sendJson(ctx.res, 200, { traders: list.map(publicTrader) });
});

route('GET', '/api/traders/:id', async (ctx) => {
  const key = ctx.params.id;
  const t = db.traders.find((x) => x.id === key || x.slug === key);
  if (!t) return fail(ctx.res, 404, 'المتجر مش موجود');
  const rating = ratingFor(t.id);
  const products = db.products.filter((p) => p.traderId === t.id && p.status === 'active').map(publicProduct);
  const reviews = db.reviews.filter((r) => r.traderId === t.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(publicReview);
  const mine = ctx.user ? db.reviews.find((r) => r.traderId === t.id && r.customerId === ctx.user.id) : null;
  const canReview = !!ctx.user && ctx.user.role === 'customer';
  const hasOrdered = ctx.user ? db.orders.some((o) => o.customerId === ctx.user.id && o.traderId === t.id) : false;
  sendJson(ctx.res, 200, {
    trader: publicTrader(t), products, reviews,
    rating: { avg: rating.avg, count: rating.count, breakdown: rating.breakdown },
    myReview: mine ? publicReview(mine) : null,
    canReview, hasOrdered,
  });
});

route('POST', '/api/traders/:id/reviews', async (ctx) => {
  const user = requireRole(ctx, ['customer']);
  const t = db.traders.find((x) => x.id === ctx.params.id || x.slug === ctx.params.id);
  if (!t) return fail(ctx.res, 404, 'المتجر مش موجود');
  if (t.userId === user.id) return fail(ctx.res, 400, 'مينفعش تقيّم متجرك');
  const rating = Math.round(Number(ctx.body.rating));
  const comment = clamp(ctx.body.comment, 800).trim();
  if (!(rating >= 1 && rating <= 5)) return fail(ctx.res, 400, 'اختار تقييم من ١ لـ ٥');
  if (comment.length < 3) return fail(ctx.res, 400, 'اكتب تعليق قصير (٣ حروف على الأقل)');

  const existing = db.reviews.find((r) => r.traderId === t.id && r.customerId === user.id);
  const hasOrdered = db.orders.some((o) => o.customerId === user.id && o.traderId === t.id);
  let review;
  if (existing) {
    existing.rating = rating; existing.comment = comment; existing.createdAt = now();
    existing.verifiedPurchase = hasOrdered;
    review = existing;
  } else {
    review = {
      id: uid('rev'), traderId: t.id, customerId: user.id, customerName: user.name,
      rating, comment, createdAt: now(), verifiedPurchase: hasOrdered,
    };
    db.reviews.push(review);
  }
  await save();
  sendJson(ctx.res, 200, { review: publicReview(review), rating: ratingFor(t.id) });
});

/* --- orders --- */
route('POST', '/api/orders', async (ctx) => {
  const user = requireRole(ctx, ['customer']);
  const b = ctx.body;
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) return fail(ctx.res, 400, 'السلة فاضية');

  const name = clamp(b.name || user.name, 80).trim();
  const phone = clamp(b.phone, 30).trim();
  const address = clamp(b.address, 300).trim();
  const city = clamp(b.city, 60).trim();
  if (name.length < 3) return fail(ctx.res, 400, 'اكتب اسم المستلم');
  if (!/^[0-9+\-\s]{8,20}$/.test(phone)) return fail(ctx.res, 400, 'رقم الموبايل مش صحيح');
  if (address.length < 8) return fail(ctx.res, 400, 'اكتب العنوان بالتفصيل');

  // validate everything before writing anything
  const lines = [];
  for (const it of items) {
    const p = db.products.find((x) => x.id === it.productId);
    if (!p || p.status !== 'active') return fail(ctx.res, 400, 'فيه منتج في السلة مش متاح خلاص');
    const t = db.traders.find((x) => x.id === p.traderId);
    if (!t || t.status !== 'approved') return fail(ctx.res, 400, 'متجر أحد المنتجات مش متاح');
    const qty = Math.max(1, Math.min(99, Math.floor(Number(it.qty) || 1)));
    if (p.stock < qty) return fail(ctx.res, 409, 'الكمية المتاحة من "' + p.title + '" أقل من المطلوب');
    lines.push({ p, t, qty });
  }

  const byTrader = new Map();
  lines.forEach((l) => {
    if (!byTrader.has(l.t.id)) byTrader.set(l.t.id, []);
    byTrader.get(l.t.id).push(l);
  });

  const created = [];
  for (const [traderId, group] of byTrader) {
    const orderItems = group.map((l) => ({
      productId: l.p.id, title: l.p.title, price: l.p.price, qty: l.qty,
      image: (l.p.images || [])[0] || '', lineTotal: money(l.p.price * l.qty),
    }));
    const subtotal = money(orderItems.reduce((a, x) => a + x.lineTotal, 0));
    const shipping = subtotal >= 1500 ? 0 : 45;
    const order = {
      id: uid('ord'), code: 'ELN-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
      customerId: user.id, customerName: name, phone, address, city,
      notes: clamp(b.notes, 500).trim(), traderId,
      items: orderItems, subtotal, shipping, total: money(subtotal + shipping),
      status: 'new', createdAt: now(), updatedAt: now(),
      timeline: [{ status: 'new', at: now() }],
    };
    db.orders.push(order);
    group.forEach((l) => { l.p.stock -= l.qty; l.p.sales = (l.p.sales || 0) + l.qty; });
    created.push(order);
  }
  await save();
  sendJson(ctx.res, 201, { orders: created.map(publicOrder) });
});

route('GET', '/api/orders', async (ctx) => {
  const user = requireAuth(ctx);
  const scope = ctx.url.searchParams.get('scope') || (user.role === 'trader' ? 'trader' : 'mine');
  let list = [];
  if (scope === 'all') {
    if (user.role !== 'admin') return fail(ctx.res, 403, 'للإدارة بس');
    list = db.orders.slice();
  } else if (scope === 'trader') {
    const t = traderFor(user);
    if (!t) return fail(ctx.res, 403, 'مفيش متجر مرتبط بالحساب');
    list = db.orders.filter((o) => o.traderId === t.id);
  } else {
    list = db.orders.filter((o) => o.customerId === user.id);
  }
  list = list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  sendJson(ctx.res, 200, { orders: list.map(publicOrder) });
});

route('PATCH', '/api/orders/:id/status', async (ctx) => {
  const user = requireAuth(ctx);
  const o = db.orders.find((x) => x.id === ctx.params.id);
  if (!o) return fail(ctx.res, 404, 'الطلب مش موجود');
  const allowed = ['confirmed', 'shipped', 'delivered', 'canceled'];
  const status = ctx.body.status;
  if (!allowed.includes(status)) return fail(ctx.res, 400, 'حالة غير معروفة');

  if (user.role === 'trader') {
    const t = traderFor(user);
    if (!t || o.traderId !== t.id) return fail(ctx.res, 403, 'الطلب ده مش لمتجرك');
  } else if (user.role !== 'admin') {
    // customers may only cancel their own order while it is still new
    if (o.customerId !== user.id || status !== 'canceled' || o.status !== 'new') {
      return fail(ctx.res, 403, 'مش مسموح تغيّر حالة الطلب');
    }
  }
  if (o.status === status) return sendJson(ctx.res, 200, { order: publicOrder(o) });
  if (o.status === 'canceled' || o.status === 'delivered') return fail(ctx.res, 409, 'الطلب ده مقفول خلاص');

  o.status = status;
  o.updatedAt = now();
  o.timeline = o.timeline || [];
  o.timeline.push({ status, at: now() });
  if (status === 'canceled') {
    // put stock back
    o.items.forEach((it) => {
      const p = db.products.find((x) => x.id === it.productId);
      if (p) { p.stock += it.qty; p.sales = Math.max(0, (p.sales || 0) - it.qty); }
    });
  }
  await save();
  sendJson(ctx.res, 200, { order: publicOrder(o) });
});

/* --- trader dashboard --- */
route('GET', '/api/dashboard', async (ctx) => {
  const user = requireAuth(ctx);
  const t = traderFor(user);
  if (!t) return fail(ctx.res, 403, 'مفيش متجر مرتبط بالحساب');
  const products = db.products.filter((p) => p.traderId === t.id && p.status !== 'archived').map(publicProduct);
  const orders = db.orders.filter((o) => o.traderId === t.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const reviews = db.reviews.filter((r) => r.traderId === t.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(publicReview);
  const revenue = orders.filter((o) => o.status !== 'canceled').reduce((a, o) => a + o.total, 0);
  sendJson(ctx.res, 200, {
    trader: publicTrader(t), products,
    orders: orders.map(publicOrder),
    reviews,
    rating: ratingFor(t.id),
    stats: {
      revenue: money(revenue),
      orders: orders.length,
      newOrders: orders.filter((o) => o.status === 'new').length,
      products: products.filter((p) => p.status === 'active').length,
      rating: ratingFor(t.id).avg,
    },
  });
});

/* --- admin --- */
function requireAdmin(ctx) { return requireRole(ctx, ['admin']); }

route('GET', '/api/admin/overview', async (ctx) => {
  requireAdmin(ctx);
  const pending = db.traders.filter((t) => t.status === 'pending');
  const approved = db.traders.filter((t) => t.status === 'approved');
  const revenue = db.orders.filter((o) => o.status !== 'canceled').reduce((a, o) => a + o.total, 0);
  sendJson(ctx.res, 200, {
    stats: {
      pendingTraders: pending.length,
      traders: approved.length,
      products: db.products.filter((p) => p.status === 'active').length,
      orders: db.orders.length,
      customers: db.users.filter((u) => u.role === 'customer').length,
      revenue: money(revenue),
    },
    pendingTraders: pending.map(publicTrader),
    recentOrders: db.orders.slice(-6).reverse().map(publicOrder),
  });
});

route('GET', '/api/admin/traders', async (ctx) => {
  requireAdmin(ctx);
  const status = ctx.url.searchParams.get('status') || 'all';
  let list = db.traders.slice();
  if (status !== 'all') list = list.filter((t) => t.status === status);
  list = list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  sendJson(ctx.res, 200, {
    traders: list.map((t) => {
      const u = db.users.find((x) => x.id === t.userId);
      return Object.assign(publicTrader(t), { ownerName: u ? u.name : '', ownerEmail: u ? u.email : '' });
    }),
  });
});

route('POST', '/api/admin/traders/:id/decision', async (ctx) => {
  const admin = requireAdmin(ctx);
  const t = db.traders.find((x) => x.id === ctx.params.id);
  if (!t) return fail(ctx.res, 404, 'المتجر مش موجود');
  const action = ctx.body.action;
  if (action !== 'approve' && action !== 'reject' && action !== 'suspend') return fail(ctx.res, 400, 'قرار غير معروف');
  if (action === 'approve') { t.status = 'approved'; t.approvedAt = now(); t.rejectReason = ''; }
  if (action === 'reject') { t.status = 'rejected'; t.rejectReason = clamp(ctx.body.reason, 300).trim() || 'الطلب مش مستوفي الشروط'; }
  if (action === 'suspend') { t.status = 'suspended'; }
  t.decidedAt = now(); t.decidedBy = admin.id;
  await save();
  sendJson(ctx.res, 200, { trader: publicTrader(t) });
});

/* --- uploads --- */
route('POST', '/api/upload', async (ctx) => {
  const user = requireAuth(ctx);
  if (user.role === 'customer') return fail(ctx.res, 403, 'رفع الصور للتجار بس');
  const url = saveDataUrl(ctx.body.dataUrl);
  sendJson(ctx.res, 201, { url });
});

/* ------------------------------------------------------------------ */
/* request handling                                                   */
/* ------------------------------------------------------------------ */
const server = http.createServer(async (req, res) => {
  const started = Date.now();
  let url;
  try { url = new URL(req.url, 'http://' + (req.headers.host || 'localhost')); }
  catch (e) { return fail(res, 400, 'bad url'); }

  const pathname = decodeURIComponent(url.pathname);
  const isApi = pathname.startsWith('/api/');

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');

  // ---- static ----
  if (!isApi) {
    let rel = pathname === '/' ? '/index.html' : pathname;
    if (rel.startsWith('/uploads/')) {
      const f = path.join(UPLOAD_DIR, path.basename(rel));
      if (!f.startsWith(UPLOAD_DIR)) return fail(res, 400, 'bad path');
      return serveFile(res, f, 'public, max-age=86400');
    }
    const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
    if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('403'); }
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return serveFile(res, filePath);
    // SPA fallback
    return serveFile(res, path.join(PUBLIC_DIR, 'index.html'));
  }

  // ---- api ----
  const cookies = parseCookies(req);
  const ctx = {
    req, res, url, params: {}, body: {},
    user: currentUser(req),
    setSession(token) {
      res.setHeader('Set-Cookie', SESSION_COOKIE + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000');
    },
    clearSession() {
      res.setHeader('Set-Cookie', SESSION_COOKIE + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    },
  };

  const candidates = routes.filter((r) => r.method === req.method);
  let matched = null, params = null;
  for (const r of candidates) {
    const m = r.rx.exec(pathname);
    if (m) { matched = r; params = m.slice(1); break; }
  }
  if (!matched) return fail(res, 404, 'مفيش endpoint بالشكل ده');

  matched.keys.forEach((k, i) => { ctx.params[k] = params[i]; });

  try {
    if (req.method !== 'GET' && req.method !== 'DELETE') {
      const limit = pathname === '/api/upload' ? 8 * 1024 * 1024 : 512 * 1024;
      ctx.body = await readJson(req, limit);
    }
    await matched.handler(ctx);
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error('[api]', pathname, err);
    fail(res, status, err.message || 'حصل خطأ غير متوقع');
  }
});

loadDb();

server.listen(PORT, HOST, () => {
  console.log('ElNinja marketplace running on http://localhost:' + PORT);
});

module.exports = { server };
