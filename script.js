/* ============================================================
   GoldTrack — script.js
   Vanilla JS | LocalStorage | Chart.js
   ============================================================ */

'use strict';

/* ============================================================
   CONSTANTS & STORAGE KEY
   ============================================================ */
const STORAGE_KEY = 'goldtrack_records_v1';

/* ============================================================
   STATE
   ============================================================ */
let records = [];          // all investment records
let monthlyChart = null;   // Chart.js instance

/* ============================================================
   UTILITY: LocalStorage helpers
   ============================================================ */

/** Load records from localStorage */
function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    records = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(records)) records = [];
  } catch (e) {
    console.error('Failed to load records:', e);
    records = [];
  }
}

/** Save records to localStorage */
function saveRecords() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (e) {
    console.error('Failed to save records:', e);
    showToast('Storage error — data may not persist.', 'error');
  }
}

/** Generate a simple unique ID */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ============================================================
   UTILITY: Formatting
   ============================================================ */

/** Format number as Indian Rupee string (₹1,23,456.78) */
function formatINR(num) {
  if (isNaN(num)) return '₹0.00';
  return '₹' + Number(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

/** Format mg with 4 decimal places */
function formatMg(num) {
  return Number(num).toFixed(4) + ' mg';
}

/** Format a date string (YYYY-MM-DD) to display (DD MMM YYYY) */
function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${String(d).padStart(2,'0')} ${months[m-1]} ${y}`;
}

/** Return "YYYY-MM" from a date string */
function monthKey(dateStr) {
  if (!dateStr || dateStr.length < 7) return '';
  return dateStr.slice(0, 7);
}

/** Friendly month label (e.g. "May 2025") */
function friendlyMonth(yyyyMM) {
  if (!yyyyMM) return '';
  const [y, m] = yyyyMM.split('-').map(Number);
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[m-1]} ${y}`;
}

/* ============================================================
   UTILITY: Toast notifications
   ============================================================ */
let toastTimer = null;

/**
 * Show a toast message.
 * @param {string} msg
 * @param {'success'|'error'|'info'} type
 */
function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast toast-${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2800);
}

/* ============================================================
   UTILITY: Set today's date as default
   ============================================================ */
function setDefaultDate() {
  const dateInput = document.getElementById('date');
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  dateInput.value = `${y}-${m}-${d}`;
}

/* ============================================================
   DASHBOARD: Compute & render summary cards
   ============================================================ */
function renderDashboard() {
  let totalMom = 0;
  let totalMe  = 0;
  let totalGold = 0;

  records.forEach(r => {
    totalMom  += Number(r.momAmount)  || 0;
    totalMe   += Number(r.myAmount)   || 0;
    totalGold += Number(r.goldBought) || 0;
  });

  const totalCombined = totalMom + totalMe;

  document.getElementById('dash-mom').textContent      = formatINR(totalMom);
  document.getElementById('dash-me').textContent       = formatINR(totalMe);
  document.getElementById('dash-combined').textContent = formatINR(totalCombined);
  document.getElementById('dash-gold').textContent     = formatMg(totalGold);
  document.getElementById('dash-entries').textContent  = records.length;
}

/* ============================================================
   FORM: Live preview while user types
   ============================================================ */
function setupLivePreview() {
  const fields = ['momAmount', 'myAmount', 'goldPrice'];
  fields.forEach(id => {
    document.getElementById(id).addEventListener('input', updatePreview);
  });
}

function updatePreview() {
  const mom   = parseFloat(document.getElementById('momAmount').value) || 0;
  const me    = parseFloat(document.getElementById('myAmount').value)  || 0;
  const price = parseFloat(document.getElementById('goldPrice').value) || 0;

  const previewBar = document.getElementById('previewBar');

  if ((mom > 0 || me > 0) && price > 0) {
    const total = mom + me;
    const gold  = total / price;
    document.getElementById('prevTotal').textContent = formatINR(total);
    document.getElementById('prevGold').textContent  = formatMg(gold);
    previewBar.hidden = false;
  } else {
    previewBar.hidden = true;
  }
}

/* ============================================================
   FORM: Handle submission — add a new record
   ============================================================ */
function handleFormSubmit(e) {
  e.preventDefault();

  const date      = document.getElementById('date').value.trim();
  const momAmount = parseFloat(document.getElementById('momAmount').value);
  const myAmount  = parseFloat(document.getElementById('myAmount').value);
  const goldPrice = parseFloat(document.getElementById('goldPrice').value);

  // Validate
  if (!date) { showToast('Please select a date.', 'error'); return; }
  if (isNaN(momAmount) || momAmount < 0) { showToast('Enter a valid Mom amount.', 'error'); return; }
  if (isNaN(myAmount)  || myAmount  < 0) { showToast('Enter a valid My amount.', 'error'); return; }
  if (isNaN(goldPrice) || goldPrice <= 0) { showToast('Gold price must be greater than 0.', 'error'); return; }
  if (momAmount === 0 && myAmount === 0) { showToast('At least one investment must be > 0.', 'error'); return; }

  const totalInvestment = momAmount + myAmount;
  const goldBought      = totalInvestment / goldPrice;

  const record = {
    id: uid(),
    date,
    momAmount,
    myAmount,
    totalInvestment,
    goldPrice,
    goldBought,
    createdAt: Date.now()
  };

  records.unshift(record);   // latest first
  saveRecords();
  renderAll();

  // Show success feedback
  showToast(`Saved! +${formatMg(goldBought)} gold added. ✨`, 'success');

  // Reset form
  document.getElementById('investmentForm').reset();
  setDefaultDate();
  document.getElementById('previewBar').hidden = true;
}

/* ============================================================
   DELETE: Remove a record by ID
   ============================================================ */
function deleteRecord(id) {
  const rec = records.find(r => r.id === id);
  const label = rec ? formatDate(rec.date) : 'this record';

  // Confirmation dialog
  const confirmed = confirm(`Delete record for ${label}?\n\nThis cannot be undone.`);
  if (!confirmed) return;

  records = records.filter(r => r.id !== id);
  saveRecords();
  renderAll();
  showToast('Record deleted.', 'info');
}

/* ============================================================
   HISTORY TABLE: Render rows
   ============================================================ */
function renderTable(filteredRecords) {
  const tbody      = document.getElementById('historyBody');
  const emptyState = document.getElementById('emptyState');

  tbody.innerHTML = '';

  // Show/hide empty state
  if (filteredRecords.length === 0) {
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;

  filteredRecords.forEach((r, idx) => {
    const tr = document.createElement('tr');
    if (idx === 0) tr.classList.add('row-new');  // flash newest row

    tr.innerHTML = `
      <td>${formatDate(r.date)}</td>
      <td>${formatINR(r.momAmount)}</td>
      <td>${formatINR(r.myAmount)}</td>
      <td class="total-cell">${formatINR(r.totalInvestment)}</td>
      <td>${formatINR(r.goldPrice)}/mg</td>
      <td class="gold-cell">${Number(r.goldBought).toFixed(4)}</td>
      <td>
        <button class="btn-delete" data-id="${r.id}" aria-label="Delete record for ${formatDate(r.date)}">
          🗑 Del
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // Attach delete event listeners
  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => deleteRecord(btn.dataset.id));
  });
}

/* ============================================================
   SEARCH & FILTER
   ============================================================ */

/** Return filtered records based on search text and month filter */
function getFilteredRecords() {
  const searchVal = document.getElementById('searchDate').value.trim().toLowerCase();
  const monthVal  = document.getElementById('filterMonth').value;

  return records.filter(r => {
    const matchSearch = searchVal === '' ||
      r.date.includes(searchVal) ||
      formatDate(r.date).toLowerCase().includes(searchVal);

    const matchMonth = monthVal === '' || monthKey(r.date) === monthVal;

    return matchSearch && matchMonth;
  });
}

/** Populate the month filter dropdown */
function populateMonthFilter() {
  const select = document.getElementById('filterMonth');
  const current = select.value;

  // Collect unique months
  const monthsSet = new Set(records.map(r => monthKey(r.date)).filter(Boolean));
  const sortedMonths = Array.from(monthsSet).sort().reverse();

  // Rebuild options
  select.innerHTML = '<option value="">All Months</option>';
  sortedMonths.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = friendlyMonth(m);
    if (m === current) opt.selected = true;
    select.appendChild(opt);
  });
}

/* ============================================================
   CHART: Monthly bar chart using Chart.js
   ============================================================ */
function renderChart() {
  const ctx   = document.getElementById('monthlyChart');
  const empty = document.getElementById('chartEmpty');

  if (records.length === 0) {
    ctx.hidden = true;
    empty.hidden = false;
    if (monthlyChart) { monthlyChart.destroy(); monthlyChart = null; }
    return;
  }

  ctx.hidden  = false;
  empty.hidden = true;

  // Aggregate by month
  const monthData = {};
  records.forEach(r => {
    const mk = monthKey(r.date);
    if (!mk) return;
    if (!monthData[mk]) monthData[mk] = { mom: 0, me: 0, gold: 0 };
    monthData[mk].mom  += r.momAmount  || 0;
    monthData[mk].me   += r.myAmount   || 0;
    monthData[mk].gold += r.goldBought || 0;
  });

  const labels    = Object.keys(monthData).sort();
  const momData   = labels.map(k => +monthData[k].mom.toFixed(2));
  const meData    = labels.map(k => +monthData[k].me.toFixed(2));
  const goldData  = labels.map(k => +monthData[k].gold.toFixed(4));

  const labelsFriendly = labels.map(friendlyMonth);

  // Dark mode detection
  const isDark = document.documentElement.dataset.theme === 'dark';
  const gridColor = isDark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.06)';
  const tickColor = isDark ? '#a09070'                : '#6b6459';

  const chartData = {
    labels: labelsFriendly,
    datasets: [
      {
        label: "Mom's Investment (₹)",
        data: momData,
        backgroundColor: 'rgba(212,160,23,.75)',
        borderColor:     '#d4a017',
        borderWidth: 2,
        borderRadius: 6,
        yAxisID: 'y'
      },
      {
        label: "My Investment (₹)",
        data: meData,
        backgroundColor: 'rgba(45,106,79,.65)',
        borderColor:     '#2d6a4f',
        borderWidth: 2,
        borderRadius: 6,
        yAxisID: 'y'
      },
      {
        label: 'Gold (mg)',
        data: goldData,
        type: 'line',
        borderColor:     '#c0392b',
        backgroundColor: 'rgba(192,57,43,.12)',
        borderWidth: 2.5,
        pointRadius: 4,
        pointBackgroundColor: '#c0392b',
        tension: 0.38,
        fill: true,
        yAxisID: 'y2'
      }
    ]
  };

  if (monthlyChart) {
    // Update existing chart
    monthlyChart.data = chartData;
    monthlyChart.options.scales.x.ticks.color = tickColor;
    monthlyChart.options.scales.y.ticks.color = tickColor;
    monthlyChart.options.scales.y2.ticks.color = tickColor;
    monthlyChart.options.scales.x.grid.color   = gridColor;
    monthlyChart.options.scales.y.grid.color   = gridColor;
    monthlyChart.update();
    return;
  }

  monthlyChart = new Chart(ctx, {
    type: 'bar',
    data: chartData,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: tickColor,
            font: { family: 'DM Sans', size: 12 },
            usePointStyle: true
          }
        },
        tooltip: {
          backgroundColor: isDark ? '#1c1914' : '#fff',
          titleColor: isDark ? '#f0ead8' : '#1a1612',
          bodyColor:  isDark ? '#a09070' : '#6b6459',
          borderColor: isDark ? '#333026' : '#e8e2d8',
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label(ctx) {
              if (ctx.dataset.yAxisID === 'y2') return ` ${ctx.parsed.y.toFixed(4)} mg`;
              return ` ₹${ctx.parsed.y.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
            }
          }
        }
      },
      scales: {
        x: {
          ticks: { color: tickColor, font: { family: 'DM Sans', size: 11 } },
          grid:  { color: gridColor }
        },
        y: {
          position: 'left',
          ticks: {
            color: tickColor,
            font: { family: 'DM Sans', size: 11 },
            callback: v => '₹' + v.toLocaleString('en-IN')
          },
          grid: { color: gridColor }
        },
        y2: {
          position: 'right',
          ticks: {
            color: '#c0392b',
            font: { family: 'DM Sans', size: 11 },
            callback: v => v.toFixed(4) + ' mg'
          },
          grid: { drawOnChartArea: false }
        }
      }
    }
  });
}

/* ============================================================
   RENDER ALL — master refresh function
   ============================================================ */
function renderAll() {
  renderDashboard();
  populateMonthFilter();
  renderTable(getFilteredRecords());
  renderChart();
}

/* ============================================================
   CSV EXPORT
   ============================================================ */
function exportCSV() {
  if (records.length === 0) {
    showToast('Nothing to export yet.', 'info');
    return;
  }

  const headers = ['Date', 'Mom Amount (INR)', 'My Amount (INR)', 'Total Investment (INR)', 'Gold Price per mg (INR)', 'Gold Bought (mg)'];
  const rows = records.map(r => [
    r.date,
    r.momAmount.toFixed(2),
    r.myAmount.toFixed(2),
    r.totalInvestment.toFixed(2),
    r.goldPrice.toFixed(4),
    r.goldBought.toFixed(6)
  ]);

  const csvContent = [headers, ...rows]
    .map(row => row.map(cell => `"${cell}"`).join(','))
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);

  const a  = document.createElement('a');
  a.href   = url;
  a.download = `goldtrack_export_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);

  showToast(`Exported ${records.length} records to CSV. ✅`, 'success');
}

/* ============================================================
   CSV IMPORT
   ============================================================ */
function importCSV(file) {
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const text = e.target.result;
    const lines = text.trim().split('\n');

    if (lines.length < 2) {
      showToast('CSV appears empty or invalid.', 'error');
      return;
    }

    let importedCount = 0;
    let skippedCount  = 0;

    // Skip header row (index 0)
    for (let i = 1; i < lines.length; i++) {
      // Remove quotes, split by comma
      const cols = lines[i].split(',').map(c => c.replace(/"/g, '').trim());
      if (cols.length < 6) { skippedCount++; continue; }

      const [date, momAmount, myAmount, totalInvestment, goldPrice, goldBought] = cols;

      if (!date || isNaN(parseFloat(goldPrice)) || parseFloat(goldPrice) <= 0) {
        skippedCount++;
        continue;
      }

      // Avoid duplicates by date + amounts
      const duplicate = records.some(r =>
        r.date === date &&
        Math.abs(r.momAmount - parseFloat(momAmount)) < 0.001 &&
        Math.abs(r.myAmount  - parseFloat(myAmount))  < 0.001
      );
      if (duplicate) { skippedCount++; continue; }

      records.push({
        id: uid(),
        date,
        momAmount:       parseFloat(momAmount)       || 0,
        myAmount:        parseFloat(myAmount)        || 0,
        totalInvestment: parseFloat(totalInvestment) || 0,
        goldPrice:       parseFloat(goldPrice)       || 0,
        goldBought:      parseFloat(goldBought)      || 0,
        createdAt: Date.now()
      });
      importedCount++;
    }

    // Sort by date descending
    records.sort((a, b) => b.date.localeCompare(a.date));
    saveRecords();
    renderAll();

    if (importedCount > 0) {
      showToast(`Imported ${importedCount} records.${skippedCount ? ` ${skippedCount} skipped.` : ''} ✅`, 'success');
    } else {
      showToast(`No new records imported (${skippedCount} skipped / duplicates).`, 'info');
    }
  };
  reader.readAsText(file);

  // Reset file input so same file can be re-imported
  document.getElementById('importCSV').value = '';
}

/* ============================================================
   DARK MODE TOGGLE
   ============================================================ */
function setupThemeToggle() {
  const btn = document.getElementById('themeToggle');
  const icon = btn.querySelector('.theme-icon');

  // Restore preference
  const saved = localStorage.getItem('goldtrack_theme') || 'light';
  applyTheme(saved, icon);

  btn.addEventListener('click', () => {
    const current = document.documentElement.dataset.theme;
    const next    = current === 'dark' ? 'light' : 'dark';
    applyTheme(next, icon);
    localStorage.setItem('goldtrack_theme', next);
    // Re-render chart with new colors
    if (monthlyChart) { monthlyChart.destroy(); monthlyChart = null; }
    renderChart();
  });
}

function applyTheme(theme, iconEl) {
  document.documentElement.dataset.theme = theme;
  iconEl.textContent = theme === 'dark' ? '☀️' : '🌙';
}

/* ============================================================
   SEARCH & FILTER: Event listeners
   ============================================================ */
function setupFilterListeners() {
  document.getElementById('searchDate').addEventListener('input', () => {
    renderTable(getFilteredRecords());
  });
  document.getElementById('filterMonth').addEventListener('change', () => {
    renderTable(getFilteredRecords());
  });
}

/* ============================================================
   INIT — run on DOMContentLoaded
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {

  // Load data from localStorage
  loadRecords();

  // Set today as default date
  setDefaultDate();

  // Live preview
  setupLivePreview();

  // Theme toggle
  setupThemeToggle();

  // Form submit
  document.getElementById('investmentForm')
    .addEventListener('submit', handleFormSubmit);

  // CSV Export
  document.getElementById('exportCSV')
    .addEventListener('click', exportCSV);

  // CSV Import
  document.getElementById('importCSV')
    .addEventListener('change', e => importCSV(e.target.files[0]));

  // Search & filter
  setupFilterListeners();

  // Initial render
  renderAll();
});