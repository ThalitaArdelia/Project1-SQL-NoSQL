/**
 * State management di client-side:
 * - localStorage  -> preferensi UI ringan (tema, filter kategori terakhir)
 * - IndexedDB     -> cache data produk (NoSQL) yang disinkronkan dari SQL server
 * - state {}      -> in-memory application state untuk render
 */
const API_BASE = '/api/products';

const state = {
  products: [],
  filterCategory: 'Semua',
  editingId: null,
  online: navigator.onLine,
};

const els = {
  list: document.getElementById('product-list'),
  form: document.getElementById('product-form'),
  formTitle: document.getElementById('form-title'),
  name: document.getElementById('name'),
  category: document.getElementById('category'),
  price: document.getElementById('price'),
  stock: document.getElementById('stock'),
  cancelEdit: document.getElementById('cancel-edit'),
  filter: document.getElementById('filter-category'),
  status: document.getElementById('status'),
  themeToggle: document.getElementById('theme-toggle'),
};

// ---------- Preferensi UI via localStorage ----------
function loadUiPrefs() {
  const theme = localStorage.getItem('inventaris:theme') || 'light';
  document.documentElement.setAttribute('data-theme', theme);
  els.themeToggle.textContent = theme === 'dark' ? '☀️ Terang' : '🌙 Gelap';

  state.filterCategory = localStorage.getItem('inventaris:filter') || 'Semua';
}

els.themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('inventaris:theme', next);
  els.themeToggle.textContent = next === 'dark' ? '☀️ Terang' : '🌙 Gelap';
});

els.filter.addEventListener('change', () => {
  state.filterCategory = els.filter.value;
  localStorage.setItem('inventaris:filter', state.filterCategory);
  render();
});

// ---------- Sinkronisasi SQL (server) <-> IndexedDB (client cache) ----------
async function syncFromServer() {
  try {
    const res = await fetch(API_BASE);
    if (!res.ok) throw new Error('Gagal memuat data dari server');
    const { data } = await res.json();
    state.products = data;
    await idb.replaceAllProducts(data);
    await idb.setMeta('lastSync', new Date().toISOString());
    setStatus(`Tersinkron dengan server · ${data.length} produk`, 'ok');
  } catch (err) {
    console.warn('Fetch server gagal, memakai cache IndexedDB:', err.message);
    state.products = await idb.getAllProducts();
    const lastSync = await idb.getMeta('lastSync');
    setStatus(
      `Offline — menampilkan data cache${lastSync ? ' (sync terakhir: ' + new Date(lastSync).toLocaleString('id-ID') + ')' : ''}`,
      'warn'
    );
  }
  populateCategoryFilter();
  render();
}

function setStatus(text, kind) {
  els.status.textContent = text;
  els.status.className = `status status--${kind}`;
}

function populateCategoryFilter() {
  const categories = ['Semua', ...new Set(state.products.map((p) => p.category))];
  const current = els.filter.value || state.filterCategory;
  els.filter.innerHTML = categories.map((c) => `<option value="${c}">${c}</option>`).join('');
  els.filter.value = categories.includes(current) ? current : 'Semua';
  state.filterCategory = els.filter.value;
}

// ---------- Render ----------
function render() {
  const rows = state.products.filter(
    (p) => state.filterCategory === 'Semua' || p.category === state.filterCategory
  );

  if (rows.length === 0) {
    els.list.innerHTML = `<tr><td colspan="5" class="empty">Belum ada produk pada kategori ini.</td></tr>`;
    return;
  }

  els.list.innerHTML = rows
    .map(
      (p) => `
      <tr>
        <td>${escapeHtml(p.name)}</td>
        <td><span class="badge">${escapeHtml(p.category)}</span></td>
        <td>Rp${Number(p.price).toLocaleString('id-ID')}</td>
        <td>${p.stock}</td>
        <td class="actions">
          <button class="btn btn--ghost" data-action="edit" data-id="${p.id}">Ubah</button>
          <button class="btn btn--danger" data-action="delete" data-id="${p.id}">Hapus</button>
        </td>
      </tr>`
    )
    .join('');
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// ---------- CRUD form ----------
els.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    name: els.name.value.trim(),
    category: els.category.value.trim(),
    price: Number(els.price.value),
    stock: Number(els.stock.value),
  };
  if (!payload.name || !payload.category) return;

  try {
    if (state.editingId) {
      const res = await fetch(`${API_BASE}/${state.editingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const { data } = await res.json();
      await idb.putProduct(data);
      setStatus(`Produk "${data.name}" diperbarui`, 'ok');
    } else {
      const res = await fetch(API_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const { data } = await res.json();
      await idb.putProduct(data);
      setStatus(`Produk "${data.name}" ditambahkan`, 'ok');
    }
    resetForm();
    await syncFromServer();
  } catch (err) {
    setStatus('Gagal menyimpan: server tidak terjangkau (mode offline belum mendukung tulis)', 'warn');
  }
});

els.list.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  const product = state.products.find((p) => p.id === id);
  if (!product) return;

  if (btn.dataset.action === 'edit') {
    startEdit(product);
  } else if (btn.dataset.action === 'delete') {
    if (!confirm(`Hapus produk "${product.name}"?`)) return;
    try {
      await fetch(`${API_BASE}/${id}`, { method: 'DELETE' });
      await idb.deleteProduct(id);
      setStatus(`Produk "${product.name}" dihapus`, 'ok');
      await syncFromServer();
    } catch {
      setStatus('Gagal menghapus: server tidak terjangkau', 'warn');
    }
  }
});

function startEdit(product) {
  state.editingId = product.id;
  els.formTitle.textContent = `Ubah Produk #${product.id}`;
  els.name.value = product.name;
  els.category.value = product.category;
  els.price.value = product.price;
  els.stock.value = product.stock;
  els.cancelEdit.hidden = false;
  els.name.focus();
}

function resetForm() {
  state.editingId = null;
  els.formTitle.textContent = 'Tambah Produk';
  els.form.reset();
  els.cancelEdit.hidden = true;
}

els.cancelEdit.addEventListener('click', resetForm);

// ---------- Online/offline awareness ----------
window.addEventListener('online', () => { state.online = true; syncFromServer(); });
window.addEventListener('offline', () => {
  state.online = false;
  setStatus('Koneksi terputus — beralih ke cache IndexedDB', 'warn');
});

// ---------- Init ----------
loadUiPrefs();
syncFromServer();
