/**
 * Daily Sales Report - Application Logic
 * Data stored in Firebase Firestore
 */

const INITIAL_PAGE_SIZE = 10;
const PAGE_INCREMENT = 10;
const SALES_COLLECTION = 'sales';

// Firestore instance (set in init)
let db = null;
let salesCache = [];

// --- Data Layer (Firestore) ---

function getSales() {
  return salesCache;
}

function docToSale(doc) {
  const data = doc.data();
  return {
    id: doc.id,
    amount: data.amount || 0,
    date: data.date || '',
    createdAt: data.createdAt || 0,
    unitsSold: data.unitsSold || 0,
    notes: data.notes || '',
  };
}

function setupFirestoreListener() {
  if (!db) return;
  const salesRef = db.collection(SALES_COLLECTION);
  salesRef.orderBy('createdAt', 'desc').onSnapshot(
    (snapshot) => {
      salesCache = snapshot.docs.map(docToSale);
      const { from, to } = getFilterDates();
      renderDashboard(from, to);
      renderSalesList();
    },
    (err) => {
      console.error('Firestore error:', err);
      showFormMessage('Failed to load data. Check Firebase config and rules.', 'error');
    }
  );
}

async function addSale(sale) {
  if (!db) return null;
  try {
    const doc = {
      amount: Number(sale.amount),
      date: sale.date,
      createdAt: Date.now(),
      unitsSold: Math.max(0, parseInt(sale.unitsSold, 10) || 0),
      notes: sale.notes ? String(sale.notes) : '',
    };
    const ref = await db.collection(SALES_COLLECTION).add(doc);
    return { id: ref.id, ...doc };
  } catch (e) {
    console.error('Add sale error:', e);
    return null;
  }
}

async function deleteSale(id) {
  if (!db) return false;
  try {
    await db.collection(SALES_COLLECTION).doc(id).delete();
    return true;
  } catch (e) {
    console.error('Delete sale error:', e);
    return false;
  }
}

// --- Business Logic ---

function getDailyRevenue(dateStr) {
  const sales = getSales();
  const target = normalizeDate(dateStr);
  return sales
    .filter((s) => normalizeDate(s.date) === target)
    .reduce((sum, s) => sum + (s.amount || 0), 0);
}

function getMonthlyRevenue(year, month) {
  const sales = getSales();
  return sales
    .filter((s) => {
      const d = parseDate(s.date);
      return d && d.year === year && d.month === month;
    })
    .reduce((sum, s) => sum + (s.amount || 0), 0);
}

function getYearlyRevenue(year) {
  const sales = getSales();
  return sales
    .filter((s) => {
      const d = parseDate(s.date);
      return d && d.year === year;
    })
    .reduce((sum, s) => sum + (s.amount || 0), 0);
}

function isDateInRange(dateStr, fromStr, toStr) {
  const d = normalizeDate(dateStr);
  const from = normalizeDate(fromStr);
  const to = normalizeDate(toStr);
  if (!d || !from || !to) return false;
  return d >= from && d <= to;
}

function getPeriodRevenue(fromStr, toStr) {
  const sales = getSales();
  return sales
    .filter((s) => isDateInRange(s.date, fromStr, toStr))
    .reduce((sum, s) => sum + (s.amount || 0), 0);
}

function getPeriodUnits(fromStr, toStr) {
  const sales = getSales();
  return sales
    .filter((s) => isDateInRange(s.date, fromStr, toStr))
    .reduce((sum, s) => sum + (s.unitsSold || 0), 0);
}

function normalizeDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
  };
}

// --- Formatting ---

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatMonthYear(year, month) {
  const d = new Date(year, month - 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// --- UI ---

function getTodayISO() {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

function renderDashboard(fromStr, toStr) {
  const from = fromStr || getTodayISO();
  const to = toStr || getTodayISO();
  const endDate = parseDate(to);
  const year = endDate ? endDate.year : new Date().getFullYear();
  const month = endDate ? endDate.month : new Date().getMonth() + 1;

  const periodRevenue = getPeriodRevenue(from, to);
  const totalUnits = getPeriodUnits(from, to);
  const daily = getDailyRevenue(to);
  const monthly = getMonthlyRevenue(year, month);
  const yearly = getYearlyRevenue(year);

  document.getElementById('period-revenue').textContent = formatCurrency(periodRevenue);
  document.getElementById('total-units').textContent = totalUnits.toLocaleString('en-IN');
  document.getElementById('daily-revenue').textContent = formatCurrency(daily);
  document.getElementById('monthly-revenue').textContent = formatCurrency(monthly);
  document.getElementById('yearly-revenue').textContent = formatCurrency(yearly);

  document.getElementById('period-date').textContent = `${formatDisplayDate(from)} – ${formatDisplayDate(to)}`;
  document.getElementById('units-date').textContent = `${formatDisplayDate(from)} – ${formatDisplayDate(to)}`;
  document.getElementById('daily-date').textContent = formatDisplayDate(to);
  document.getElementById('monthly-date').textContent = formatMonthYear(year, month);
  document.getElementById('yearly-date').textContent = String(year);
}

let displayedCount = INITIAL_PAGE_SIZE;

function renderSalesList() {
  const sales = getSales().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const tbody = document.getElementById('sales-tbody');
  const emptyState = document.getElementById('empty-state');
  const table = document.getElementById('sales-table');
  const showMoreBtn = document.getElementById('show-more-btn');

  if (sales.length === 0) {
    table.style.display = 'none';
    emptyState.hidden = false;
    emptyState.innerHTML = '<p>No sales yet — add your first sale above.</p>';
    showMoreBtn.hidden = true;
    tbody.innerHTML = '';
    return;
  }

  table.style.display = '';
  emptyState.hidden = true;

  const toShow = Math.min(displayedCount, sales.length);
  const slice = sales.slice(0, toShow);

  tbody.innerHTML = slice
    .map(
      (s) => `
    <tr data-id="${s.id}">
      <td>${formatDisplayDate(s.date)}</td>
      <td class="amount-cell">${formatCurrency(s.amount)}</td>
      <td>${(s.unitsSold || 0).toLocaleString('en-IN')}</td>
      <td class="notes-cell" title="${escapeHtml(s.notes || '')}">${escapeHtml(s.notes || '—')}</td>
      <td>
        <button type="button" class="btn btn-danger delete-btn" data-id="${s.id}" aria-label="Delete sale">Delete</button>
      </td>
    </tr>
  `
    )
    .join('');

  showMoreBtn.hidden = sales.length <= INITIAL_PAGE_SIZE || toShow >= sales.length;
  showMoreBtn.textContent =
    toShow >= sales.length
      ? 'Show More'
      : `Show More (${sales.length - toShow} remaining)`;

  // Attach delete handlers
  tbody.querySelectorAll('.delete-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const id = e.currentTarget.dataset.id;
      if (id && confirm('Delete this sale?')) {
        const ok = await deleteSale(id);
        if (ok) {
          showFormMessage('Sale deleted.', 'success');
        } else {
          showFormMessage('Failed to delete.', 'error');
        }
      }
    });
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function getFilterDates() {
  const fromInput = document.getElementById('filter-from');
  const toInput = document.getElementById('filter-to');
  const today = getTodayISO();
  return {
    from: fromInput?.value || today,
    to: toInput?.value || today,
  };
}

function showFormMessage(text, type) {
  const el = document.getElementById('form-message');
  el.textContent = text;
  el.className = 'form-message ' + (type || '');
  el.hidden = !text;
  if (text) {
    setTimeout(() => {
      el.textContent = '';
      el.className = 'form-message';
      el.hidden = true;
    }, 3000);
  }
}

function init() {
  // Initialize Firebase
  if (typeof firebase === 'undefined') {
    showFormMessage('Firebase SDK failed to load. Check your connection.', 'error');
    return;
  }
  try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    setupFirestoreListener();
  } catch (e) {
    console.error('Firebase init error:', e);
    showFormMessage('Firebase initialization failed. Check firebase-config.js.', 'error');
    return;
  }

  // Set default date in form
  const dateInput = document.getElementById('date');
  if (dateInput) dateInput.value = getTodayISO();

  // Set default dates in filter
  const filterFromInput = document.getElementById('filter-from');
  const filterToInput = document.getElementById('filter-to');
  const today = getTodayISO();
  if (filterFromInput) filterFromInput.value = today;
  if (filterToInput) filterToInput.value = today;

  // Form submit
  const form = document.getElementById('sales-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amountEl = document.getElementById('amount');
      const dateEl = document.getElementById('date');
      const notesEl = document.getElementById('notes');

      const amount = parseFloat(amountEl?.value);
      const date = dateEl?.value || getTodayISO();
      const notes = notesEl?.value?.trim() || '';
      const unitsSold = document.getElementById('units')?.value;

      if (!amount || amount <= 0) {
        showFormMessage('Please enter a valid amount greater than 0.', 'error');
        return;
      }

      const sale = { amount, date, notes, unitsSold };
      const added = await addSale(sale);
      if (added) {
        amountEl.value = '';
        document.getElementById('units').value = '';
        dateEl.value = getTodayISO();
        notesEl.value = '';
        showFormMessage('Sale added successfully.', 'success');
      } else {
        showFormMessage('Failed to save. Check Firebase connection and rules.', 'error');
      }
    });
  }

  // Filter date change
  const updateDashboard = () => {
    const { from, to } = getFilterDates();
    renderDashboard(from, to);
  };
  if (filterFromInput) filterFromInput.addEventListener('change', updateDashboard);
  if (filterToInput) filterToInput.addEventListener('change', updateDashboard);

  // Show more
  const showMoreBtn = document.getElementById('show-more-btn');
  if (showMoreBtn) {
    showMoreBtn.addEventListener('click', () => {
      displayedCount += PAGE_INCREMENT;
      renderSalesList();
    });
  }

  // Initial render (onSnapshot will update when data loads)
  renderDashboard(getFilterDates().from, getFilterDates().to);
  renderSalesList();
}

// Run on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
