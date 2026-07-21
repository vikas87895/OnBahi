/* ============================================================
   Dukaan Bahi-Khata — Shop Ledger App
   Sara data browser ke localStorage mein store hota hai.
   ============================================================ */

const STORAGE_KEYS = {
  products: 'ledger_products',
  batches: 'ledger_batches',
  sales: 'ledger_sales',
  settings: 'ledger_settings',
};

// ---------- Storage helpers ----------
function loadData(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Load error', key, e);
    return [];
  }
}

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

let products = loadData(STORAGE_KEYS.products);
let batches = loadData(STORAGE_KEYS.batches);
let sales = loadData(STORAGE_KEYS.sales);
let settings = JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || 'null') || {
  shopName: 'Dukaan Bahi-Khata',
  brandColor: '#1B3A4B',
  lowStock: 5,
};

function persistAll() {
  saveData(STORAGE_KEYS.products, products);
  saveData(STORAGE_KEYS.batches, batches);
  saveData(STORAGE_KEYS.sales, sales);
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function todayStr() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function fmtMoney(n) {
  const num = Number(n) || 0;
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function fmtDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.remove('show'), 2400);
}

// ---------- Stock calculations ----------
function getProductBatches(productId) {
  return batches
    .filter(b => b.productId === productId)
    .sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));
}

function getCurrentStock(productId) {
  return getProductBatches(productId).reduce((sum, b) => sum + b.remainingQty, 0);
}

function getStockValue(productId) {
  return getProductBatches(productId).reduce((sum, b) => sum + b.remainingQty * b.costPerUnit, 0);
}

function getAvgCost(productId) {
  const qty = getCurrentStock(productId);
  if (qty <= 0) return 0;
  return getStockValue(productId) / qty;
}

function getTotalStockValue() {
  return products.reduce((sum, p) => sum + getStockValue(p.id), 0);
}

// FIFO consumption: purane (pehle khareede) batch pehle use honge
function consumeStockFIFO(productId, qty) {
  const availableBatches = getProductBatches(productId).filter(b => b.remainingQty > 0);
  const totalAvailable = availableBatches.reduce((s, b) => s + b.remainingQty, 0);
  if (qty > totalAvailable) {
    return { ok: false, available: totalAvailable };
  }
  let remaining = qty;
  const breakdown = [];
  for (const b of availableBatches) {
    if (remaining <= 0) break;
    const take = Math.min(b.remainingQty, remaining);
    b.remainingQty -= take;
    breakdown.push({ batchId: b.id, qty: take, costPerUnit: b.costPerUnit, purchaseDate: b.purchaseDate });
    remaining -= take;
  }
  return { ok: true, breakdown };
}

// ---------- Rendering: Dashboard ----------
function renderDashboard() {
  document.getElementById('statProducts').textContent = products.length;
  document.getElementById('statStockValue').textContent = fmtMoney(getTotalStockValue());

  const today = todayStr();
  const todaySales = sales.filter(s => s.date === today);
  const todayRevenue = todaySales.reduce((s, x) => s + x.totalRevenue, 0);
  const todayProfit = todaySales.reduce((s, x) => s + x.profit, 0);
  document.getElementById('statTodaySales').textContent = fmtMoney(todayRevenue);
  document.getElementById('statTodayProfit').textContent = fmtMoney(todayProfit);

  // Low stock
  const lowStockList = document.getElementById('lowStockList');
  const lowItems = products.filter(p => getCurrentStock(p.id) <= (settings.lowStock || 0));
  if (lowItems.length === 0) {
    lowStockList.innerHTML = '<p class="empty-hint">Sab theek hai — koi item kam stock mein nahi hai.</p>';
  } else {
    lowStockList.innerHTML = lowItems.map(p => `
      <div class="low-stock-row">
        <span>${escapeHtml(p.name)}</span>
        <span class="qty">${getCurrentStock(p.id)} bache hain</span>
      </div>
    `).join('');
  }

  // Recent sales (last 8)
  const recent = [...sales].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8);
  const tbody = document.querySelector('#recentSalesTable tbody');
  if (recent.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-hint">Abhi tak koi bikri record nahi hui.</td></tr>`;
  } else {
    tbody.innerHTML = recent.map(s => {
      const p = products.find(pr => pr.id === s.productId);
      return `<tr>
        <td>${fmtDate(s.date)}</td>
        <td style="font-family:'Inter',sans-serif">${escapeHtml(p ? p.name : '—')}</td>
        <td>${s.qty}</td>
        <td>${fmtMoney(s.sellPricePerUnit)}</td>
        <td>${fmtMoney(s.totalRevenue)}</td>
        <td class="${s.profit >= 0 ? 'profit-pos' : 'profit-neg'}">${fmtMoney(s.profit)}</td>
      </tr>`;
    }).join('');
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Rendering: Inventory ----------
function refreshProductDropdowns() {
  const opts = products
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
    .join('');
  const bSel = document.getElementById('bProduct');
  const sSel = document.getElementById('sProduct');
  const prevB = bSel.value, prevS = sSel.value;
  bSel.innerHTML = products.length ? opts : '<option value="">Pehle product jodo</option>';
  sSel.innerHTML = products.length ? opts : '<option value="">Pehle product jodo</option>';
  if (products.some(p => p.id === prevB)) bSel.value = prevB;
  if (products.some(p => p.id === prevS)) sSel.value = prevS;
  updateStockHint();
}

function renderInventory(filterText) {
  const tbody = document.querySelector('#inventoryTable tbody');
  const filter = (filterText || '').toLowerCase();
  const rows = products
    .filter(p => p.name.toLowerCase().includes(filter))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-hint">Koi product nahi mila. Upar se naya jodo.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(p => {
    const stock = getCurrentStock(p.id);
    const isLow = stock <= (settings.lowStock || 0);
    return `<tr>
      <td style="font-family:'Inter',sans-serif;font-weight:500">${escapeHtml(p.name)}</td>
      <td style="font-family:'Inter',sans-serif;color:var(--text-soft)">${escapeHtml(p.category || '—')}</td>
      <td style="${isLow ? 'color:var(--red);font-weight:600' : ''}">${stock}</td>
      <td>${fmtMoney(getAvgCost(p.id))}</td>
      <td>${fmtMoney(getStockValue(p.id))}</td>
      <td><button class="mini-btn" data-delete-product="${p.id}">Delete</button></td>
    </tr>`;
  }).join('');
}

// ---------- Rendering: Sales ----------
function updateStockHint() {
  const pid = document.getElementById('sProduct').value;
  const hint = document.getElementById('stockHint');
  if (!pid) { hint.textContent = 'Stock available: —'; return; }
  hint.textContent = `Stock available: ${getCurrentStock(pid)}`;
}

function renderAllSales() {
  const tbody = document.querySelector('#allSalesTable tbody');
  const rows = [...sales].sort((a, b) => b.createdAt - a.createdAt);
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty-hint">Abhi tak koi bikri record nahi hui.</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map(s => {
    const p = products.find(pr => pr.id === s.productId);
    return `<tr>
      <td>${fmtDate(s.date)}</td>
      <td style="font-family:'Inter',sans-serif">${escapeHtml(p ? p.name : '(deleted)')}</td>
      <td>${s.qty}</td>
      <td>${fmtMoney(s.sellPricePerUnit)}</td>
      <td>${fmtMoney(s.totalRevenue)}</td>
      <td>${fmtMoney(s.totalCost)}</td>
      <td class="${s.profit >= 0 ? 'profit-pos' : 'profit-neg'}">${fmtMoney(s.profit)}</td>
      <td><button class="mini-btn" data-delete-sale="${s.id}">Undo</button></td>
    </tr>`;
  }).join('');
}

// ---------- Reports ----------
function computeReport(fromDate, toDate) {
  const inRange = sales.filter(s => (!fromDate || s.date >= fromDate) && (!toDate || s.date <= toDate));
  const byProduct = {};
  for (const s of inRange) {
    if (!byProduct[s.productId]) {
      byProduct[s.productId] = { qty: 0, cost: 0, revenue: 0, profit: 0 };
    }
    byProduct[s.productId].qty += s.qty;
    byProduct[s.productId].cost += s.totalCost;
    byProduct[s.productId].revenue += s.totalRevenue;
    byProduct[s.productId].profit += s.profit;
  }
  const rows = Object.keys(byProduct).map(pid => {
    const p = products.find(pr => pr.id === pid);
    return { name: p ? p.name : '(deleted product)', ...byProduct[pid] };
  }).sort((a, b) => b.revenue - a.revenue);

  const totals = rows.reduce((acc, r) => {
    acc.qty += r.qty; acc.cost += r.cost; acc.revenue += r.revenue; acc.profit += r.profit;
    return acc;
  }, { qty: 0, cost: 0, revenue: 0, profit: 0 });

  return { rows, totals };
}

function renderReportTable(fromDate, toDate) {
  const { rows, totals } = computeReport(fromDate, toDate);
  const tbody = document.querySelector('#reportTable tbody');
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-hint">Is date range mein koi bikri nahi mili.</td></tr>`;
  } else {
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td style="font-family:'Inter',sans-serif">${escapeHtml(r.name)}</td>
        <td>${r.qty}</td>
        <td>${fmtMoney(r.cost)}</td>
        <td>${fmtMoney(r.revenue)}</td>
        <td class="${r.profit >= 0 ? 'profit-pos' : 'profit-neg'}">${fmtMoney(r.profit)}</td>
      </tr>
    `).join('');
  }

  document.getElementById('reportSummary').innerHTML = `
    <div class="rs-item"><span class="rs-label">Total Qty Sold</span><span class="rs-value">${totals.qty}</span></div>
    <div class="rs-item"><span class="rs-label">Total Cost</span><span class="rs-value">${fmtMoney(totals.cost)}</span></div>
    <div class="rs-item"><span class="rs-label">Total Revenue</span><span class="rs-value">${fmtMoney(totals.revenue)}</span></div>
    <div class="rs-item"><span class="rs-label">Total Profit</span><span class="rs-value">${fmtMoney(totals.profit)}</span></div>
  `;
  return { rows, totals };
}

// ---------- PDF Export ----------
function hexToRgb(hex) {
  const m = hex.replace('#', '');
  const bigint = parseInt(m, 16);
  return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
}

function exportPdf(fromDate, toDate) {
  const { rows, totals } = computeReport(fromDate, toDate);
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const brandRgb = hexToRgb(settings.brandColor || '#1B3A4B');

  // Header bar
  doc.setFillColor(...brandRgb);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(settings.shopName || 'Dukaan Bahi-Khata', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const rangeLabel = fromDate && toDate ? `${fmtDate(fromDate)} se ${fmtDate(toDate)} tak` : 'Poori report (shuru se aaj tak)';
  doc.text(rangeLabel, 14, 23);
  doc.text('Banaya gaya: ' + fmtDate(todayStr()), 150, 23);

  doc.setTextColor(30, 30, 30);

  // Summary boxes
  let y = 40;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Sale/Purchase Report', 14, y);
  y += 8;

  const summaryPairs = [
    ['Total Qty Sold', String(totals.qty)],
    ['Total Cost', fmtMoney(totals.cost)],
    ['Total Revenue', fmtMoney(totals.revenue)],
    ['Total Profit', fmtMoney(totals.profit)],
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  let sx = 14;
  summaryPairs.forEach(([label, val]) => {
    doc.setTextColor(110, 110, 110);
    doc.text(label, sx, y);
    doc.setTextColor(20, 20, 20);
    doc.setFont('helvetica', 'bold');
    doc.text(val, sx, y + 6);
    doc.setFont('helvetica', 'normal');
    sx += 48;
  });

  y += 14;

  // Table
  doc.autoTable({
    startY: y,
    head: [['Product', 'Qty Sold', 'Total Cost', 'Total Revenue', 'Profit']],
    body: rows.length
      ? rows.map(r => [r.name, String(r.qty), fmtMoney(r.cost), fmtMoney(r.revenue), fmtMoney(r.profit)])
      : [['Is range mein koi bikri nahi mili.', '', '', '', '']],
    headStyles: { fillColor: brandRgb, textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 4 },
    alternateRowStyles: { fillColor: [250, 246, 236] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    foot: [['TOTAL', String(totals.qty), fmtMoney(totals.cost), fmtMoney(totals.revenue), fmtMoney(totals.profit)]],
    footStyles: { fillColor: [240, 234, 214], textColor: 20, fontStyle: 'bold' },
  });

  // Inventory snapshot on new page
  doc.addPage();
  doc.setFillColor(...brandRgb);
  doc.rect(0, 0, 210, 20, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('Current Stock Snapshot', 14, 13);
  doc.setTextColor(30, 30, 30);

  const invRows = products.map(p => [
    p.name,
    p.category || '—',
    String(getCurrentStock(p.id)),
    fmtMoney(getAvgCost(p.id)),
    fmtMoney(getStockValue(p.id)),
  ]);

  doc.autoTable({
    startY: 28,
    head: [['Product', 'Category', 'Stock Qty', 'Avg Cost', 'Stock Value']],
    body: invRows.length ? invRows : [['Koi product nahi hai.', '', '', '', '']],
    headStyles: { fillColor: brandRgb, textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 4 },
    alternateRowStyles: { fillColor: [250, 246, 236] },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
  });

  const fname = `${(settings.shopName || 'shop').replace(/\s+/g, '_')}_report_${todayStr()}.pdf`;
  doc.save(fname);
}

// ---------- Backup / Restore ----------
function downloadBackup() {
  const payload = {
    products, batches, sales, settings,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ledger_backup_${todayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup download ho gaya');
}

function restoreBackup(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data.products || !data.batches || !data.sales) throw new Error('Invalid file');
      products = data.products;
      batches = data.batches;
      sales = data.sales;
      settings = data.settings || settings;
      persistAll();
      showToast('Data restore ho gaya');
      renderAll();
    } catch (e) {
      alert('Ye file valid backup nahi lag rahi. Dobara try karo.');
    }
  };
  reader.readAsText(file);
}

// ---------- Render everything ----------
function renderAll() {
  refreshProductDropdowns();
  renderDashboard();
  renderInventory(document.getElementById('inventorySearch').value);
  renderAllSales();
  document.getElementById('shopNameDisplay').textContent = settings.shopName || 'Dukaan Bahi-Khata';
  document.getElementById('setShopName').value = settings.shopName || '';
  document.getElementById('setBrandColor').value = settings.brandColor || '#1B3A4B';
  document.getElementById('setLowStock').value = settings.lowStock ?? 5;
}

// ---------- Event wiring ----------
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('todayDateLabel').textContent = fmtDate(todayStr());
  document.getElementById('bDate').value = todayStr();
  document.getElementById('sDate').value = todayStr();

  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  document.getElementById('repFrom').value = firstOfMonth;
  document.getElementById('repTo').value = todayStr();

  // Tab switching
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    });
  });

  // Add product
  document.getElementById('productForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('pName').value.trim();
    if (!name) return;
    products.push({
      id: uid(),
      name,
      category: document.getElementById('pCategory').value.trim(),
      sku: document.getElementById('pSku').value.trim(),
    });
    persistAll();
    e.target.reset();
    renderAll();
    showToast('Product jud gaya');
  });

  // Add batch (stock)
  document.getElementById('batchForm').addEventListener('submit', e => {
    e.preventDefault();
    const productId = document.getElementById('bProduct').value;
    if (!productId) { showToast('Pehle product jodo'); return; }
    batches.push({
      id: uid(),
      productId,
      purchaseDate: document.getElementById('bDate').value || todayStr(),
      qty: parseFloat(document.getElementById('bQty').value),
      remainingQty: parseFloat(document.getElementById('bQty').value),
      costPerUnit: parseFloat(document.getElementById('bCost').value),
    });
    persistAll();
    document.getElementById('bQty').value = '';
    document.getElementById('bCost').value = '';
    renderAll();
    showToast('Stock add ho gaya');
  });

  // Record sale
  document.getElementById('saleForm').addEventListener('submit', e => {
    e.preventDefault();
    const errEl = document.getElementById('saleError');
    errEl.textContent = '';
    const productId = document.getElementById('sProduct').value;
    const qty = parseFloat(document.getElementById('sQty').value);
    const sellPrice = parseFloat(document.getElementById('sPrice').value);
    const date = document.getElementById('sDate').value || todayStr();

    if (!productId) { errEl.textContent = 'Pehle product jodo.'; return; }

    const result = consumeStockFIFO(productId, qty);
    if (!result.ok) {
      errEl.textContent = `Itna stock nahi hai. Sirf ${result.available} available hai.`;
      return;
    }
    const totalCost = result.breakdown.reduce((s, b) => s + b.qty * b.costPerUnit, 0);
    const totalRevenue = qty * sellPrice;
    sales.push({
      id: uid(),
      productId,
      date,
      qty,
      sellPricePerUnit: sellPrice,
      totalRevenue,
      totalCost,
      profit: totalRevenue - totalCost,
      breakdown: result.breakdown,
      createdAt: Date.now(),
    });
    persistAll();
    e.target.reset();
    document.getElementById('sDate').value = todayStr();
    renderAll();
    showToast('Bikri record ho gayi');
  });

  document.getElementById('sProduct').addEventListener('change', updateStockHint);

  // Inventory search
  document.getElementById('inventorySearch').addEventListener('input', e => {
    renderInventory(e.target.value);
  });

  // Delete product / undo sale (event delegation)
  document.getElementById('inventoryTable').addEventListener('click', e => {
    const id = e.target.dataset.deleteProduct;
    if (!id) return;
    if (!confirm('Ye product aur uska pura stock history delete karna hai?')) return;
    products = products.filter(p => p.id !== id);
    batches = batches.filter(b => b.productId !== id);
    persistAll();
    renderAll();
    showToast('Product delete ho gaya');
  });

  document.getElementById('allSalesTable').addEventListener('click', e => {
    const id = e.target.dataset.deleteSale;
    if (!id) return;
    if (!confirm('Ye bikri undo karni hai? Stock wapas add ho jayega.')) return;
    const sale = sales.find(s => s.id === id);
    if (sale) {
      // restore stock to original batches
      sale.breakdown.forEach(b => {
        const batch = batches.find(bt => bt.id === b.batchId);
        if (batch) batch.remainingQty += b.qty;
      });
      sales = sales.filter(s => s.id !== id);
      persistAll();
      renderAll();
      showToast('Bikri undo ho gayi');
    }
  });

  // Reports
  document.getElementById('generateReportBtn').addEventListener('click', () => {
    const from = document.getElementById('repFrom').value;
    const to = document.getElementById('repTo').value;
    renderReportTable(from, to);
  });

  document.getElementById('customPdfBtn').addEventListener('click', () => {
    const from = document.getElementById('repFrom').value;
    const to = document.getElementById('repTo').value;
    exportPdf(from, to);
  });

  document.getElementById('quickPdfBtn').addEventListener('click', () => {
    exportPdf(null, null);
  });

  // Settings
  document.getElementById('settingsForm').addEventListener('submit', e => {
    e.preventDefault();
    settings.shopName = document.getElementById('setShopName').value.trim() || 'Dukaan Bahi-Khata';
    settings.brandColor = document.getElementById('setBrandColor').value;
    settings.lowStock = parseFloat(document.getElementById('setLowStock').value) || 0;
    persistAll();
    renderAll();
    showToast('Settings save ho gayi');
  });

  document.getElementById('backupBtn').addEventListener('click', downloadBackup);
  document.getElementById('restoreInput').addEventListener('change', e => {
    if (e.target.files[0]) restoreBackup(e.target.files[0]);
    e.target.value = '';
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    if (!confirm('Pakka sab data delete karna hai? Ye wapas nahi hoga.')) return;
    if (!confirm('Aakhri baar puchh raha hoon — sab kuch (products, stock, sales) delete ho jayega. Continue?')) return;
    products = []; batches = []; sales = [];
    persistAll();
    renderAll();
    showToast('Sab data reset ho gaya');
  });

  renderAll();
});
