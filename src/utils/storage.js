import { DIFFICULTY_ORDER, createEmptyNotes } from './sudoku';

const GAME_STATE_KEY = 'sudoku-state-v2';
const LEGACY_STATE_KEY = 'sudoku-state';
const SETTINGS_KEY = 'sudoku-settings-v1';
const STATS_KEY = 'sudoku-stats-v1';

export const DEFAULT_SETTINGS = {
  theme: 'dark', // 'dark' | 'light' | 'amoled'
  errorMode: 'instant', // 'instant' | 'conflicts' | 'off'
  mistakeLimit: false, // optional 3-error limit mode
  autoRemoveNotes: true,
  highlightPeers: true,
  highlightSameNumber: true,
  showTimer: true,
  showRemaining: true,
  haptics: true,
};

export function createEmptyStats() {
  const stats = {};
  for (const diff of DIFFICULTY_ORDER) {
    stats[diff] = {
      played: 0,
      won: 0,
      bestTime: null,
      totalTime: 0,
      currentStreak: 0,
      bestStreak: 0,
    };
  }
  return stats;
}

function safeParse(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isValid9x9Grid(grid) {
  return (
    Array.isArray(grid) &&
    grid.length === 9 &&
    grid.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 9 &&
        row.every((v) => typeof v === 'number' && v >= 0 && v <= 9)
    )
  );
}

function isValidNotes(notes) {
  return (
    Array.isArray(notes) &&
    notes.length === 9 &&
    notes.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 9 &&
        row.every((cell) => Array.isArray(cell))
    )
  );
}

export function loadSettings() {
  const parsed = safeParse(localStorage.getItem(SETTINGS_KEY));
  if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
  };
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function loadStats() {
  const base = createEmptyStats();
  const parsed = safeParse(localStorage.getItem(STATS_KEY));
  if (!parsed || typeof parsed !== 'object') return base;
  for (const diff of DIFFICULTY_ORDER) {
    if (parsed[diff] && typeof parsed[diff] === 'object') {
      base[diff] = { ...base[diff], ...parsed[diff] };
    }
  }
  return base;
}

export function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedGame() {
  const parsed = safeParse(localStorage.getItem(GAME_STATE_KEY));
  if (
    parsed &&
    isValid9x9Grid(parsed.board) &&
    isValid9x9Grid(parsed.initial) &&
    isValid9x9Grid(parsed.solution)
  ) {
    const difficulty = DIFFICULTY_ORDER.includes(parsed.difficulty)
      ? parsed.difficulty
      : 'medium';
    return {
      board: parsed.board,
      initial: parsed.initial,
      solution: parsed.solution,
      notes: isValidNotes(parsed.notes) ? parsed.notes : createEmptyNotes(),
      difficulty,
      elapsedSeconds: typeof parsed.elapsedSeconds === 'number' ? parsed.elapsedSeconds : 0,
      mistakes: typeof parsed.mistakes === 'number' ? parsed.mistakes : 0,
      hintsUsed: typeof parsed.hintsUsed === 'number' ? parsed.hintsUsed : 0,
      isWon: Boolean(parsed.isWon),
      isGameOver: Boolean(parsed.isGameOver),
      gameStartedRecorded: Boolean(parsed.gameStartedRecorded),
      history: Array.isArray(parsed.history) ? parsed.history.slice(-150) : [],
    };
  }

  // Graceful migration from legacy v1 state if present
  const legacy = safeParse(localStorage.getItem(LEGACY_STATE_KEY));
  if (
    legacy &&
    isValid9x9Grid(legacy.board) &&
    isValid9x9Grid(legacy.initial) &&
    isValid9x9Grid(legacy.solution)
  ) {
    const difficulty = DIFFICULTY_ORDER.includes(legacy.difficulty)
      ? legacy.difficulty
      : 'medium';
    return {
      board: legacy.board,
      initial: legacy.initial,
      solution: legacy.solution,
      notes: createEmptyNotes(),
      difficulty,
      elapsedSeconds: 0,
      mistakes: 0,
      hintsUsed: 0,
      isWon: false,
      isGameOver: false,
      gameStartedRecorded: true,
      history: [],
    };
  }

  return null;
}

export function saveGameState(state) {
  try {
    const payload = {
      board: state.board,
      initial: state.initial,
      solution: state.solution,
      notes: state.notes,
      difficulty: state.difficulty,
      elapsedSeconds: state.elapsedSeconds,
      mistakes: state.mistakes,
      hintsUsed: state.hintsUsed,
      isWon: state.isWon,
      isGameOver: state.isGameOver,
      gameStartedRecorded: state.gameStartedRecorded,
      history: Array.isArray(state.history) ? state.history.slice(-150) : [],
    };
    localStorage.setItem(GAME_STATE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function triggerHaptic(enabled, pattern = 10) {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported browsers
    }
  }
}
