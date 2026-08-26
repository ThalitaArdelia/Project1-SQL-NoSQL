# Proyek 1 — Manajemen State dengan SQL dan NoSQL

Aplikasi manajemen inventaris sederhana yang mendemonstrasikan **Sub-CPMK-3.3**:
manajemen state yang efektif di client-side, dengan integrasi database **SQL**
(server, sumber kebenaran / *source of truth*) dan **NoSQL** (client, cache lokal).

## Arsitektur

```
Browser (client)                         Server (Node.js)
┌────────────────────────┐   REST API    ┌───────────────────────┐
│ app.js (state in-memory)│◄────/api────► │ Express               │
│ IndexedDB  → cache data │               │ better-sqlite3 (SQL)  │
│ localStorage → tema,    │               │ tabel: products       │
│   filter kategori       │               └───────────────────────┘
└────────────────────────┘
```

- **SQL (SQLite via better-sqlite3)**: operasi CRUD produk (`products` table) —
  sumber data utama, semua tulis (create/update/delete) mengubah SQL di server.
- **NoSQL (IndexedDB)**: setiap kali client berhasil `GET /api/products`, data
  disalin ke IndexedDB sebagai cache. Jika request ke server gagal (mis. offline),
  aplikasi otomatis fallback membaca dari IndexedDB sehingga UI tetap menampilkan
  data terakhir.
- **localStorage**: menyimpan preferensi UI ringan (tema terang/gelap, kategori
  filter terakhir) yang tidak perlu disinkron ke server.

## Menjalankan secara lokal

```bash
npm install
npm start
# buka http://localhost:3000
```

## Struktur Proyek

```
project1-sql-nosql/
├── db/
│   └── database.js     # setup & seed SQLite
├── public/
│   ├── index.html
│   ├── styles.css
│   ├── idb.js           # wrapper IndexedDB (NoSQL client)
│   └── app.js            # state management + sinkronisasi
├── server.js             # Express + REST API (SQL CRUD)
├── package.json
└── .env.example
```

## API

| Method | Endpoint            | Deskripsi              |
|--------|----------------------|-------------------------|
| GET    | /api/products         | Ambil semua produk      |
| GET    | /api/products/:id      | Ambil satu produk       |
| POST   | /api/products          | Tambah produk           |
| PUT    | /api/products/:id       | Ubah produk             |
| DELETE | /api/products/:id       | Hapus produk            |

## Cara menguji perilaku offline

1. Jalankan aplikasi dan biarkan data ter-load (lihat status "Tersinkron dengan server").
2. Matikan server (`Ctrl+C`) lalu refresh halaman.
3. Aplikasi akan menampilkan status "Offline — menampilkan data cache" dan tetap
   menampilkan produk terakhir yang tersimpan di IndexedDB.
