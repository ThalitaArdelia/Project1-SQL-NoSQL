const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'store.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Seed a few rows if the table is empty, so the app is useful on first run
const count = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
if (count === 0) {
  const insert = db.prepare(
    'INSERT INTO products (name, category, price, stock) VALUES (?, ?, ?, ?)'
  );
  const seed = db.transaction((rows) => {
    for (const row of rows) insert.run(row.name, row.category, row.price, row.stock);
  });
  seed([
    { name: 'Keyboard Mekanik', category: 'Elektronik', price: 450000, stock: 12 },
    { name: 'Mouse Wireless', category: 'Elektronik', price: 150000, stock: 30 },
    { name: 'Notebook A5', category: 'Alat Tulis', price: 20000, stock: 100 },
    { name: 'Kursi Kerja', category: 'Furnitur', price: 1200000, stock: 5 },
  ]);
}

module.exports = db;
