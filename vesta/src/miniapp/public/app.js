// VESTA Mini App — Client-side JS

const tg = window.Telegram?.WebApp;
const API = '';  // Relative — same origin

// State
let householdId = null;
let memberId = null;
let state = {
  events: [],
  shopping: [],
  bills: [],
  members: []
};

// ─── INIT ─────────────────────────────────────────────

async function init() {
  // Initialise Telegram Mini App
  if (tg) {
    tg.ready();
    tg.expand();
    tg.setHeaderColor('#1E1712');
    tg.setBackgroundColor('#F8F4EE');
  }

  // Get household from URL param or Telegram initData
  const params = new URLSearchParams(window.location.search);
  const chatId = params.get('chat_id');

  if (chatId) {
    const res = await apiFetch(`/api/household/by-chat/${chatId}`);
    if (res?.household) {
      householdId = res.household.id;
    }
  }

  if (!householdId) {
    showError('Could not identify household. Open VESTA from your Telegram chat.');
    return;
  }

  await loadAllData();
  renderDashboard();
  switchTab('dashboard');
}

// ─── DATA ─────────────────────────────────────────────

async function loadAllData() {
  try {
    const data = await apiFetch(`/api/household/${householdId}/overview`);
    if (data) {
      state = { ...state, ...data };
    }
  } catch (e) {
    console.error('Load error:', e);
  }
}

async function apiFetch(path, options = {}) {
  try {
    const res = await fetch(API + path, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    return res.json();
  } catch (e) {
    console.error('API error:', e);
    return null;
  }
}

// ─── TABS ─────────────────────────────────────────────

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === `panel-${tabName}`);
  });

  // Render the right panel
  switch (tabName) {
    case 'dashboard': renderDashboard(); break;
    case 'shopping': renderShopping(); break;
    case 'calendar': renderCalendar(); break;
    case 'bills': renderBills(); break;
  }
}

// ─── DASHBOARD ────────────────────────────────────────

function renderDashboard() {
  const panel = document.getElementById('panel-dashboard');
  const today = new Date();
  const greeting = getGreeting();

  const upcomingToday = state.events.filter(e => e.event_date === today.toISOString().split('T')[0]);
  const overdueBills = state.bills.filter(b => b.due_date && new Date(b.due_date) < today);

  panel.innerHTML = `
    <div class="welcome-card">
      <h2>${greeting}</h2>
      <p>${buildDashboardSummary()}</p>
    </div>

    <div class="dashboard-grid">
      <div class="stat-card">
        <div class="stat-number">${state.shopping.length}</div>
        <div class="stat-label">Shopping Items</div>
      </div>
      <div class="stat-card">
        <div class="stat-number">${state.events.length}</div>
        <div class="stat-label">Events This Week</div>
      </div>
      <div class="stat-card">
        <div class="stat-number">${state.bills.length}</div>
        <div class="stat-label">Bills Due</div>
      </div>
      <div class="stat-card">
        <div class="stat-number">${state.members.length}</div>
        <div class="stat-label">Members</div>
      </div>
    </div>

    ${upcomingToday.length ? `
      <div class="section-header">
        <span class="section-title">Today</span>
      </div>
      ${upcomingToday.map(renderEventCard).join('')}
    ` : ''}

    ${overdueBills.length ? `
      <div class="section-header">
        <span class="section-title">Overdue Bills</span>
        <span class="section-count">${overdueBills.length}</span>
      </div>
      ${overdueBills.map(renderBillCard).join('')}
    ` : ''}

    ${state.members.length ? `
      <div class="section-header" style="margin-top: 8px;">
        <span class="section-title">Household</span>
      </div>
      <div style="padding: 4px 0;">
        ${state.members.map(m => `
          <span class="member-chip">
            <span class="member-avatar">${m.name[0].toUpperCase()}</span>
            ${m.name}
          </span>
        `).join('')}
      </div>
    ` : ''}
  `;
}

function getGreeting() {
  const hour = new Date().toLocaleString('en-AU', { timeZone: 'Australia/Brisbane', hour: 'numeric', hour12: false });
  const h = parseInt(hour);
  if (h < 12) return 'Good morning 🔥';
  if (h < 17) return 'Good afternoon 🔥';
  return 'Good evening 🔥';
}

function buildDashboardSummary() {
  const parts = [];
  if (state.shopping.length) parts.push(`${state.shopping.length} item${state.shopping.length !== 1 ? 's' : ''} on the shopping list`);
  if (state.events.length) parts.push(`${state.events.length} event${state.events.length !== 1 ? 's' : ''} this week`);
  if (state.bills.length) parts.push(`${state.bills.length} bill${state.bills.length !== 1 ? 's' : ''} to pay`);
  if (!parts.length) return "All clear — nothing urgent on the radar.";
  return parts.join(', ') + '.';
}

// ─── SHOPPING ─────────────────────────────────────────

function renderShopping() {
  const panel = document.getElementById('panel-shopping');

  panel.innerHTML = `
    <div class="section-header">
      <span class="section-title">Shopping List</span>
      ${state.shopping.length ? `<span class="section-count">${state.shopping.length}</span>` : ''}
    </div>

    <div class="add-form">
      <input type="text" class="add-input" id="shopping-input" placeholder="Add an item..." autocomplete="off">
      <button class="btn btn-primary" onclick="addShoppingItem()">Add</button>
    </div>

    <div id="shopping-list">
      ${state.shopping.length
        ? state.shopping.map(renderShoppingItem).join('')
        : `<div class="empty-state">
            <div class="empty-state-icon">🛒</div>
            <p>Shopping list is empty.</p>
          </div>`
      }
    </div>
  `;

  // Allow pressing Enter to add
  document.getElementById('shopping-input').addEventListener('keypress', e => {
    if (e.key === 'Enter') addShoppingItem();
  });
}

function renderShoppingItem(item) {
  return `
    <div class="shopping-item" id="item-${item.id}">
      <button class="shopping-item-check" onclick="markBought('${item.id}')" aria-label="Mark as bought"></button>
      <span class="shopping-item-name">${escapeHtml(item.item)}</span>
      ${item.quantity ? `<span class="shopping-item-qty">${escapeHtml(item.quantity)}</span>` : ''}
      <button class="btn-danger" onclick="removeShoppingItem('${item.id}')" aria-label="Remove">×</button>
    </div>
  `;
}

async function addShoppingItem() {
  const input = document.getElementById('shopping-input');
  const value = input.value.trim();
  if (!value) return;

  input.value = '';
  input.disabled = true;

  const res = await apiFetch('/api/shopping/add', {
    method: 'POST',
    body: JSON.stringify({ household_id: householdId, item: value })
  });

  input.disabled = false;

  if (res?.success) {
    state.shopping.push(res.data);
    renderShopping();
    showToast(`Added: ${value}`);
  } else {
    showToast('Could not add item. Try again.');
  }
}

async function markBought(itemId) {
  const itemEl = document.getElementById(`item-${itemId}`);
  if (itemEl) {
    itemEl.style.opacity = '0.4';
    itemEl.style.pointerEvents = 'none';
  }

  const res = await apiFetch(`/api/shopping/bought/${itemId}`, { method: 'POST' });

  if (res?.success) {
    state.shopping = state.shopping.filter(i => i.id !== itemId);
    setTimeout(() => {
      if (itemEl) itemEl.remove();
      if (!state.shopping.length) renderShopping();
      showToast('Marked as bought ✓');
    }, 300);
  } else {
    if (itemEl) {
      itemEl.style.opacity = '1';
      itemEl.style.pointerEvents = 'auto';
    }
  }
}

async function removeShoppingItem(itemId) {
  const res = await apiFetch(`/api/shopping/${itemId}`, { method: 'DELETE' });
  if (res?.success) {
    state.shopping = state.shopping.filter(i => i.id !== itemId);
    const itemEl = document.getElementById(`item-${itemId}`);
    if (itemEl) itemEl.remove();
    if (!state.shopping.length) renderShopping();
  }
}

// ─── CALENDAR ─────────────────────────────────────────

function renderCalendar() {
  const panel = document.getElementById('panel-calendar');

  panel.innerHTML = `
    <div class="section-header">
      <span class="section-title">Upcoming</span>
      ${state.events.length ? `<span class="section-count">${state.events.length}</span>` : ''}
    </div>

    <button class="btn btn-ghost" style="width:100%;justify-content:center;margin-bottom:16px;" onclick="openAddEventModal()">
      + Add Event
    </button>

    ${state.events.length
      ? state.events.map(renderEventCard).join('')
      : `<div class="empty-state">
          <div class="empty-state-icon">📅</div>
          <p>Nothing on the calendar this week.</p>
        </div>`
    }
  `;
}

function renderEventCard(event) {
  const date = new Date(event.event_date + 'T00:00:00');
  const day = date.getDate();
  const month = date.toLocaleString('en-AU', { month: 'short' });

  return `
    <div class="event-item">
      <div class="event-date-block">
        <span class="event-date-day">${day}</span>
        <span class="event-date-month">${month}</span>
      </div>
      <div class="event-details">
        <div class="event-title">${escapeHtml(event.title)}</div>
        ${event.event_time ? `<div class="event-time">at ${formatTime(event.event_time)}</div>` : ''}
        ${event.description ? `<div class="event-time">${escapeHtml(event.description)}</div>` : ''}
      </div>
    </div>
  `;
}

function openAddEventModal() {
  document.getElementById('modal-add-event').classList.add('open');
  document.getElementById('event-title-input').focus();
}

function closeAddEventModal() {
  document.getElementById('modal-add-event').classList.remove('open');
}

async function submitAddEvent() {
  const title = document.getElementById('event-title-input').value.trim();
  const date = document.getElementById('event-date-input').value;
  const time = document.getElementById('event-time-input').value;

  if (!title || !date) {
    showToast('Title and date are required');
    return;
  }

  const res = await apiFetch('/api/events/add', {
    method: 'POST',
    body: JSON.stringify({ household_id: householdId, title, event_date: date, event_time: time || null })
  });

  if (res?.success) {
    state.events.push(res.data);
    state.events.sort((a, b) => a.event_date.localeCompare(b.event_date));
    closeAddEventModal();
    renderCalendar();
    showToast(`Event added: ${title}`);
  } else {
    showToast('Could not add event. Try again.');
  }
}

// ─── BILLS ────────────────────────────────────────────

function renderBills() {
  const panel = document.getElementById('panel-bills');
  const today = new Date().toISOString().split('T')[0];

  const sorted = [...state.bills].sort((a, b) => {
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return a.due_date.localeCompare(b.due_date);
  });

  panel.innerHTML = `
    <div class="section-header">
      <span class="section-title">Bills & Subscriptions</span>
      ${sorted.length ? `<span class="section-count">${sorted.length}</span>` : ''}
    </div>

    ${sorted.length
      ? sorted.map(b => renderBillCard(b, today)).join('')
      : `<div class="empty-state">
          <div class="empty-state-icon">💰</div>
          <p>No upcoming bills. Nice work.</p>
        </div>`
    }
  `;
}

function renderBillCard(bill, today = new Date().toISOString().split('T')[0]) {
  const isUrgent = bill.due_date && bill.due_date <= new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const isOverdue = bill.due_date && bill.due_date < today;

  return `
    <div class="bill-item ${isUrgent || isOverdue ? 'bill-urgent' : ''}">
      <div class="bill-details">
        <div class="bill-name">${escapeHtml(bill.name)}</div>
        <div class="bill-due">${isOverdue ? '⚠️ Overdue · ' : ''}${bill.due_date ? `Due ${formatDate(bill.due_date)}` : 'No due date'}</div>
      </div>
      ${bill.amount ? `<div class="bill-amount">$${parseFloat(bill.amount).toFixed(0)}</div>` : ''}
      <button class="btn btn-sm btn-success" onclick="markBillPaid('${bill.id}')">Paid</button>
    </div>
  `;
}

async function markBillPaid(billId) {
  const res = await apiFetch(`/api/bills/paid/${billId}`, { method: 'POST' });
  if (res?.success) {
    state.bills = state.bills.filter(b => b.id !== billId);
    renderBills();
    showToast('Bill marked as paid ✓');
  }
}

// ─── UTILITIES ────────────────────────────────────────

function formatTime(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const ampm = h >= 12 ? 'pm' : 'am';
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, '0')}${ampm}`;
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

function showError(message) {
  document.getElementById('app').innerHTML = `
    <div style="padding: 40px 20px; text-align: center;">
      <div style="font-size: 40px; margin-bottom: 16px;">🔥</div>
      <p style="color: var(--mid);">${message}</p>
    </div>
  `;
}

// ─── BOOTSTRAP ────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  // Tab switching
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Modal close on overlay click
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) overlay.classList.remove('open');
    });
  });

  init();
});
