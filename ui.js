/* Bombs & Points — UI / game flow */
(function () {
  'use strict';

  const L = window.BombsLogic;
  const N = L.SIZE;
  const STORAGE_KEY = 'bombs-and-points:v1';
  const MARKS = ['B', '1', '2', '3'];

  const BOMB_SVG =
    '<svg viewBox="0 0 32 32" aria-hidden="true">' +
    '<circle cx="14" cy="19" r="10" fill="currentColor"/>' +
    '<rect x="17.5" y="6.5" width="6" height="6" rx="1" transform="rotate(45 20.5 9.5)" fill="currentColor"/>' +
    '<path d="M22 7 q3 -5 7 -3" stroke="#f5a623" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '<circle cx="29" cy="4" r="2.2" fill="#ffd84d"/>' +
    '<circle cx="10" cy="15" r="2.6" fill="#fff" opacity=".35"/>' +
    '</svg>';

  const $ = (id) => document.getElementById(id);
  const els = {
    board: $('board'),
    level: $('level'),
    round: $('round-score'),
    total: $('total'),
    message: $('message'),
    markToggle: $('mark-toggle'),
    markPicker: $('mark-picker'),
    cashOut: $('cash-out'),
    next: $('next'),
    best: $('best'),
    wins: $('wins'),
    losses: $('losses'),
    reset: $('reset'),
  };

  // ---------- persistence ----------
  const DEFAULT_SAVE = { level: 1, total: 0, best: 0, wins: 0, losses: 0 };
  function loadSave() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (raw && typeof raw === 'object') return { ...DEFAULT_SAVE, ...raw };
    } catch (_) { /* ignore corrupt save */ }
    return { ...DEFAULT_SAVE };
  }
  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch (_) { /* private mode etc. */ }
  }

  let save = loadSave();
  let state = null;
  let markMode = false;
  let selectedMark = 'B';
  const tileEls = [];

  // ---------- round lifecycle ----------
  function newRound() {
    const grid = L.generateBoard(save.level);
    state = {
      grid,
      clues: L.computeClues(grid),
      revealed: L.emptyGrid(false),
      marks: grid.map((row) => row.map(() => new Set())),
      score: 0,
      flips: 0,
      status: 'playing',
      boom: null,
    };
    buildBoard();
    setMessage(`Level ${save.level}: find every 2 and 3. Best possible this round: ${L.maxScore(grid)}.`);
    els.next.hidden = true;
    updateHud();
  }

  function flip(r, c) {
    if (!state || state.status !== 'playing' || state.revealed[r][c]) return;
    if (markMode) { toggleMark(r, c, selectedMark); return; }

    state.revealed[r][c] = true;
    const v = state.grid[r][c];

    if (v === 0) {
      state.boom = [r, c];
      endRound('lost');
      return;
    }

    state.score = L.applyFlip(state.score, v);
    state.flips++;
    renderTile(r, c);
    bump();

    if (L.isCleared(state.grid, state.revealed)) endRound('won');
    else updateHud();
  }

  function endRound(result) {
    state.status = result;
    const prevLevel = save.level;

    if (result === 'won') {
      save.total += state.score;
      save.best = Math.max(save.best, state.score);
      save.wins++;
      save.level = Math.min(L.MAX_LEVEL, save.level + 1);
      setMessage(
        `Board cleared! +${state.score} points.` +
          (save.level > prevLevel ? ` Up to level ${save.level}.` : ' Max level, nice.'),
        'win'
      );
    } else if (result === 'lost') {
      save.losses++;
      save.level = Math.max(1, save.level - 1);
      setMessage(
        `Boom! You lost ${state.score} points.` +
          (save.level < prevLevel ? ` Down to level ${save.level}.` : ''),
        'lose'
      );
      state.score = 0;
    } else if (result === 'cashed') {
      save.total += state.score;
      save.best = Math.max(save.best, state.score);
      setMessage(`Cashed out with ${state.score} points. You stay on level ${save.level}.`, 'cash');
    }

    persist();
    revealAll();
    updateHud();
    els.next.hidden = false;
    els.next.focus();
  }

  function cashOut() {
    if (!state || state.status !== 'playing' || state.flips === 0) return;
    endRound('cashed');
  }

  function toggleMark(r, c, m) {
    if (state.revealed[r][c] || state.status !== 'playing') return;
    const set = state.marks[r][c];
    if (set.has(m)) set.delete(m); else set.add(m);
    renderTile(r, c);
  }

  // ---------- rendering ----------
  function buildBoard() {
    els.board.innerHTML = '';
    tileEls.length = 0;
    const frag = document.createDocumentFragment();

    for (let r = 0; r <= N; r++) {
      for (let c = 0; c <= N; c++) {
        if (r < N && c < N) {
          const btn = document.createElement('button');
          btn.className = 'tile';
          btn.dataset.r = r;
          btn.dataset.c = c;
          btn.setAttribute('aria-label', `Row ${r + 1}, column ${c + 1}`);
          btn.innerHTML =
            '<div class="tile-inner">' +
            '<div class="face front"><div class="marks">' +
            MARKS.map((m) => `<span class="mark" data-m="${m}">${m === 'B' ? BOMB_SVG : m}</span>`).join('') +
            '</div></div>' +
            '<div class="face back"></div>' +
            '</div>';
          (tileEls[r] = tileEls[r] || [])[c] = btn;
          frag.appendChild(btn);
        } else if (r < N && c === N) {
          frag.appendChild(clueEl(state.clues.rows[r], r));
        } else if (r === N && c < N) {
          frag.appendChild(clueEl(state.clues.cols[c], c));
        } else {
          const corner = document.createElement('div');
          corner.className = 'corner';
          corner.innerHTML = `LV<br><b style="font-size:1.6em;color:var(--ink)">${save.level}</b>`;
          frag.appendChild(corner);
        }
      }
    }
    els.board.appendChild(frag);
  }

  function clueEl(clue, idx) {
    const d = document.createElement('div');
    d.className = `clue l${idx}`;
    d.innerHTML =
      `<span class="sum">${String(clue.sum).padStart(2, '0')}</span>` +
      `<span class="bombs">${BOMB_SVG}${clue.bombs}</span>`;
    d.setAttribute('aria-label', `Sum ${clue.sum}, ${clue.bombs} bombs`);
    return d;
  }

  function renderTile(r, c, late = false) {
    const el = tileEls[r][c];
    const v = state.grid[r][c];
    const back = el.querySelector('.back');

    el.querySelectorAll('.mark').forEach((m) => {
      m.classList.toggle('on', state.marks[r][c].has(m.dataset.m));
    });

    if (state.revealed[r][c] || late) {
      back.className = `face back v${v}`;
      back.innerHTML = v === 0 ? BOMB_SVG : String(v);
      el.classList.add('revealed');
      el.classList.toggle('late', late && !state.revealed[r][c]);
      el.setAttribute('aria-label', `Row ${r + 1}, column ${c + 1}: ${v === 0 ? 'bomb' : v}`);
      el.tabIndex = -1;
    }
    if (state.boom && state.boom[0] === r && state.boom[1] === c) el.classList.add('boom');
  }

  function revealAll() {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) renderTile(r, c, true);
  }

  function updateHud() {
    els.level.textContent = save.level;
    els.round.textContent = state ? state.score : 0;
    els.total.textContent = save.total;
    els.best.textContent = save.best;
    els.wins.textContent = save.wins;
    els.losses.textContent = save.losses;
    els.cashOut.disabled = !state || state.status !== 'playing' || state.flips === 0;
    els.markToggle.disabled = !state || state.status !== 'playing';
  }

  function bump() {
    els.round.classList.remove('bump');
    void els.round.offsetWidth; // restart animation
    els.round.classList.add('bump');
  }

  function setMessage(text, kind = '') {
    els.message.textContent = text;
    els.message.className = `message ${kind}`;
  }

  function setMarkMode(on) {
    markMode = on;
    els.markToggle.setAttribute('aria-pressed', String(on));
    els.markPicker.hidden = !on;
    els.board.classList.toggle('marking', on);
  }

  // ---------- events ----------
  els.board.addEventListener('click', (e) => {
    const t = e.target.closest('.tile');
    if (t) flip(+t.dataset.r, +t.dataset.c);
  });

  els.board.addEventListener('contextmenu', (e) => {
    const t = e.target.closest('.tile');
    if (!t) return;
    e.preventDefault();
    toggleMark(+t.dataset.r, +t.dataset.c, 'B');
  });

  els.markToggle.addEventListener('click', () => setMarkMode(!markMode));

  els.markPicker.addEventListener('click', (e) => {
    const b = e.target.closest('.mark-btn');
    if (!b) return;
    selectedMark = b.dataset.mark;
    els.markPicker.querySelectorAll('.mark-btn').forEach((x) => x.classList.toggle('selected', x === b));
  });

  els.cashOut.addEventListener('click', cashOut);
  els.next.addEventListener('click', () => { setMarkMode(false); newRound(); });

  els.reset.addEventListener('click', () => {
    if (!confirm('Reset level, banked points and stats?')) return;
    save = { ...DEFAULT_SAVE };
    persist();
    setMarkMode(false);
    newRound();
  });

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'm' && state && state.status === 'playing') setMarkMode(!markMode);
    else if (markMode && ['1', '2', '3', 'b'].includes(k)) {
      const btn = els.markPicker.querySelector(`[data-mark="${k === 'b' ? 'B' : k}"]`);
      btn && btn.click();
    } else if (k === 'n' && state && state.status !== 'playing') els.next.click();
  });

  newRound();
})();
