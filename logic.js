/*
 * Bombs & Points — pure game logic (no DOM).
 * Works in the browser (window.BombsLogic) and in Node (module.exports) for testing.
 *
 * Tile values: 0 = bomb, 1 = plain, 2 = x2, 3 = x3.
 */
(function (root) {
  'use strict';

  const SIZE = 5;
  const MAX_LEVEL = 8;

  /** Difficulty curve: more bombs and more multipliers as the level rises. */
  function levelConfig(level) {
    const lv = Math.min(Math.max(1, level | 0), MAX_LEVEL);
    return {
      level: lv,
      bombs: 5 + lv,                        // 6 .. 13
      multipliers: 3 + Math.ceil(lv / 2),   // 4 .. 7
      threeChance: 0.3 + lv * 0.04,         // share of multipliers that are x3
    };
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function emptyGrid(fill) {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(fill));
  }

  function generateBoard(level, rng = Math.random) {
    const cfg = levelConfig(level);
    let threes = 0;
    for (let i = 0; i < cfg.multipliers; i++) if (rng() < cfg.threeChance) threes++;
    const twos = cfg.multipliers - threes;

    const values = [];
    for (let i = 0; i < cfg.bombs; i++) values.push(0);
    for (let i = 0; i < twos; i++) values.push(2);
    for (let i = 0; i < threes; i++) values.push(3);
    while (values.length < SIZE * SIZE) values.push(1);
    shuffle(values, rng);

    const grid = [];
    for (let r = 0; r < SIZE; r++) grid.push(values.slice(r * SIZE, r * SIZE + SIZE));
    return grid;
  }

  /** Row/column clues: total points and bomb count for each line. */
  function computeClues(grid) {
    const rows = [];
    const cols = [];
    for (let i = 0; i < SIZE; i++) {
      rows.push({ sum: 0, bombs: 0 });
      cols.push({ sum: 0, bombs: 0 });
    }
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = grid[r][c];
        rows[r].sum += v;
        cols[c].sum += v;
        if (v === 0) {
          rows[r].bombs++;
          cols[c].bombs++;
        }
      }
    }
    return { rows, cols };
  }

  /** Best possible round score for this board. */
  function maxScore(grid) {
    let s = 1;
    for (const row of grid) for (const v of row) if (v > 1) s *= v;
    return s;
  }

  /** Round is won once every x2 and x3 tile is face up. */
  function isCleared(grid, revealed) {
    for (let r = 0; r < SIZE; r++)
      for (let c = 0; c < SIZE; c++)
        if (grid[r][c] > 1 && !revealed[r][c]) return false;
    return true;
  }

  /** Score after flipping a safe tile of value v. */
  function applyFlip(score, v) {
    return score === 0 ? v : score * v;
  }

  const api = { SIZE, MAX_LEVEL, levelConfig, generateBoard, computeClues, maxScore, isCleared, applyFlip, emptyGrid };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BombsLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
