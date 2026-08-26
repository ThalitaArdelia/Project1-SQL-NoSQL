require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db/database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- SQL (server-side, source of truth) CRUD API ----------

// GET all products, optionally filtered/sorted, with a version marker used
// by the client to decide whether its IndexedDB cache is stale.
app.get('/api/products', (req, res) => {
  const rows = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
  const latest = db.prepare('SELECT MAX(updated_at) AS ts FROM products').get();
  res.json({ data: rows, version: latest.ts || null });
});

app.get('/api/products/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  res.json({ data: row });
});

app.post('/api/products', (req, res) => {
  const { name, category, price, stock } = req.body;
  if (!name || !category || price == null || stock == null) {
    return res.status(400).json({ error: 'Field name, category, price, stock wajib diisi' });
  }
  const stmt = db.prepare(
    "INSERT INTO products (name, category, price, stock, updated_at) VALUES (?, ?, ?, ?, datetime('now'))"
  );
  const info = stmt.run(name, category, Number(price), Number(stock));
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ data: row });
});

app.put('/api/products/:id', (req, res) => {
  const { name, category, price, stock } = req.body;
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Produk tidak ditemukan' });

  const stmt = db.prepare(`
    UPDATE products
    SET name = ?, category = ?, price = ?, stock = ?, updated_at = datetime('now')
    WHERE id = ?
  `);
  stmt.run(
    name ?? existing.name,
    category ?? existing.category,
    price != null ? Number(price) : existing.price,
    stock != null ? Number(stock) : existing.stock,
    req.params.id
  );
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  res.json({ data: row });
});

app.delete('/api/products/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.json({ data: { id: Number(req.params.id) } });
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
