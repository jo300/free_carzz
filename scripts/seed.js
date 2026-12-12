// Optional demo data: `npm run seed`. Uses generated placeholder photos (needs the optional "sharp" package).
const db = require('../server/db'); const sharp = require('sharp'); const path = require('path'); const fs = require('fs');
const UP = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'); fs.mkdirSync(UP, { recursive: true });
const admin = db.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get().id;
const demo = [
  ['Maruti Swift VXi 2021', 'Hatchback', 'Maruti', 2021, 'Petrol', 'Manual', 5, 'Bengaluru', 1500, 8500, 28000, 5000, '#0a6b5d'],
  ['Hyundai Creta SX', 'SUV', 'Hyundai', 2022, 'Diesel', 'Automatic', 5, 'Mumbai', 2800, 17000, 55000, 10000, '#264653'],
  ['Honda City ZX', 'Sedan', 'Honda', 2020, 'Petrol', 'Automatic', 5, 'Delhi', 2200, 13000, 42000, 8000, '#6d597a'],
  ['Royal Enfield Classic 350', 'Motorcycle', 'Royal Enfield', 2022, 'Petrol', 'Manual', 2, 'Goa', 900, 5500, 17000, 3000, '#9c4221'],
  ['Honda Activa 6G', 'Scooter', 'Honda', 2023, 'Petrol', 'Automatic', 2, 'Pune', 450, 2800, 9000, 1500, '#2a6f97'],
  ['Tata Nexon EV', 'Electric', 'Tata', 2023, 'Electric', 'Automatic', 5, 'Hyderabad', 2600, 15500, 50000, 9000, '#1b7f4b'],
];
(async () => {
  for (const [t, c, b, y, f, tr, s, city, pd, pw, pm, dep, col] of demo) {
    if (db.prepare('SELECT 1 FROM listings WHERE title=?').get(t)) continue;
    const id = db.prepare(`INSERT INTO listings(owner_id,title,description,category,brand,year,fuel,transmission,seats,city,price_day,price_week,price_month,deposit,status)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,'active')`).run(admin, t, 'Demo listing. Clean, serviced, ready for pickup.', c, b, y, f, tr, s, city, pd, pw, pm, dep).lastInsertRowid;
    const svg = w => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${w*.75}"><rect width="100%" height="100%" fill="${col}"/><text x="50%" y="52%" fill="#fff" font-size="${w/14}" font-family="sans-serif" text-anchor="middle">${t}</text></svg>`);
    const base = 'demo-' + id;
    await sharp(svg(1200)).webp({ quality: 80 }).toFile(path.join(UP, base + '.webp'));
    await sharp(svg(480)).webp({ quality: 70 }).toFile(path.join(UP, base + '-t.webp'));
    db.prepare('INSERT INTO images(listing_id,file,thumb,position) VALUES(?,?,?,0)').run(id, base + '.webp', base + '-t.webp');
  }
  console.log('Demo listings added.');
})();
