import { db } from './firebase-config.js';
import { ref, set, update, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const ROLES = ['leader', 'deputy', 'auditor'];
const ROLE_LABEL = { leader: 'Leader', deputy: 'Deputy', auditor: 'Auditor' };

let sessionCode = null;
let unsubscribe = null;
let draftNames = [];

const sessionSetupEl = document.getElementById('session-setup');
const appEl = document.getElementById('app');

document.getElementById('btn-create').addEventListener('click', createSession);
document.getElementById('btn-join').addEventListener('click', () => {
  const code = document.getElementById('join-code').value.trim().toUpperCase();
  if (code) loadSession(code);
});

function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

async function createSession() {
  const code = genCode();
  const initial = {
    config: { names: {}, state: 'setup', currentRole: null },
    rounds: {
      leader: { status: 'pending', pool: {}, winner: null, tied: null, results: null },
      deputy: { status: 'pending', pool: {}, winner: null, tied: null, results: null },
      auditor: { status: 'pending', pool: {}, winner: null, tied: null, results: null },
    },
  };
  await set(ref(db, 'sessions/' + code), initial);
  loadSession(code);
}

function loadSession(code) {
  sessionCode = code;
  sessionSetupEl.style.display = 'none';
  appEl.style.display = 'block';
  if (unsubscribe) unsubscribe();
  unsubscribe = onValue(ref(db, 'sessions/' + code), (snap) => {
    const data = snap.val();
    if (!data) {
      appEl.innerHTML = '<div class="card">Session "' + code + '" not found.</div>';
      return;
    }
    render(data);
  });
}

function render(data) {
  const state = data.config.state;
  if (state === 'setup') {
    renderNameSetup(data);
    return;
  }
  if (state === 'done') {
    renderDone(data);
    return;
  }
  renderRound(state, data);
}

function renderNameSetup(data) {
  const existingNames = data.config.names || {};
  const existingIds = Object.keys(existingNames);
  if (draftNames.length === 0) {
    draftNames = existingIds.length ? existingIds.map((id) => existingNames[id]) : ['', '', ''];
  }

  appEl.innerHTML =
    '<div class="card"><h2>Voter Link</h2>' +
    '<span class="session-link" id="voter-link"></span>' +
    '<div class="muted">Share this link with all voters.</div></div>' +
    '<div class="card"><h2>Names (max 10)</h2>' +
    '<div id="name-rows"></div>' +
    '<button id="btn-add-name" class="secondary">+ Add Name</button>' +
    '<button id="btn-save-names">Save Names &amp; Continue</button></div>';

  document.getElementById('voter-link').textContent =
    location.origin + location.pathname.replace('admin.html', 'index.html') + '?s=' + sessionCode;

  const rowsEl = document.getElementById('name-rows');

  function renderRows() {
    rowsEl.innerHTML = '';
    draftNames.forEach((val, i) => {
      const row = document.createElement('div');
      row.className = 'name-row';
      row.innerHTML =
        '<input type="text" value="' + escapeHtml(val) + '" placeholder="Name ' + (i + 1) + '" />' +
        '<button>✕</button>';
      row.querySelector('input').addEventListener('input', (e) => {
        draftNames[i] = e.target.value;
      });
      row.querySelector('button').addEventListener('click', () => {
        draftNames.splice(i, 1);
        renderRows();
      });
      rowsEl.appendChild(row);
    });
  }
  renderRows();

  document.getElementById('btn-add-name').addEventListener('click', () => {
    if (draftNames.length >= 10) {
      alert('Maximum 10 people.');
      return;
    }
    draftNames.push('');
    renderRows();
  });

  document.getElementById('btn-save-names').addEventListener('click', async () => {
    const cleaned = draftNames.map((n) => n.trim()).filter(Boolean);
    if (cleaned.length < 2) {
      alert('Enter at least 2 names.');
      return;
    }
    if (cleaned.length > 10) {
      alert('Maximum 10 people.');
      return;
    }

    const namesObj = {};
    cleaned.forEach((n, i) => {
      namesObj['p' + i] = n;
    });
    const pool = {};
    Object.keys(namesObj).forEach((id) => {
      pool[id] = true;
    });

    await update(ref(db, 'sessions/' + sessionCode), {
      'config/names': namesObj,
      'config/state': 'leader',
      'config/currentRole': 'leader',
      'rounds/leader/pool': pool,
    });
    draftNames = [];
  });
}

function renderRound(role, data) {
  const names = data.config.names;
  const round = data.rounds[role];
  const pool = round.pool || {};
  const votes = (data.votes && data.votes[role]) || {};

  const counts = {};
  Object.values(votes).forEach((candidateId) => {
    counts[candidateId] = (counts[candidateId] || 0) + 1;
  });
  const totalVotes = Object.keys(votes).length;

  let html = '<div class="card"><h2>' + ROLE_LABEL[role] + ' Round</h2>';

  if (round.status === 'pending') {
    html += '<p class="muted">Review who\'s eligible, then open voting.</p>';
    html += '<div id="pool-editor">';
    Object.keys(names).forEach((id) => {
      const checked = pool[id] ? 'checked' : '';
      html +=
        '<div class="pool-item"><input type="checkbox" data-id="' + id + '" ' + checked + ' />' +
        '<span>' + escapeHtml(names[id]) + '</span></div>';
    });
    html += '</div>';
    html += '<button id="btn-open">Open ' + ROLE_LABEL[role] + ' Voting</button>';
  } else if (round.status === 'open') {
    html += '<p class="muted">Voting is open. ' + totalVotes + ' vote(s) received.</p>';
    Object.keys(pool).forEach((id) => {
      if (!pool[id]) return;
      html +=
        '<div class="result-row"><span>' + escapeHtml(names[id]) + '</span><span>' +
        (counts[id] || 0) + '</span></div>';
    });
    html += '<button id="btn-reveal">Reveal Results</button>';
  } else if (round.status === 'revealed') {
    const results = round.results || counts;
    html += '<p class="muted">Results:</p>';
    Object.keys(results)
      .sort((a, b) => results[b] - results[a])
      .forEach((id) => {
        const isWinner = round.winner === id;
        html +=
          '<div class="result-row ' + (isWinner ? 'winner' : '') + '">' +
          '<span>' + escapeHtml(names[id]) + (isWinner ? ' 🏆' : '') + '</span>' +
          '<span>' + results[id] + '</span></div>';
      });

    if (round.tied && round.tied.length && !round.winner) {
      html += '<div class="tie-banner"><strong>Tie!</strong> Pick the winner:';
      round.tied.forEach((id) => {
        html += '<button class="tie-pick" data-id="' + id + '" style="margin-top:8px">' + escapeHtml(names[id]) + '</button>';
      });
      html += '</div>';
    } else if (round.winner) {
      html += '<button id="btn-next">' + (role === 'auditor' ? 'Finish' : 'Next Role') + '</button>';
    }
  }

  html += '</div>';
  appEl.innerHTML = html;

  if (round.status === 'pending') {
    document.querySelectorAll('#pool-editor input[type=checkbox]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        set(ref(db, 'sessions/' + sessionCode + '/rounds/' + role + '/pool/' + e.target.dataset.id), e.target.checked);
      });
    });
    document.getElementById('btn-open').addEventListener('click', async () => {
      const activeIds = Object.entries(pool).filter(([, v]) => v).map(([id]) => id);
      if (activeIds.length < 2) {
        alert('At least 2 people must remain in the pool.');
        return;
      }
      await update(ref(db, 'sessions/' + sessionCode + '/rounds/' + role), { status: 'open' });
    });
  } else if (round.status === 'open') {
    document.getElementById('btn-reveal').addEventListener('click', async () => {
      await revealRound(role, pool, votes);
    });
  } else if (round.status === 'revealed') {
    document.querySelectorAll('.tie-pick').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await update(ref(db, 'sessions/' + sessionCode + '/rounds/' + role), {
          winner: btn.dataset.id,
          tied: null,
        });
      });
    });
    const nextBtn = document.getElementById('btn-next');
    if (nextBtn) nextBtn.addEventListener('click', () => advanceRole(role, data));
  }
}

async function revealRound(role, pool, votes) {
  const counts = {};
  Object.keys(pool).forEach((id) => {
    if (pool[id]) counts[id] = 0;
  });
  Object.values(votes).forEach((candidateId) => {
    if (candidateId in counts) counts[candidateId] += 1;
  });

  const max = Math.max(0, ...Object.values(counts));
  const topIds = Object.keys(counts).filter((id) => counts[id] === max && max > 0);

  const patch = {
    status: 'revealed',
    results: counts,
  };
  if (topIds.length === 1) {
    patch.winner = topIds[0];
    patch.tied = null;
  } else {
    patch.winner = null;
    patch.tied = topIds;
  }
  await update(ref(db, 'sessions/' + sessionCode + '/rounds/' + role), patch);
}

async function advanceRole(role, data) {
  const idx = ROLES.indexOf(role);

  if (role === 'auditor') {
    await update(ref(db, 'sessions/' + sessionCode + '/config'), {
      state: 'done',
      currentRole: null,
    });
    return;
  }

  const winnersSoFar = ROLES.slice(0, idx + 1)
    .map((r) => data.rounds[r].winner)
    .filter(Boolean);
  const nextRole = ROLES[idx + 1];
  const allIds = Object.keys(data.config.names);
  const nextPool = {};
  allIds.forEach((id) => {
    if (!winnersSoFar.includes(id)) nextPool[id] = true;
  });

  await update(ref(db, 'sessions/' + sessionCode), {
    ['rounds/' + nextRole + '/pool']: nextPool,
    ['rounds/' + nextRole + '/status']: 'pending',
    'config/state': nextRole,
    'config/currentRole': nextRole,
  });
}

function renderDone(data) {
  const names = data.config.names;
  let html = '<div class="card"><h2>Results</h2>';
  ROLES.forEach((role) => {
    const winner = data.rounds[role].winner;
    html +=
      '<div class="result-row winner"><span>' + ROLE_LABEL[role] + '</span><span>' +
      (winner ? escapeHtml(names[winner]) : '—') + '</span></div>';
  });
  html += '</div>';
  appEl.innerHTML = html;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
