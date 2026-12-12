// SQLite = one file, no database server needed. Works on any Node host.
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

const file = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'freecarzz.db');
fs.mkdirSync(path.dirname(file), { recursive: true });
const db = new Database(file);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  phone TEXT, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer'
    CHECK(role IN ('customer','owner','admin')), created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS listings(
  id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL, description TEXT, category TEXT NOT NULL, brand TEXT, year INTEGER,
  fuel TEXT, transmission TEXT, seats INTEGER, city TEXT NOT NULL,
  price_day INTEGER NOT NULL, price_week INTEGER, price_month INTEGER, deposit INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','rejected','archived')),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_listings_search ON listings(status, city, category, price_day);
CREATE TABLE IF NOT EXISTS images(
  id INTEGER PRIMARY KEY AUTOINCREMENT, listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  file TEXT NOT NULL, thumb TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_images_listing ON images(listing_id, position);
CREATE TABLE IF NOT EXISTS bookings(
  id INTEGER PRIMARY KEY AUTOINCREMENT, listing_id INTEGER NOT NULL REFERENCES listings(id),
  customer_id INTEGER NOT NULL REFERENCES users(id), date_from TEXT NOT NULL, date_to TEXT NOT NULL,
  rental INTEGER NOT NULL, deposit INTEGER NOT NULL, commission INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','rejected','cancelled','completed')),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, CHECK(date_to > date_from));
CREATE INDEX IF NOT EXISTS idx_bookings_overlap ON bookings(listing_id, status, date_from, date_to);
`);

// First-run admin (set ADMIN_EMAIL / ADMIN_PASSWORD in your host's environment)
const adminEmail = process.env.ADMIN_EMAIL || 'admin@freecarzz.local';
if (!db.prepare('SELECT 1 FROM users WHERE email=?').get(adminEmail)) {
  const pw = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
  db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES('Admin',?,?,'admin')")
    .run(adminEmail, bcrypt.hashSync(pw, 10));
  console.log(`Admin created: ${adminEmail} (change the password!)`);
}
module.exports = db;
