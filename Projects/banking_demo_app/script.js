// ============================================================
// DemoBank — script.js
// A dummy banking app made for learning JavaScript.
// All data is saved in the browser's localStorage (key: "demoBank_user").
// There is no server, no database and no real money.
// ============================================================


// ---------- 1. CONSTANTS (values that never change, so we use const) ----------
const STORAGE_KEY = 'demoBank_user';    // where the account is saved
const THEME_KEY = 'demoBank_theme';     // where the light/dark choice is saved
const MAX_AMOUNT = 1000000;             // biggest amount allowed in one action

const CREDIT_MERCHANTS = ['Salary', 'Refund', 'Cash Deposit'];
const DEBIT_MERCHANTS = ['Coffee House', 'Grocery Mart', 'Electric Co.', 'Online Store', 'Gym Membership', 'Rent', 'Restaurant'];


// ---------- 2. SMALL HELPER FUNCTIONS ----------

// Random whole number between min and max (both included)
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Pick one random item from an array
function pickRandom(array) {
  return array[randInt(0, array.length - 1)];
}

// Fix tiny decimal errors, e.g. 0.1 + 0.2 = 0.30000000000000004 -> 0.3
function roundMoney(number) {
  return Math.round(number * 100) / 100;
}

// 1234.5 -> "$1,234.50"
function formatCurrency(value) {
  const number = Number(value) || 0;
  return '$' + number.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// "12345678" -> "****5678"
function maskAccount(number) {
  return '****' + String(number || '').slice(-4);
}

// Makes text safe before we put it inside HTML (stops people typing <b> or <script> tags)
function escapeHTML(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Put text inside the element with this id (if the element exists on this page)
function setText(id, text) {
  const element = document.getElementById(id);
  if (element) {
    element.textContent = text;
  }
}

// Check an amount typed by the user. Returns { ok: true, amount } or { ok: false, message }
function parseAmount(value) {
  const text = String(value).trim();

  if (text === '') {
    return { ok: false, message: 'Please enter an amount.' };
  }
  // digits, optionally followed by a dot and 1-2 digits (100 or 25.50)
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return { ok: false, message: 'Enter a valid amount with up to 2 decimals (for example 100 or 25.50).' };
  }

  const amount = Number(text);

  if (amount <= 0) {
    return { ok: false, message: 'Amount must be greater than 0.' };
  }
  if (amount > MAX_AMOUNT) {
    return { ok: false, message: 'Amount cannot be more than ' + formatCurrency(MAX_AMOUNT) + '.' };
  }
  return { ok: true, amount: amount };
}

// Show a message under a form. type is 'success' or 'error'
function showMessage(element, text, type) {
  if (!element) return;
  element.textContent = text;
  element.className = 'msg ' + (type || '');
}

// Show a small popup (toast) in the corner for 3.5 seconds
function showToast(text, type) {
  let container = document.getElementById('toastContainer');

  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = 'toast ' + (type || 'success');
  toast.textContent = text;
  container.appendChild(toast);

  setTimeout(function () {
    toast.remove();
  }, 3500);
}


// ---------- 3. SAVING AND LOADING DATA (localStorage) ----------

// Save the whole account object. Returns true if it worked.
function saveUserData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error('Could not save demo data:', error);
    return false;
  }
}

// Load the account object. Returns null if there is nothing (or it is broken).
function loadUserData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const data = JSON.parse(raw);
    const looksValid = data && data.account && typeof data.balance === 'number' && Array.isArray(data.transactions);
    return looksValid ? data : null;
  } catch (error) {
    console.error('Could not read demo data:', error);
    return null;
  }
}

// Get the account, or send the visitor to the login page if there is none
function requireData() {
  const data = loadUserData();
  if (!data) {
    window.location.href = 'login.html';
    return null;
  }
  return data;
}

// The name to show for this account
function getDisplayName(data) {
  if (data.profile && data.profile.name) return data.profile.name;
  if (data.account && data.account.name) return data.account.name;
  return data.username || 'Demo User';
}


// ---------- 4. CREATING FAKE DATA ----------

// Makes `count` fake transactions, oldest first, with a correct running balance.
// Returns { transactions, balance } where balance is the FINAL balance.
function makeSampleTransactions(count) {
  let balance = randInt(2000, 20000);   // opening balance
  const transactions = [];
  const step = Math.floor(55 / count);  // days between transactions

  for (let i = 0; i < count; i++) {
    let isCredit = Math.random() > 0.6;
    const amount = roundMoney(Math.random() * 900 + 10);

    // never let a debit take the balance below zero
    if (!isCredit && amount > balance) {
      isCredit = true;
    }

    balance = roundMoney(isCredit ? balance + amount : balance - amount);

    const daysAgo = 58 - i * step;
    const date = new Date(Date.now() - daysAgo * 24 * 3600 * 1000 - randInt(0, 43200) * 1000);

    transactions.push({
      id: 'tx_' + Math.random().toString(36).slice(2, 10),
      date: date.toISOString(),
      merchant: isCredit ? pickRandom(CREDIT_MERCHANTS) : pickRandom(DEBIT_MERCHANTS),
      amount: amount,
      type: isCredit ? 'credit' : 'debit',
      balance: balance,
      note: ''
    });
  }

  transactions.reverse();   // newest first
  return { transactions: transactions, balance: balance };
}

// Creates a brand new demo account and saves it
function generateDemoData(username) {
  const sample = makeSampleTransactions(10);

  const data = {
    username: String(username || 'DemoUser').slice(0, 32),
    account: {
      name: 'Alex Johnson',
      number: String(10000000 + randInt(0, 89999999)),
      type: 'Savings (Demo)'
    },
    balance: sample.balance,
    transactions: sample.transactions,
    profile: {
      name: 'Alex Johnson',
      phone: '(555) 555-5555',
      email: 'alex@example.com'
    },
    createdAt: new Date().toISOString()
  };

  saveUserData(data);
  return data;
}


// ---------- 5. MONEY ACTIONS (deposit, withdraw, transfer) ----------

// One shared function that changes the balance and records the transaction.
// type is 'credit' (money in) or 'debit' (money out).
function applyTransaction(data, merchant, amount, type, note) {
  const cleanNote = String(note || '').trim();

  if (cleanNote.length > 60) {
    return { success: false, message: 'Note must be 60 characters or less.' };
  }

  const newBalance = roundMoney(type === 'credit' ? data.balance + amount : data.balance - amount);
  data.balance = newBalance;

  const tx = {
    id: 'tx_' + Math.random().toString(36).slice(2, 10),
    date: new Date().toISOString(),
    merchant: merchant,
    amount: amount,
    type: type,
    balance: newBalance,
    note: cleanNote
  };

  data.transactions.unshift(tx);   // unshift = add to the START of the array (newest first)

  if (!saveUserData(data)) {
    return { success: false, message: 'Could not save. Your browser may be blocking localStorage.' };
  }
  return { success: true, newBalance: newBalance, tx: tx };
}

function doDeposit(amountText, note) {
  const data = loadUserData();
  if (!data) return { success: false, message: 'No demo account found. Please use Demo Login first.' };

  const check = parseAmount(amountText);
  if (!check.ok) return { success: false, message: check.message };

  const result = applyTransaction(data, 'Deposit', check.amount, 'credit', note);
  if (result.success) {
    result.message = 'Deposited ' + formatCurrency(check.amount) + '. New balance: ' + formatCurrency(result.newBalance);
  }
  return result;
}

function doWithdraw(amountText, note) {
  const data = loadUserData();
  if (!data) return { success: false, message: 'No demo account found. Please use Demo Login first.' };

  const check = parseAmount(amountText);
  if (!check.ok) return { success: false, message: check.message };

  if (check.amount > data.balance) {
    return { success: false, message: 'Insufficient balance. Available: ' + formatCurrency(data.balance) };
  }

  const result = applyTransaction(data, 'Withdrawal', check.amount, 'debit', note);
  if (result.success) {
    result.message = 'Withdrew ' + formatCurrency(check.amount) + '. New balance: ' + formatCurrency(result.newBalance);
  }
  return result;
}

function doTransfer(toText, amountText, note) {
  const data = loadUserData();
  if (!data) return { success: false, message: 'No demo account found. Please use Demo Login first.' };

  const to = String(toText).trim();
  if (to.length < 2 || to.length > 40) {
    return { success: false, message: 'Recipient name must be 2-40 characters.' };
  }

  const check = parseAmount(amountText);
  if (!check.ok) return { success: false, message: check.message };

  if (check.amount > data.balance) {
    return { success: false, message: 'Insufficient balance. Available: ' + formatCurrency(data.balance) };
  }

  const result = applyTransaction(data, 'Transfer to ' + to, check.amount, 'debit', note);
  if (result.success) {
    result.message = 'Sent ' + formatCurrency(check.amount) + ' to ' + to + '. New balance: ' + formatCurrency(result.newBalance);
  }
  return result;
}


// ---------- 6. PROFILE ----------

// Checks the profile values. Returns an error message, or '' if everything is fine.
function validateProfile(profile) {
  if (!/^[A-Za-z][A-Za-z .'-]{1,39}$/.test(profile.name)) {
    return 'Name must be 2-40 letters (spaces, dots and hyphens are allowed).';
  }
  if (profile.phone !== '' && !/^[0-9+()\- ]{7,20}$/.test(profile.phone)) {
    return 'Phone can only contain digits, spaces, + ( ) - and must be 7-20 characters.';
  }
  if (profile.email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
    return 'Please enter a valid email like name@example.com.';
  }
  return '';
}

function saveProfile(profile) {
  const data = loadUserData();
  if (!data) return { success: false, message: 'No demo account found. Please use Demo Login first.' };

  const error = validateProfile(profile);
  if (error) return { success: false, message: error };

  data.profile = { name: profile.name, phone: profile.phone, email: profile.email };

  if (!saveUserData(data)) {
    return { success: false, message: 'Could not save. Your browser may be blocking localStorage.' };
  }
  return { success: true, message: 'Profile saved (demo only).' };
}


// ---------- 7. DRAWING TRANSACTIONS ON THE PAGE ----------

// Builds one <li> for a transaction. withTime = show date AND time.
function buildTransactionItem(t, withTime) {
  const sign = t.type === 'credit' ? '+' : '-';
  const when = new Date(t.date);
  const dateText = withTime ? when.toLocaleString() : when.toLocaleDateString();
  const noteHTML = t.note ? `<div class="muted small-text">${escapeHTML(t.note)}</div>` : '';

  const li = document.createElement('li');
  li.innerHTML = `
    <div>
      <strong>${escapeHTML(t.merchant)}</strong>
      <div class="muted">${dateText}</div>
      ${noteHTML}
    </div>
    <div class="tx-right">
      <div class="${t.type === 'credit' ? 'accent' : 'debit'}">${sign}${formatCurrency(t.amount)}</div>
      <div class="muted">Balance ${formatCurrency(t.balance)}</div>
    </div>`;
  return li;
}

// Shows the current balance in the element with id="currentBalance" (money and transfer pages)
function updateBalanceLabel() {
  const data = loadUserData();
  if (data) {
    setText('currentBalance', formatCurrency(data.balance));
  }
}

// After a deposit/withdraw/transfer: show the message, clear the form, refresh the balance
function handleResult(result, form, messageElement) {
  showMessage(messageElement, result.message, result.success ? 'success' : 'error');

  if (result.success) {
    form.reset();
    updateBalanceLabel();
    showToast(result.message, 'success');
  }
}


// ---------- 8. PAGE SETUP FUNCTIONS (one per page) ----------

function initHomePage() {
  const button = document.getElementById('use-demo');
  if (!button) return;

  button.addEventListener('click', function (event) {
    event.preventDefault();
    // only create a new account if there is none yet (so we don't erase your data)
    if (!loadUserData()) {
      generateDemoData('DemoUser');
    }
    window.location.href = 'dashboard.html';
  });
}

function initLoginPage() {
  const form = document.getElementById('loginForm');
  const input = document.getElementById('username');
  const message = document.getElementById('loginMsg');
  if (!form) return;

  form.addEventListener('submit', function (event) {
    event.preventDefault();   // stop the page from reloading
    const username = input.value.trim();

    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
      showMessage(message, 'Username must be 3-20 characters: letters, numbers or underscore only.', 'error');
      return;
    }

    generateDemoData(username);

    if (!loadUserData()) {
      showMessage(message, 'Could not save the demo account. Your browser may be blocking localStorage.', 'error');
      return;
    }

    showMessage(message, 'Demo account created! Opening your dashboard...', 'success');
    setTimeout(function () {
      window.location.href = 'dashboard.html';
    }, 600);
  });
}

function initDashboard() {
  const data = requireData();
  if (!data) return;

  setText('welcomeText', 'Welcome back, ' + data.username + '!');
  setText('acctName', getDisplayName(data));
  setText('acctNumber', 'Account ' + maskAccount(data.account.number));
  setText('balance', formatCurrency(data.balance));

  // Account details card
  setText('detailUsername', data.username);
  setText('detailNumber', maskAccount(data.account.number));
  setText('detailType', data.account.type || 'Savings (Demo)');
  setText('detailCreated', new Date(data.createdAt).toLocaleDateString());
  setText('detailCount', String(data.transactions.length));

  // Recent transactions (first 5, because the newest are first)
  const list = document.getElementById('recentList');
  if (list) {
    list.innerHTML = '';
    const recent = data.transactions.slice(0, 5);

    recent.forEach(function (t) {
      list.appendChild(buildTransactionItem(t, false));
    });

    if (recent.length === 0) {
      list.innerHTML = '<li class="muted">No transactions yet.</li>';
    }
  }

  // Reset button: erases the demo account
  const resetButton = document.getElementById('resetBtn');
  if (resetButton) {
    resetButton.addEventListener('click', function () {
      if (confirm('Delete this demo account and start again?')) {
        localStorage.removeItem(STORAGE_KEY);
        window.location.href = 'login.html';
      }
    });
  }
}

function renderTransactionsPage() {
  const data = loadUserData();
  const root = document.getElementById('transactionsList');
  if (!data || !root) return;

  const filter = document.getElementById('filterType').value;
  const search = document.getElementById('searchBox').value.trim().toLowerCase();

  // keep only the transactions that match BOTH the type filter and the search text
  const results = data.transactions.filter(function (t) {
    const matchesType = filter === 'all' || t.type === filter;
    const text = (t.merchant + ' ' + (t.note || '')).toLowerCase();
    return matchesType && text.includes(search);
  });

  root.innerHTML = '';
  results.forEach(function (t) {
    root.appendChild(buildTransactionItem(t, true));
  });

  if (results.length === 0) {
    root.innerHTML = '<li class="muted">No transactions match your search.</li>';
  }

  setText('resultCount', `Showing ${results.length} of ${data.transactions.length} transactions`);
}

function initTransactionsPage() {
  if (!requireData()) return;

  renderTransactionsPage();
  document.getElementById('filterType').addEventListener('change', renderTransactionsPage);
  document.getElementById('searchBox').addEventListener('input', renderTransactionsPage);
}

function initMoneyPage() {
  if (!requireData()) return;
  updateBalanceLabel();

  const depositForm = document.getElementById('depositForm');
  const withdrawForm = document.getElementById('withdrawForm');

  depositForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const result = doDeposit(document.getElementById('depositAmount').value, document.getElementById('depositNote').value);
    handleResult(result, depositForm, document.getElementById('depositMsg'));
  });

  withdrawForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const result = doWithdraw(document.getElementById('withdrawAmount').value, document.getElementById('withdrawNote').value);
    handleResult(result, withdrawForm, document.getElementById('withdrawMsg'));
  });
}

function initTransferPage() {
  if (!requireData()) return;
  updateBalanceLabel();

  const form = document.getElementById('transferForm');

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    const result = doTransfer(
      document.getElementById('to').value,
      document.getElementById('amount').value,
      document.getElementById('note').value
    );
    handleResult(result, form, document.getElementById('transferResult'));
  });
}

function initProfilePage() {
  const data = requireData();
  if (!data) return;

  // fill the form with saved values
  const profile = data.profile || {};
  document.getElementById('fullname').value = profile.name || data.account.name || '';
  document.getElementById('phone').value = profile.phone || '';
  document.getElementById('email').value = profile.email || '';

  const form = document.getElementById('profileForm');
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    const result = saveProfile({
      name: document.getElementById('fullname').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      email: document.getElementById('email').value.trim()
    });
    showMessage(document.getElementById('profileMsg'), result.message, result.success ? 'success' : 'error');
    if (result.success) {
      showToast(result.message, 'success');
    }
  });
}

function initCardsPage() {
  const data = loadUserData();
  const name = data ? getDisplayName(data) : 'Alex Johnson';

  document.querySelectorAll('.card-name').forEach(function (element) {
    element.textContent = name;
  });
}


// ---------- 9. THEME, MENU AND NAVIGATION (used on every page) ----------

function getSavedTheme() {
  try {
    return localStorage.getItem(THEME_KEY) || 'dark';
  } catch (error) {
    return 'dark';
  }
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const button = document.getElementById('themeBtn');
  if (button) {
    button.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
  }
}

function initTheme() {
  applyTheme(getSavedTheme());

  const button = document.getElementById('themeBtn');
  if (!button) return;

  button.addEventListener('click', function () {
    const newTheme = getSavedTheme() === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_KEY, newTheme);
    } catch (error) {
      console.error('Could not save theme:', error);
    }
    applyTheme(newTheme);
  });
}

// The ☰ button that opens and closes the menu on small screens
function initMenu() {
  const button = document.getElementById('menuBtn');
  const nav = document.getElementById('mainNav');
  if (!button || !nav) return;

  button.addEventListener('click', function () {
    const isOpen = nav.classList.toggle('open');
    button.setAttribute('aria-expanded', String(isOpen));
  });
}

// Makes the link of the current page look highlighted
function highlightActiveLink() {
  const currentFile = window.location.pathname.split('/').pop() || 'index.html';

  document.querySelectorAll('#mainNav a').forEach(function (link) {
    if (link.getAttribute('href') === currentFile) {
      link.classList.add('active');
    }
  });
}


// ---------- 10. START EVERYTHING ----------
// Each page has <body data-page="..."> so we know which setup function to run.
document.addEventListener('DOMContentLoaded', function () {
  initTheme();
  initMenu();
  highlightActiveLink();

  const page = document.body.dataset.page;

  if (page === 'home') initHomePage();
  if (page === 'login') initLoginPage();
  if (page === 'dashboard') initDashboard();
  if (page === 'transactions') initTransactionsPage();
  if (page === 'money') initMoneyPage();
  if (page === 'transfer') initTransferPage();
  if (page === 'profile') initProfilePage();
  if (page === 'cards') initCardsPage();
});
