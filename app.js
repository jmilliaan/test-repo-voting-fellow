import { db } from './firebase-config.js';
import { ref, push, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const ROLE_LABEL = { leader: 'Leader', deputy: 'Deputy', auditor: 'Auditor' };
const appEl = document.getElementById('app');

const params = new URLSearchParams(location.search);
const sessionCode = params.get('s');

if (!sessionCode) {
  renderCodeEntry();
} else {
  onValue(ref(db, 'sessions/' + sessionCode), (snap) => {
    const data = snap.val();
    if (!data) {
      appEl.innerHTML = '<div class="card">Session "' + escapeHtml(sessionCode) + '" not found. Check the link with your organizer.</div>';
      return;
    }
    render(data);
  });
}

function renderCodeEntry() {
  appEl.innerHTML =
    '<div class="card"><p class="muted">Enter the session code your organizer shared.</p>' +
    '<input type="text" id="code-input" placeholder="Session code" />' +
    '<button id="btn-go">Continue</button></div>';
  document.getElementById('btn-go').addEventListener('click', () => {
    const code = document.getElementById('code-input').value.trim().toUpperCase();
    if (code) location.search = '?s=' + code;
  });
}

function render(data) {
  const state = data.config.state;

  if (state === 'setup') {
    appEl.innerHTML = '<div class="card"><p class="muted">Waiting for the organizer to set up the candidate list...</p></div>';
    return;
  }
  if (state === 'done') {
    renderDone(data);
    return;
  }
  renderRound(state, data);
}

function renderRound(role, data) {
  const names = data.config.names;
  const round = data.rounds[role];
  const pool = round.pool || {};

  let html = '<div class="card"><h2>' + ROLE_LABEL[role] + '</h2>';

  if (round.status === 'pending') {
    html += '<p class="muted">Waiting for the organizer to open ' + ROLE_LABEL[role] + ' voting...</p>';
    html += '</div>';
    appEl.innerHTML = html;
    return;
  }

  if (round.status === 'open') {
    const votedKey = 'voted_' + sessionCode + '_' + role;
    const alreadyVoted = localStorage.getItem(votedKey);
    if (alreadyVoted) {
      html += '<p class="muted">Your vote is recorded. Waiting for results...</p></div>';
      appEl.innerHTML = html;
      return;
    }
    html += '<p class="muted">Tap a name to cast your vote.</p>';
    Object.keys(pool).forEach((id) => {
      if (!pool[id]) return;
      html += '<button class="candidate-btn" data-id="' + id + '">' + escapeHtml(names[id]) + '</button>';
    });
    html += '</div>';
    appEl.innerHTML = html;

    document.querySelectorAll('.candidate-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        if (!confirm('Vote for ' + names[id] + ' as ' + ROLE_LABEL[role] + '?')) return;
        await push(ref(db, 'sessions/' + sessionCode + '/votes/' + role), id);
        localStorage.setItem(votedKey, '1');
        render(data);
      });
    });
    return;
  }

  if (round.status === 'revealed') {
    const results = round.results || {};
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
    if (!round.winner) {
      html += '<p class="muted">Tied — waiting for the organizer to resolve.</p>';
    }
    html += '</div>';
    appEl.innerHTML = html;
  }
}

function renderDone(data) {
  const names = data.config.names;
  let html = '<div class="card"><h2>Final Results</h2>';
  ['leader', 'deputy', 'auditor'].forEach((role) => {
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
