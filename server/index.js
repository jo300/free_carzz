const express = require('express');
const compression = require('compression');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const db = require('./db');
let sharp = null; try { sharp = require('sharp'); } catch { /* optional: thumbnails fall back to originals */ }

const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || (console.warn('Set JWT_SECRET in production!'), 'dev-secret-change-me');
const UPLOADS = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
const COMMISSION = Number(process.env.COMMISSION_PERCENT || 10);
fs.mkdirSync(UPLOADS, { recursive: true });

const app = express();
app.use(compression());
app.use(express.json({ limit: '100kb' }));

// ---------- helpers ----------
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const sign = u => jwt.sign({ id: u.id, role: u.role }, SECRET, { expiresIn: '7d' });
const publicUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role });
function auth(...roles) {
  return (req, res, next) => {
    try {
      const t = (req.headers.authorization || '').replace('Bearer ', '');
      const p = jwt.verify(t, SECRET);
      const user = db.prepare('SELECT * FROM users WHERE id=?').get(p.id); // role always re-read from DB
      if (!user) throw 0;
      if (roles.length && !roles.includes(user.role)) return res.status(403).json({ error: 'Not allowed' });
      req.user = user; next();
    } catch { res.status(401).json({ error: 'Please log in' }); }
  };
}
const attachImages = rows => {
  const q = db.prepare('SELECT file, thumb FROM images WHERE listing_id=? ORDER BY position');
  return rows.map(r => ({ ...r, images: q.all(r.id).map(i => ({ url: '/uploads/' + i.file, thumb: '/uploads/' + i.thumb })) }));
};
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s));

// Server-side price: best mix of months/weeks/days. Browser never sends prices.
function quote(l, from, to) {
  const n = days(from, to);
  let left = n, total = 0;
  if (l.price_month && left >= 30) { total += Math.floor(left / 30) * l.price_month; left %= 30; }
  if (l.price_week && left >= 7) { total += Math.floor(left / 7) * l.price_week; left %= 7; }
  total += left * l.price_day;
  return { days: n, rental: total, deposit: l.deposit, total: total + l.deposit,
    commission: Math.round(total * COMMISSION / 100) };
}

// ---------- auth ----------
app.post('/api/auth/register', wrap((req, res) => {
  const { name, email, password, phone } = req.body;
  const role = req.body.role === 'owner' ? 'owner' : 'customer'; // admin can never self-register
  if (!name || !/^\S+@\S+\.\S+$/.test(email || '') || (password || '').length < 8)
    return res.status(400).json({ error: 'Name, valid email and 8+ character password required' });
  try {
    const r = db.prepare('INSERT INTO users(name,email,phone,password_hash,role) VALUES(?,?,?,?,?)')
      .run(name.trim(), email.toLowerCase(), phone || null, bcrypt.hashSync(password, 10), role);
    const u = db.prepare('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid);
    res.json({ token: sign(u), user: publicUser(u) });
  } catch { res.status(409).json({ error: 'Email already registered' }); }
}));
app.post('/api/auth/login', wrap((req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE email=?').get((req.body.email || '').toLowerCase());
  if (!u || !bcrypt.compareSync(req.body.password || '', u.password_hash))
    return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: sign(u), user: publicUser(u) });
}));
app.get('/api/me', auth(), (req, res) => res.json(publicUser(req.user)));

// ---------- listings ----------
app.get('/api/listings', wrap((req, res) => {
  const { q, city, category, min, max, sort, page = 1 } = req.query;
  const where = ["l.status='active'"], args = [];
  if (q) { where.push('(l.title LIKE ? OR l.brand LIKE ?)'); args.push(`%${q}%`, `%${q}%`); }
  if (city) { where.push('l.city LIKE ?'); args.push(`%${city}%`); }
  if (category) { where.push('l.category=?'); args.push(category); }
  if (min) { where.push('l.price_day>=?'); args.push(+min); }
  if (max) { where.push('l.price_day<=?'); args.push(+max); }
  const order = { price_asc: 'l.price_day ASC', price_desc: 'l.price_day DESC' }[sort] || 'l.id DESC';
  const size = 12, off = (Math.max(1, +page) - 1) * size;
  const sql = `FROM listings l WHERE ${where.join(' AND ')}`;
  const total = db.prepare(`SELECT COUNT(*) c ${sql}`).get(...args).c;
  const rows = db.prepare(`SELECT l.* ${sql} ORDER BY ${order} LIMIT ${size} OFFSET ${off}`).all(...args);
  res.json({ total, pages: Math.ceil(total / size), items: attachImages(rows) });
}));
app.get('/api/listings/mine', auth('owner', 'admin'), (req, res) =>
  res.json(attachImages(db.prepare('SELECT * FROM listings WHERE owner_id=? ORDER BY id DESC').all(req.user.id))));
app.get('/api/listings/:id', wrap((req, res) => {
  const l = db.prepare(`SELECT l.*, u.name owner_name FROM listings l JOIN users u ON u.id=l.owner_id
    WHERE l.id=? AND l.status='active'`).get(req.params.id);
  if (!l) return res.status(404).json({ error: 'Listing not found' });
  const busy = db.prepare(`SELECT date_from, date_to FROM bookings WHERE listing_id=? AND status IN ('pending','confirmed')
    AND date_to>=date('now')`).all(l.id);
  res.json({ ...attachImages([l])[0], busy });
}));
app.get('/api/listings/:id/quote', wrap((req, res) => {
  const { from, to } = req.query;
  const l = db.prepare("SELECT * FROM listings WHERE id=? AND status='active'").get(req.params.id);
  if (!l || !validDate(from) || !validDate(to) || to <= from) return res.status(400).json({ error: 'Invalid dates' });
  res.json(quote(l, from, to));
}));

const upload = multer({
  storage: multer.diskStorage({ destination: UPLOADS,
    filename: (r, f, cb) => cb(null, crypto.randomBytes(12).toString('hex') + path.extname(f.originalname).toLowerCase()) }),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (r, f, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(f.mimetype)),
});
app.post('/api/listings', auth('owner', 'admin'), upload.array('images', 8), wrap(async (req, res) => {
  const b = req.body;
  if (!b.title || !b.category || !b.city || !(+b.price_day > 0)) return res.status(400).json({ error: 'Title, category, city and daily price required' });
  if (!req.files?.length) return res.status(400).json({ error: 'Add at least one JPG, PNG or WebP photo (max 5 MB)' });
  const status = req.user.role === 'admin' ? 'active' : 'pending'; // owners need admin approval
  const n = v => (v === undefined || v === '' ? null : +v);
  const r = db.prepare(`INSERT INTO listings(owner_id,title,description,category,brand,year,fuel,transmission,seats,city,
    price_day,price_week,price_month,deposit,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(req.user.id, b.title, b.description || '', b.category, b.brand || null, n(b.year), b.fuel || null,
      b.transmission || null, n(b.seats), b.city, +b.price_day, n(b.price_week), n(b.price_month), n(b.deposit) || 0, status);
  const ins = db.prepare('INSERT INTO images(listing_id,file,thumb,position) VALUES(?,?,?,?)');
  let pos = 0;
  for (const f of req.files) {
    let thumb = f.filename;
    if (sharp) { // small WebP thumbnail = fast list pages
      thumb = f.filename.replace(/\.\w+$/, '') + '-t.webp';
      await sharp(f.path).rotate().resize(480, 360, { fit: 'cover' }).webp({ quality: 72 }).toFile(path.join(UPLOADS, thumb));
    }
    ins.run(r.lastInsertRowid, f.filename, thumb, pos++);
  }
  res.json({ id: r.lastInsertRowid, status });
}));
app.delete('/api/listings/:id', auth('owner', 'admin'), (req, res) => {
  const l = db.prepare('SELECT * FROM listings WHERE id=?').get(req.params.id);
  if (!l || (l.owner_id !== req.user.id && req.user.role !== 'admin')) return res.status(404).json({ error: 'Not found' });
  db.prepare("UPDATE listings SET status='archived' WHERE id=?").run(l.id);
  res.json({ ok: true });
});

// ---------- bookings ----------
app.post('/api/bookings', auth(), wrap((req, res) => {
  const { listingId, from, to } = req.body;
  if (!validDate(from) || !validDate(to) || to <= from || from < new Date().toISOString().slice(0, 10))
    return res.status(400).json({ error: 'Choose valid future dates' });
  const create = db.transaction(() => { // SQLite serialises writers, so check+insert is race-free
    const l = db.prepare("SELECT * FROM listings WHERE id=? AND status='active'").get(listingId);
    if (!l) return { code: 404, error: 'Listing not available' };
    if (l.owner_id === req.user.id) return { code: 400, error: 'You cannot book your own vehicle' };
    const clash = db.prepare(`SELECT 1 FROM bookings WHERE listing_id=? AND status IN ('pending','confirmed')
      AND date_from<? AND date_to>?`).get(l.id, to, from);
    if (clash) return { code: 409, error: 'Those dates are already taken' };
    const q = quote(l, from, to);
    const r = db.prepare('INSERT INTO bookings(listing_id,customer_id,date_from,date_to,rental,deposit,commission) VALUES(?,?,?,?,?,?,?)')
      .run(l.id, req.user.id, from, to, q.rental, q.deposit, q.commission);
    return { code: 200, id: r.lastInsertRowid, ...q };
  });
  const out = create();
  res.status(out.code).json(out);
}));
app.get('/api/bookings/mine', auth(), (req, res) => {
  const base = `SELECT b.*, l.title, u.name customer_name FROM bookings b JOIN listings l ON l.id=b.listing_id
    JOIN users u ON u.id=b.customer_id`;
  res.json({
    made: db.prepare(`${base} WHERE b.customer_id=? ORDER BY b.id DESC`).all(req.user.id),
    received: db.prepare(`${base} WHERE l.owner_id=? ORDER BY b.id DESC`).all(req.user.id),
  });
});
app.patch('/api/bookings/:id', auth(), (req, res) => {
  const b = db.prepare(`SELECT b.*, l.owner_id FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE b.id=?`).get(req.params.id);
  const to = req.body.status;
  const isOwner = b && (b.owner_id === req.user.id || req.user.role === 'admin');
  const isCust = b && b.customer_id === req.user.id;
  const ok = (isOwner && ['confirmed', 'rejected', 'completed'].includes(to)) || ((isCust || isOwner) && to === 'cancelled');
  if (!ok) return res.status(403).json({ error: 'Not allowed' });
  db.prepare('UPDATE bookings SET status=? WHERE id=?').run(to, b.id);
  res.json({ ok: true });
});

// ---------- admin ----------
app.get('/api/admin/pending', auth('admin'), (req, res) =>
  res.json(attachImages(db.prepare("SELECT * FROM listings WHERE status='pending' ORDER BY id").all())));
app.post('/api/admin/listings/:id/:action', auth('admin'), (req, res) => {
  const s = { approve: 'active', reject: 'rejected' }[req.params.action];
  if (!s) return res.status(400).json({ error: 'Unknown action' });
  db.prepare('UPDATE listings SET status=? WHERE id=?').run(s, req.params.id);
  res.json({ ok: true });
});

// ---------- static files ----------
app.use('/uploads', express.static(UPLOADS, { maxAge: '30d', immutable: true }));
const web = path.join(__dirname, '..', 'dist', 'freecarzz', 'browser');
app.use(express.static(web, { maxAge: '1y', setHeaders: (r, f) => f.endsWith('index.html') && r.setHeader('Cache-Control', 'no-cache') }));
app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(web, 'index.html'))); // Angular router fallback
app.use((err, req, res, next) => { console.error(err); res.status(err.status || 500).json({ error: err.message || 'Server error' }); });
app.listen(PORT, () => console.log(`FreeCarzz running on http://localhost:${PORT}`));
