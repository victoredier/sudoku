// Calibrated pure-JS Sudoku generator, uniqueness verifier, human-logic grader, and smart hint engine.

export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: 'Fácil',
    shortDesc: 'Relajado, con deducciones directas',
    clueRange: [36, 40],
    minBoxClues: 2,
    minLevel: 2,
    maxLevel: 2, // Naked & light Hidden Singles only
    minHiddenSingles: 4,
    scoreRange: [48, 62],
    maxAttempts: 28,
  },
  medium: {
    id: 'medium',
    label: 'Medio',
    shortDesc: 'Equilibrado, requiere observar patrones',
    clueRange: [31, 35],
    minBoxClues: 2,
    minLevel: 2,
    maxLevel: 4, // Hidden Singles, light Locked Candidates or Naked Pair
    minHiddenSingles: 10,
    scoreRange: [66, 94],
    maxAttempts: 40,
  },
  hard: {
    id: 'hard',
    label: 'Difícil',
    shortDesc: 'Pares, tríos y eliminaciones lógicas',
    clueRange: [27, 31],
    minBoxClues: 1,
    minLevel: 3, // Locked Candidates, Pairs, Triples, X-Wing (strictly solvable logically)
    maxLevel: 7,
    scoreRange: [95, 165],
    maxAttempts: 60,
  },
  expert: {
    id: 'expert',
    label: 'Experto',
    shortDesc: 'Máximo desafío lógico con solución única',
    clueRange: [23, 27],
    minBoxClues: 1,
    minLevel: 5, // Hidden Pair, Triples, X-Wing, or deep chains
    maxLevel: 8,
    scoreRange: [155, 999],
    maxAttempts: 60,
  },
};

export const DIFFICULTY_ORDER = ['easy', 'medium', 'hard', 'expert'];

const ALL_MASK = 0x1ff; // 9 bits: bits 0..8 represent digits 1..9

// Precompute unit indices (rows, cols, boxes) for fast logical solving
const ROW_UNITS = Array.from({ length: 9 }, (_, r) =>
  Array.from({ length: 9 }, (_, c) => r * 9 + c)
);
const COL_UNITS = Array.from({ length: 9 }, (_, c) =>
  Array.from({ length: 9 }, (_, r) => r * 9 + c)
);
const BOX_UNITS = Array.from({ length: 9 }, (_, b) => {
  const br = Math.floor(b / 3) * 3;
  const bc = (b % 3) * 3;
  const cells = [];
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      cells.push((br + dr) * 9 + (bc + dc));
    }
  }
  return cells;
});
const ALL_UNITS = [...ROW_UNITS, ...COL_UNITS, ...BOX_UNITS];

// Precompute bit count table for 0..511
const POPCOUNT = new Uint8Array(512);
for (let i = 1; i < 512; i++) {
  POPCOUNT[i] = POPCOUNT[i >> 1] + (i & 1);
}

// Precompute peers for each cell (0..80)
const PEERS = Array.from({ length: 81 }, (_, idx) => {
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
  const set = new Set([...ROW_UNITS[r], ...COL_UNITS[c], ...BOX_UNITS[b]]);
  set.delete(idx);
  return Array.from(set);
});

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function maskToDigits(mask) {
  const digits = [];
  for (let d = 0; d < 9; d++) {
    if (mask & (1 << d)) digits.push(d + 1);
  }
  return digits;
}

function firstDigitFromMask(mask) {
  for (let d = 0; d < 9; d++) {
    if (mask & (1 << d)) return d + 1;
  }
  return 0;
}

function toFlat(board) {
  const flat = new Uint8Array(81);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      flat[r * 9 + c] = board[r][c];
    }
  }
  return flat;
}

function toGrid(flat) {
  const grid = [];
  for (let r = 0; r < 9; r++) {
    const row = [];
    for (let c = 0; c < 9; c++) {
      row.push(flat[r * 9 + c]);
    }
    grid.push(row);
  }
  return grid;
}

/**
 * Generates a completely filled valid 9x9 Sudoku flat array using randomized backtracking.
 */
function generateFullFlat() {
  const grid = new Uint8Array(81);
  const rows = new Uint16Array(9);
  const cols = new Uint16Array(9);
  const boxes = new Uint16Array(9);

  function fill(idx) {
    if (idx === 81) return true;
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
    const used = rows[r] | cols[c] | boxes[b];
    const avail = (~used) & ALL_MASK;
    if (avail === 0) return false;

    const digits = shuffle(maskToDigits(avail));
    for (let i = 0; i < digits.length; i++) {
      const d = digits[i];
      const bit = 1 << (d - 1);
      grid[idx] = d;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      if (fill(idx + 1)) return true;
      grid[idx] = 0;
      rows[r] ^= bit;
      cols[c] ^= bit;
      boxes[b] ^= bit;
    }
    return false;
  }

  fill(0);
  return grid;
}

/**
 * Fast bitmask MRV solver that counts solutions up to `limit` (default 2).
 * Returns 0 (unsolvable), 1 (unique), or >=2 (ambiguous).
 */
export function countSolutionsFlat(flat, limit = 2) {
  const grid = new Uint8Array(flat);
  const rows = new Uint16Array(9);
  const cols = new Uint16Array(9);
  const boxes = new Uint16Array(9);

  for (let idx = 0; idx < 81; idx++) {
    const val = grid[idx];
    if (val !== 0) {
      const r = Math.floor(idx / 9);
      const c = idx % 9;
      const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      const bit = 1 << (val - 1);
      if ((rows[r] & bit) || (cols[c] & bit) || (boxes[b] & bit)) {
        return 0;
      }
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
    }
  }

  let solutions = 0;

  function search() {
    if (solutions >= limit) return;

    // Pick empty cell with Minimum Remaining Values (MRV)
    let bestIdx = -1;
    let bestMask = 0;
    let bestCount = 10;

    for (let idx = 0; idx < 81; idx++) {
      if (grid[idx] === 0) {
        const r = Math.floor(idx / 9);
        const c = idx % 9;
        const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
        const mask = (~(rows[r] | cols[c] | boxes[b])) & ALL_MASK;
        const count = POPCOUNT[mask];
        if (count === 0) return; // Dead end
        if (count < bestCount) {
          bestCount = count;
          bestIdx = idx;
          bestMask = mask;
          if (count === 1) break;
        }
      }
    }

    if (bestIdx === -1) {
      solutions++;
      return;
    }

    const r = Math.floor(bestIdx / 9);
    const c = bestIdx % 9;
    const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);

    let m = bestMask;
    while (m) {
      const bit = m & -m;
      m ^= bit;
      const digit = 31 - Math.clz32(bit) + 1;
      grid[bestIdx] = digit;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;

      search();

      grid[bestIdx] = 0;
      rows[r] ^= bit;
      cols[c] ^= bit;
      boxes[b] ^= bit;

      if (solutions >= limit) return;
    }
  }

  search();
  return solutions;
}

export function countSolutions(board, limit = 2) {
  return countSolutionsFlat(toFlat(board), limit);
}

/**
 * Human-style logical solver & difficulty grader.
 * Evaluates exact techniques required:
 *   1: naked_single (weight 1.0)
 *   2: hidden_single (weight 2.2)
 *   3: locked_candidates (pointing/claiming, weight 6.0)
 *   4: naked_pair (weight 9.0)
 *   5: hidden_pair (weight 12.0)
 *   6: naked_triple (weight 15.0)
 *   7: x_wing (weight 22.0)
 *   8: advanced (logical solver stalled, requires chains/forcing)
 */
export function gradePuzzleFlat(flat) {
  const grid = new Uint8Array(flat);
  const cands = new Uint16Array(81);

  const rows = new Uint16Array(9);
  const cols = new Uint16Array(9);
  const boxes = new Uint16Array(9);

  let clues = 0;
  for (let idx = 0; idx < 81; idx++) {
    const val = grid[idx];
    if (val !== 0) {
      clues++;
      const r = Math.floor(idx / 9);
      const c = idx % 9;
      const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      const bit = 1 << (val - 1);
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
    }
  }

  for (let idx = 0; idx < 81; idx++) {
    if (grid[idx] === 0) {
      const r = Math.floor(idx / 9);
      const c = idx % 9;
      const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      cands[idx] = (~(rows[r] | cols[c] | boxes[b])) & ALL_MASK;
    }
  }

  let emptyCount = 81 - clues;
  let score = 0;
  let maxLevel = 1;
  const counts = {
    nakedSingle: 0,
    hiddenSingle: 0,
    lockedCandidates: 0,
    nakedPair: 0,
    hiddenPair: 0,
    nakedTriple: 0,
    xWing: 0,
  };

  function place(idx, digit) {
    grid[idx] = digit;
    cands[idx] = 0;
    emptyCount--;
    const bit = 1 << (digit - 1);
    const peers = PEERS[idx];
    for (let i = 0; i < peers.length; i++) {
      cands[peers[i]] &= ~bit;
    }
  }

  while (emptyCount > 0) {
    let progressed = false;

    // 1. Naked Single
    for (let idx = 0; idx < 81; idx++) {
      if (grid[idx] === 0 && POPCOUNT[cands[idx]] === 1) {
        place(idx, firstDigitFromMask(cands[idx]));
        counts.nakedSingle++;
        score += 1.0;
        progressed = true;
        break;
      }
    }
    if (progressed) continue;

    // 2. Hidden Single
    for (let u = 0; u < ALL_UNITS.length && !progressed; u++) {
      const unit = ALL_UNITS[u];
      for (let d = 0; d < 9; d++) {
        const bit = 1 << d;
        let foundIdx = -1;
        let foundCount = 0;
        for (let k = 0; k < 9; k++) {
          const idx = unit[k];
          if (grid[idx] === 0 && (cands[idx] & bit)) {
            foundIdx = idx;
            foundCount++;
            if (foundCount > 1) break;
          }
        }
        if (foundCount === 1) {
          place(foundIdx, d + 1);
          counts.hiddenSingle++;
          score += 2.2;
          if (maxLevel < 2) maxLevel = 2;
          progressed = true;
          break;
        }
      }
    }
    if (progressed) continue;

    // 3. Locked Candidates (Pointing: box -> row/col, Claiming: row/col -> box)
    // 3a. Pointing
    for (let b = 0; b < 9 && !progressed; b++) {
      const box = BOX_UNITS[b];
      for (let d = 0; d < 9; d++) {
        const bit = 1 << d;
        let rowSet = -1;
        let colSet = -1;
        let sameRow = true;
        let sameCol = true;
        let count = 0;
        for (let k = 0; k < 9; k++) {
          const idx = box[k];
          if (grid[idx] === 0 && (cands[idx] & bit)) {
            const r = Math.floor(idx / 9);
            const c = idx % 9;
            if (count === 0) {
              rowSet = r;
              colSet = c;
            } else {
              if (r !== rowSet) sameRow = false;
              if (c !== colSet) sameCol = false;
            }
            count++;
          }
        }
        if (count >= 2 && sameRow) {
          let eliminated = false;
          for (let c = 0; c < 9; c++) {
            const idx = rowSet * 9 + c;
            const cellBox = Math.floor(rowSet / 3) * 3 + Math.floor(c / 3);
            if (cellBox !== b && (cands[idx] & bit)) {
              cands[idx] &= ~bit;
              eliminated = true;
            }
          }
          if (eliminated) {
            counts.lockedCandidates++;
            score += 6.0;
            if (maxLevel < 3) maxLevel = 3;
            progressed = true;
            break;
          }
        }
        if (count >= 2 && sameCol) {
          let eliminated = false;
          for (let r = 0; r < 9; r++) {
            const idx = r * 9 + colSet;
            const cellBox = Math.floor(r / 3) * 3 + Math.floor(colSet / 3);
            if (cellBox !== b && (cands[idx] & bit)) {
              cands[idx] &= ~bit;
              eliminated = true;
            }
          }
          if (eliminated) {
            counts.lockedCandidates++;
            score += 6.0;
            if (maxLevel < 3) maxLevel = 3;
            progressed = true;
            break;
          }
        }
      }
    }
    if (progressed) continue;

    // 3b. Claiming (row/col -> box)
    for (let u = 0; u < 18 && !progressed; u++) {
      const unit = u < 9 ? ROW_UNITS[u] : COL_UNITS[u - 9];
      for (let d = 0; d < 9; d++) {
        const bit = 1 << d;
        let boxId = -1;
        let sameBox = true;
        let count = 0;
        for (let k = 0; k < 9; k++) {
          const idx = unit[k];
          if (grid[idx] === 0 && (cands[idx] & bit)) {
            const b = Math.floor(Math.floor(idx / 9) / 3) * 3 + Math.floor((idx % 9) / 3);
            if (count === 0) boxId = b;
            else if (b !== boxId) sameBox = false;
            count++;
          }
        }
        if (count >= 2 && sameBox) {
          const box = BOX_UNITS[boxId];
          let eliminated = false;
          for (let k = 0; k < 9; k++) {
            const idx = box[k];
            const inUnit = u < 9 ? Math.floor(idx / 9) === u : idx % 9 === u - 9;
            if (!inUnit && (cands[idx] & bit)) {
              cands[idx] &= ~bit;
              eliminated = true;
            }
          }
          if (eliminated) {
            counts.lockedCandidates++;
            score += 6.5;
            if (maxLevel < 3) maxLevel = 3;
            progressed = true;
            break;
          }
        }
      }
    }
    if (progressed) continue;

    // 4. Naked Pair
    for (let u = 0; u < ALL_UNITS.length && !progressed; u++) {
      const unit = ALL_UNITS[u];
      const pairCells = [];
      for (let k = 0; k < 9; k++) {
        const idx = unit[k];
        if (grid[idx] === 0 && POPCOUNT[cands[idx]] === 2) {
          pairCells.push(idx);
        }
      }
      for (let i = 0; i < pairCells.length && !progressed; i++) {
        for (let j = i + 1; j < pairCells.length; j++) {
          const mask = cands[pairCells[i]];
          if (mask === cands[pairCells[j]]) {
            let eliminated = false;
            for (let k = 0; k < 9; k++) {
              const idx = unit[k];
              if (idx !== pairCells[i] && idx !== pairCells[j] && (cands[idx] & mask)) {
                cands[idx] &= ~mask;
                eliminated = true;
              }
            }
            if (eliminated) {
              counts.nakedPair++;
              score += 9.0;
              if (maxLevel < 4) maxLevel = 4;
              progressed = true;
              break;
            }
          }
        }
      }
    }
    if (progressed) continue;

    // 5. Hidden Pair
    for (let u = 0; u < ALL_UNITS.length && !progressed; u++) {
      const unit = ALL_UNITS[u];
      const digitPositions = new Uint16Array(9);
      for (let d = 0; d < 9; d++) {
        const bit = 1 << d;
        let posMask = 0;
        for (let k = 0; k < 9; k++) {
          const idx = unit[k];
          if (grid[idx] === 0 && (cands[idx] & bit)) {
            posMask |= 1 << k;
          }
        }
        digitPositions[d] = posMask;
      }
      for (let d1 = 0; d1 < 9 && !progressed; d1++) {
        if (POPCOUNT[digitPositions[d1]] !== 2) continue;
        for (let d2 = d1 + 1; d2 < 9; d2++) {
          if (digitPositions[d1] === digitPositions[d2]) {
            const pairMask = (1 << d1) | (1 << d2);
            let eliminated = false;
            for (let k = 0; k < 9; k++) {
              if (digitPositions[d1] & (1 << k)) {
                const idx = unit[k];
                if ((cands[idx] & ~pairMask) !== 0) {
                  cands[idx] &= pairMask;
                  eliminated = true;
                }
              }
            }
            if (eliminated) {
              counts.hiddenPair++;
              score += 12.0;
              if (maxLevel < 5) maxLevel = 5;
              progressed = true;
              break;
            }
          }
        }
      }
    }
    if (progressed) continue;

    // 6. Naked Triple
    for (let u = 0; u < ALL_UNITS.length && !progressed; u++) {
      const unit = ALL_UNITS[u];
      const triCells = [];
      for (let k = 0; k < 9; k++) {
        const idx = unit[k];
        const pc = POPCOUNT[cands[idx]];
        if (grid[idx] === 0 && pc >= 2 && pc <= 3) {
          triCells.push(idx);
        }
      }
      if (triCells.length >= 3) {
        for (let i = 0; i < triCells.length && !progressed; i++) {
          for (let j = i + 1; j < triCells.length && !progressed; j++) {
            for (let l = j + 1; l < triCells.length; l++) {
              const union = cands[triCells[i]] | cands[triCells[j]] | cands[triCells[l]];
              if (POPCOUNT[union] === 3) {
                let eliminated = false;
                for (let k = 0; k < 9; k++) {
                  const idx = unit[k];
                  if (
                    idx !== triCells[i] &&
                    idx !== triCells[j] &&
                    idx !== triCells[l] &&
                    (cands[idx] & union)
                  ) {
                    cands[idx] &= ~union;
                    eliminated = true;
                  }
                }
                if (eliminated) {
                  counts.nakedTriple++;
                  score += 15.0;
                  if (maxLevel < 6) maxLevel = 6;
                  progressed = true;
                  break;
                }
              }
            }
          }
        }
      }
    }
    if (progressed) continue;

    // 7. X-Wing (rows and cols)
    for (let d = 0; d < 9 && !progressed; d++) {
      const bit = 1 << d;
      // Row-based X-Wing
      const rowMasks = [];
      for (let r = 0; r < 9; r++) {
        let colMask = 0;
        for (let c = 0; c < 9; c++) {
          if (grid[r * 9 + c] === 0 && (cands[r * 9 + c] & bit)) {
            colMask |= 1 << c;
          }
        }
        if (POPCOUNT[colMask] === 2) rowMasks.push({ r, colMask });
      }
      for (let i = 0; i < rowMasks.length && !progressed; i++) {
        for (let j = i + 1; j < rowMasks.length; j++) {
          if (rowMasks[i].colMask === rowMasks[j].colMask) {
            const r1 = rowMasks[i].r;
            const r2 = rowMasks[j].r;
            let eliminated = false;
            for (let c = 0; c < 9; c++) {
              if (rowMasks[i].colMask & (1 << c)) {
                for (let r = 0; r < 9; r++) {
                  if (r !== r1 && r !== r2 && (cands[r * 9 + c] & bit)) {
                    cands[r * 9 + c] &= ~bit;
                    eliminated = true;
                  }
                }
              }
            }
            if (eliminated) {
              counts.xWing++;
              score += 22.0;
              if (maxLevel < 7) maxLevel = 7;
              progressed = true;
              break;
            }
          }
        }
      }
      if (progressed) break;

      // Column-based X-Wing
      const colMasks = [];
      for (let c = 0; c < 9; c++) {
        let rowMask = 0;
        for (let r = 0; r < 9; r++) {
          if (grid[r * 9 + c] === 0 && (cands[r * 9 + c] & bit)) {
            rowMask |= 1 << r;
          }
        }
        if (POPCOUNT[rowMask] === 2) colMasks.push({ c, rowMask });
      }
      for (let i = 0; i < colMasks.length && !progressed; i++) {
        for (let j = i + 1; j < colMasks.length; j++) {
          if (colMasks[i].rowMask === colMasks[j].rowMask) {
            const c1 = colMasks[i].c;
            const c2 = colMasks[j].c;
            let eliminated = false;
            for (let r = 0; r < 9; r++) {
              if (colMasks[i].rowMask & (1 << r)) {
                for (let c = 0; c < 9; c++) {
                  if (c !== c1 && c !== c2 && (cands[r * 9 + c] & bit)) {
                    cands[r * 9 + c] &= ~bit;
                    eliminated = true;
                  }
                }
              }
            }
            if (eliminated) {
              counts.xWing++;
              score += 22.0;
              if (maxLevel < 7) maxLevel = 7;
              progressed = true;
              break;
            }
          }
        }
      }
    }

    if (!progressed) {
      // Stalled -> requires advanced techniques / chains
      maxLevel = 8;
      score += 45 + emptyCount * 1.5;
      return {
        solved: false,
        clues,
        score: Math.round(score),
        maxLevel,
        counts,
        remaining: emptyCount,
      };
    }
  }

  return {
    solved: true,
    clues,
    score: Math.round(score),
    maxLevel,
    counts,
    remaining: 0,
  };
}

export function gradePuzzle(board) {
  return gradePuzzleFlat(toFlat(board));
}

/**
 * Carves clues from a solved flat grid while guaranteeing a unique solution
 * and balanced distribution across 3x3 boxes.
 */
function carveUniquePuzzle(solutionFlat, targetClues, minBoxClues = 1) {
  const puzzle = new Uint8Array(solutionFlat);
  const boxCounts = new Uint8Array(9).fill(9);
  let clues = 81;

  // Build rotational symmetry pairs (0..40)
  const pairs = [];
  for (let idx = 0; idx <= 40; idx++) {
    const mirror = 80 - idx;
    pairs.push(idx === mirror ? [idx] : [idx, mirror]);
  }
  const shuffledPairs = shuffle(pairs);

  // Pass 1: symmetric removal
  for (let p = 0; p < shuffledPairs.length && clues > targetClues; p++) {
    const cells = shuffledPairs[p];
    if (clues - cells.length < targetClues) continue;

    // Check minimum box clue constraint
    const boxDelta = {};
    let ok = true;
    for (const idx of cells) {
      const b = Math.floor(Math.floor(idx / 9) / 3) * 3 + Math.floor((idx % 9) / 3);
      boxDelta[b] = (boxDelta[b] || 0) + 1;
      if (boxCounts[b] - boxDelta[b] < minBoxClues) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    const saved = cells.map((idx) => puzzle[idx]);
    for (const idx of cells) puzzle[idx] = 0;

    if (countSolutionsFlat(puzzle, 2) === 1) {
      clues -= cells.length;
      for (const idx of cells) {
        const b = Math.floor(Math.floor(idx / 9) / 3) * 3 + Math.floor((idx % 9) / 3);
        boxCounts[b]--;
      }
    } else {
      for (let i = 0; i < cells.length; i++) puzzle[cells[i]] = saved[i];
    }
  }

  // Pass 2: single-cell removal if symmetric pass didn't reach targetClues
  if (clues > targetClues) {
    const remainingIndices = shuffle(
      Array.from({ length: 81 }, (_, i) => i).filter((i) => puzzle[i] !== 0)
    );
    for (let i = 0; i < remainingIndices.length && clues > targetClues; i++) {
      const idx = remainingIndices[i];
      const b = Math.floor(Math.floor(idx / 9) / 3) * 3 + Math.floor((idx % 9) / 3);
      if (boxCounts[b] - 1 < minBoxClues) continue;

      const saved = puzzle[idx];
      puzzle[idx] = 0;
      if (countSolutionsFlat(puzzle, 2) === 1) {
        clues--;
        boxCounts[b]--;
      } else {
        puzzle[idx] = saved;
      }
    }
  }

  return puzzle;
}

function evaluateCandidateFitness(grade, cfg) {
  let penalty = 0;

  if (cfg.minLevel && grade.maxLevel < cfg.minLevel) {
    penalty += (cfg.minLevel - grade.maxLevel) * 60;
  }
  if (cfg.maxLevel && grade.maxLevel > cfg.maxLevel) {
    penalty += (grade.maxLevel - cfg.maxLevel) * 80;
  }
  if (cfg.minHiddenSingles && grade.counts.hiddenSingle < cfg.minHiddenSingles) {
    penalty += (cfg.minHiddenSingles - grade.counts.hiddenSingle) * 10;
  }

  const [minScore, maxScore] = cfg.scoreRange;
  if (grade.score < minScore) {
    penalty += (minScore - grade.score) * 2;
  } else if (grade.score > maxScore) {
    penalty += (grade.score - maxScore) * 2;
  }

  const [minClues, maxClues] = cfg.clueRange;
  if (grade.clues < minClues) {
    penalty += (minClues - grade.clues) * 15;
  } else if (grade.clues > maxClues) {
    penalty += (grade.clues - maxClues) * 15;
  }

  // Slight preference for middle of target score band
  const midScore = Math.min(maxScore, 260);
  const ideal = (minScore + midScore) / 2;
  penalty += Math.abs(grade.score - ideal) * 0.05;

  return penalty;
}

/**
 * Generates a guaranteed-unique Sudoku puzzle calibrated to the chosen difficulty.
 */
export function generateSudoku(difficulty = 'medium') {
  const cfg = DIFFICULTIES[difficulty] || DIFFICULTIES.medium;
  const [minClues, maxClues] = cfg.clueRange;

  let best = null;
  let bestPenalty = Infinity;

  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const timeBudgetMs = 140;

  for (let attempt = 0; attempt < cfg.maxAttempts; attempt++) {
    const solutionFlat = generateFullFlat();
    const targetClues =
      minClues + Math.floor(Math.random() * (maxClues - minClues + 1));
    const puzzleFlat = carveUniquePuzzle(solutionFlat, targetClues, cfg.minBoxClues);
    const grade = gradePuzzleFlat(puzzleFlat);
    const penalty = evaluateCandidateFitness(grade, cfg);

    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      best = { puzzleFlat, solutionFlat, grade };
    }

    // Strict match found -> return immediately
    if (penalty < 1.5) break;

    const elapsed =
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime;
    if (attempt >= 4 && elapsed > timeBudgetMs) break;
  }

  const initial = toGrid(best.puzzleFlat);
  const current = toGrid(best.puzzleFlat);
  const solution = toGrid(best.solutionFlat);

  return {
    initial,
    current,
    solution,
    grade: best.grade,
  };
}

export function isValid(board, row, col, num) {
  for (let x = 0; x < 9; x++) {
    if (x !== col && board[row][x] === num) return false;
    if (x !== row && board[x][col] === num) return false;
  }
  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const r = i + startRow;
      const c = j + startCol;
      if ((r !== row || c !== col) && board[r][c] === num) return false;
    }
  }
  return true;
}

/**
 * Returns a Set of "r-c" strings for all cells that directly conflict with another cell
 * in the same row, column, or 3x3 block.
 */
export function getConflicts(board) {
  const conflicts = new Set();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = board[r][c];
      if (val === 0) continue;
      if (!isValid(board, r, c, val)) {
        conflicts.add(`${r}-${c}`);
      }
    }
  }
  return conflicts;
}

export function checkWin(current, solution) {
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      if (current[i][j] !== solution[i][j]) return false;
    }
  }
  return true;
}

/**
 * Computes valid candidate digits (sorted array) for every empty cell on the board.
 */
export function computeAllCandidates(board) {
  const notes = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => []));
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] !== 0) continue;
      const list = [];
      for (let num = 1; num <= 9; num++) {
        if (isValid(board, r, c, num)) list.push(num);
      }
      notes[r][c] = list;
    }
  }
  return notes;
}

/**
 * Finds a smart, human-understandable hint on the current board.
 * 1. If the player currently has an incorrect number placed, points it out and fixes it.
 * 2. Otherwise looks for the easiest genuine logical deduction:
 *    - Naked Single (only 1 valid digit for a cell)
 *    - Hidden Single in Box / Row / Column
 * 3. Falls back to the selected empty cell (if any) or the most constrained empty cell.
 */
export function getSmartHint(board, initial, solution, selected = null) {
  // 1. Check if player placed an incorrect value
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (initial[r][c] === 0 && board[r][c] !== 0 && board[r][c] !== solution[r][c]) {
        return {
          r,
          c,
          value: solution[r][c],
          type: 'fix_error',
          reason: `El ${board[r][c]} aquí no encaja; el valor correcto es ${solution[r][c]}.`,
        };
      }
    }
  }

  // Compute candidate masks for empty cells
  const cands = Array.from({ length: 9 }, () => Array(9).fill(0));
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) {
        let mask = 0;
        for (let d = 1; d <= 9; d++) {
          if (isValid(board, r, c, d)) mask |= 1 << (d - 1);
        }
        cands[r][c] = mask;
      }
    }
  }

  // Prefer selected cell if it is already a Naked Single
  if (
    selected &&
    board[selected.r][selected.c] === 0 &&
    POPCOUNT[cands[selected.r][selected.c]] === 1
  ) {
    const val = solution[selected.r][selected.c];
    return {
      r: selected.r,
      c: selected.c,
      value: val,
      type: 'naked_single',
      reason: `Solo el ${val} puede ir en esta celda.`,
    };
  }

  // 2. Naked Single anywhere
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0 && POPCOUNT[cands[r][c]] === 1) {
        const val = solution[r][c];
        return {
          r,
          c,
          value: val,
          type: 'naked_single',
          reason: `Único candidato posible: solo el ${val} encaja aquí.`,
        };
      }
    }
  }

  // 3. Hidden Single in Box
  for (let b = 0; b < 9; b++) {
    const br = Math.floor(b / 3) * 3;
    const bc = (b % 3) * 3;
    for (let d = 1; d <= 9; d++) {
      const bit = 1 << (d - 1);
      let found = null;
      let count = 0;
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const r = br + dr;
          const c = bc + dc;
          if (board[r][c] === 0 && (cands[r][c] & bit)) {
            found = { r, c };
            count++;
          }
        }
      }
      if (count === 1 && found && solution[found.r][found.c] === d) {
        return {
          r: found.r,
          c: found.c,
          value: d,
          type: 'hidden_single_box',
          reason: `En este bloque 3×3, el ${d} solo puede ir aquí.`,
        };
      }
    }
  }

  // 4. Hidden Single in Row
  for (let r = 0; r < 9; r++) {
    for (let d = 1; d <= 9; d++) {
      const bit = 1 << (d - 1);
      let foundC = -1;
      let count = 0;
      for (let c = 0; c < 9; c++) {
        if (board[r][c] === 0 && (cands[r][c] & bit)) {
          foundC = c;
          count++;
        }
      }
      if (count === 1 && foundC !== -1 && solution[r][foundC] === d) {
        return {
          r,
          c: foundC,
          value: d,
          type: 'hidden_single_row',
          reason: `En esta fila, el ${d} solo tiene esta casilla disponible.`,
        };
      }
    }
  }

  // 5. Hidden Single in Column
  for (let c = 0; c < 9; c++) {
    for (let d = 1; d <= 9; d++) {
      const bit = 1 << (d - 1);
      let foundR = -1;
      let count = 0;
      for (let r = 0; r < 9; r++) {
        if (board[r][c] === 0 && (cands[r][c] & bit)) {
          foundR = r;
          count++;
        }
      }
      if (count === 1 && foundR !== -1 && solution[foundR][c] === d) {
        return {
          r: foundR,
          c,
          value: d,
          type: 'hidden_single_col',
          reason: `En esta columna, el ${d} solo puede colocarse aquí.`,
        };
      }
    }
  }

  // 6. Fallback: selected empty cell or cell with fewest candidates
  if (selected && board[selected.r][selected.c] === 0) {
    const val = solution[selected.r][selected.c];
    return {
      r: selected.r,
      c: selected.c,
      value: val,
      type: 'deduction',
      reason: `Por eliminación avanzada, en esta casilla va el ${val}.`,
    };
  }

  let bestCell = null;
  let minCands = 10;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) {
        const pc = POPCOUNT[cands[r][c]];
        if (pc < minCands) {
          minCands = pc;
          bestCell = { r, c };
        }
      }
    }
  }

  if (!bestCell) return null;
  const val = solution[bestCell.r][bestCell.c];
  return {
    r: bestCell.r,
    c: bestCell.c,
    value: val,
    type: 'deduction',
    reason: `Por eliminación avanzada, aquí corresponde el ${val}.`,
  };
}

export function createEmptyNotes() {
  return Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => []));
}

export function cloneBoard(board) {
  return board.map((row) => [...row]);
}

export function cloneNotes(notes) {
  return notes.map((row) => row.map((cell) => [...cell]));
}
