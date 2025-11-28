// app-lite.js — UI-only helpers + settings persistence (localStorage + optional backend)

function openLoginModal(){ const m=document.getElementById('login-modal'); if(m) m.style.display='flex'; }
function closeLoginModal(){ const m=document.getElementById('login-modal'); if(m) m.style.display='none'; }
function openSignupModal(){ const m=document.getElementById('signup-modal'); if(m) m.style.display='flex'; }
function closeSignupModal(){ const m=document.getElementById('signup-modal'); if(m) m.style.display='none'; }

document.addEventListener('click', function(e){
  const lm = document.getElementById('login-modal');
  const sm = document.getElementById('signup-modal');
  if (lm && e.target === lm) closeLoginModal();
  if (sm && e.target === sm) closeSignupModal();
});

// simple helper for logout confirmation
function confirmLogout(){
  if(confirm('Are you sure you want to logout?')) {
    alert('Logged out (static demo)');
    const up = document.getElementById('user-profile');
    if (up) up.style.display = 'none';
  }
}

// active menu highlight (works when pages load)
document.addEventListener('DOMContentLoaded', () => {
  const path = location.pathname.split('/').pop();
  const mapping = {
    'dashboard.html':'📊 Dashboard',
    'expenses.html':'💸 Expenses',
    'budget.html':'📁 Budget',
    'investments.html':'📈 Investments',
    'coach.html':'🤖 AI Coach',
    'achievements.html':'🏆 Achievements',
    'learning.html':'📚 Financial Learning',
    'settings.html':'⚙ Settings'
  };
  const desired = mapping[path] || '📊 Dashboard';
  document.querySelectorAll('.sidebar .menu li').forEach(li => {
    if((li.textContent||'').trim() === desired) li.classList.add('active');
    else li.classList.remove('active');
  });

  // auto-load settings if on settings page
  if(path === 'settings.html') {
    loadSettings();
  }
});


// ---- Settings persistence --------------------------------------------------
// Strategy:
// - Try fetching/saving via backend endpoints: GET /api/settings, POST /api/settings
// - If backend not available (404/err), fall back to localStorage
// - Key used: 'financeai_settings_v1'

const SETTINGS_KEY = 'financeai_settings_v1';

async function loadSettings() {
  const path = location.pathname.split('/').pop();
  if (path !== 'settings.html') return;

  // default values
  const defaults = {
    fullName: '',
    email: '',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    twoFA: false,
    aiShare: true,
    reminders: true,
    weeklySummary: true
  };

  // try backend first
  try {
    const res = await fetch('/api/settings', { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      fillSettings(Object.assign({}, defaults, data));
      updatePrefsSnapshot();
      return;
    }
  } catch (e) {
    // ignore and fallback
  }

  // fallback: localStorage
  const raw = localStorage.getItem(SETTINGS_KEY);
  const stored = raw ? JSON.parse(raw) : {};
  fillSettings(Object.assign({}, defaults, stored));
  updatePrefsSnapshot();
}

function fillSettings(obj) {
  document.getElementById('fullName').value = obj.fullName || '';
  document.getElementById('email').value = obj.email || '';
  document.getElementById('currency').value = obj.currency || 'INR';
  document.getElementById('timezone').value = obj.timezone || 'Asia/Kolkata';
  setToggle('toggle-2fa', !!obj.twoFA);
  setToggle('toggle-ai', !!obj.aiShare);
  setToggle('toggle-reminders', !!obj.reminders);
  setToggle('toggle-weekly', !!obj.weeklySummary);
}

function readForm() {
  return {
    fullName: document.getElementById('fullName').value || '',
    email: document.getElementById('email').value || '',
    currency: document.getElementById('currency').value,
    timezone: document.getElementById('timezone').value,
    twoFA: getToggle('toggle-2fa'),
    aiShare: getToggle('toggle-ai'),
    reminders: getToggle('toggle-reminders'),
    weeklySummary: getToggle('toggle-weekly')
  };
}

function setToggle(id, on) {
  const el = document.getElementById(id);
  if (!el) return;
  if (on) el.classList.add('on'); else el.classList.remove('on');
}
function getToggle(id) {
  const el = document.getElementById(id);
  if (!el) return false;
  return el.classList.contains('on');
}
function toggleOption(key) {
  const map = {
    twoFA: 'toggle-2fa',
    aiShare: 'toggle-ai',
    reminders: 'toggle-reminders',
    weeklySummary: 'toggle-weekly'
  };
  const id = map[key];
  if (!id) return;
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle('on');
  updatePrefsSnapshot();
}

function updatePrefsSnapshot() {
  const snap = readForm();
  const el = document.getElementById('prefs-snapshot');
  if (!el) return;
  el.innerHTML = `
    <div><strong>Name:</strong> ${escapeHtml(snap.fullName || '—')}</div>
    <div><strong>Email:</strong> ${escapeHtml(snap.email || '—')}</div>
    <div><strong>Currency:</strong> ${escapeHtml(snap.currency)}</div>
    <div style="margin-top:8px;"><strong>AI data sharing:</strong> ${snap.aiShare ? 'Enabled' : 'Disabled'}</div>
  `;
}

function escapeHtml(s) {
  return (s+'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

async function saveSettings() {
  const payload = readForm();

  // try backend save
  try {
    const res = await fetch('/api/settings', {
      method: 'POST',
      credentials: 'include',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload)); // mirror locally
      alert('Settings saved to server.');
      updatePrefsSnapshot();
      return;
    }
  } catch (e) {
    // ignore — fallback to local
  }

  // fallback: localStorage
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
  alert('Settings saved locally (no server detected).');
  updatePrefsSnapshot();
}

// exports for buttons used in HTML
window.loadSettings = loadSettings;
window.saveSettings = saveSettings;
window.toggleOption = toggleOption;

// ---- export / delete helpers -----------------------------------------------

async function exportData() {
  // If backend supports export endpoint, call it; else return localStorage/json snapshot
  try {
    const res = await fetch('/api/export', { credentials: 'include' });
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'financeai_export.zip'; document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      return;
    }
  } catch (e) {}
  // fallback: collect local data (best-effort)
  const settings = localStorage.getItem(SETTINGS_KEY) || '{}';
  const data = {
    settings: JSON.parse(settings),
    // you could add transactions etc. if stored in localStorage
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'financeai_data.json'; document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

async function downloadCSV() {
  try {
    const res = await fetch('/api/export/csv', { credentials: 'include' });
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'financeai_data.csv'; document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      return;
    }
  } catch (e) {}
  alert('CSV export not available on server. Use JSON export instead.');
}

async function deleteAccount() {
  const ok = confirm('This will permanently delete your account and local data. Continue?');
  if (!ok) return;
  try {
    const res = await fetch('/api/account', { method: 'DELETE', credentials: 'include' });
    if (res.ok) {
      localStorage.removeItem(SETTINGS_KEY);
      alert('Account deleted on server. Local data cleared.');
      location.href = 'dashboard.html';
      return;
    }
  } catch (e) {}
  // fallback: clear local only
  localStorage.removeItem(SETTINGS_KEY);
  alert('No server detected — local settings cleared.');
  location.href = 'dashboard.html';
}

// optional: quick enable 2FA mock
function enable2FA() {
  alert('2FA mock enabled — implement real 2FA flow in backend (OTP / authenticator).');
  setToggle('toggle-2fa', true);
  updatePrefsSnapshot();
}

// small helper to attempt reachability of backend
async function serverAvailable() {
  try {
    const res = await fetch('/api/ping', { method: 'GET', credentials: 'include' });
    return res.ok;
  } catch (e) { return false; }
}

// expose export / delete to global
window.exportData = exportData;
window.downloadCSV = downloadCSV;
window.deleteAccount = deleteAccount;
window.enable2FA = enable2FA;