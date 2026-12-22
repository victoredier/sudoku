import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Board from './components/Board';
import ActionBar from './components/ActionBar';
import Keypad from './components/Keypad';
import {
  NewGameModal,
  SettingsModal,
  StatsModal,
  ResultModal,
} from './components/Modals';
import {
  PauseIcon,
  PlayIcon,
  SettingsIcon,
  ChartIcon,
  ChevronDownIcon,
} from './components/Icons';
import {
  DIFFICULTIES,
  generateSudoku,
  checkWin,
  getConflicts,
  getSmartHint,
  computeAllCandidates,
  createEmptyNotes,
  cloneBoard,
  cloneNotes,
} from './utils/sudoku';
import {
  loadSettings,
  saveSettings,
  loadStats,
  saveStats,
  createEmptyStats,
  loadSavedGame,
  saveGameState,
  formatTime,
  triggerHaptic,
} from './utils/storage';

function buildFreshGame(difficulty) {
  const generated = generateSudoku(difficulty);
  return {
    board: generated.current,
    initial: generated.initial,
    solution: generated.solution,
    notes: createEmptyNotes(),
    difficulty,
    elapsedSeconds: 0,
    mistakes: 0,
    hintsUsed: 0,
    isWon: false,
    isGameOver: false,
    gameStartedRecorded: false,
    history: [],
  };
}

function getCompletedUnits(board, r, c) {
  const cells = [];

  // Check row
  const rowVals = new Set(board[r]);
  if (rowVals.size === 9 && !rowVals.has(0)) {
    for (let col = 0; col < 9; col++) cells.push(`${r}-${col}`);
  }

  // Check column
  const colVals = new Set();
  for (let row = 0; row < 9; row++) colVals.add(board[row][c]);
  if (colVals.size === 9 && !colVals.has(0)) {
    for (let row = 0; row < 9; row++) cells.push(`${row}-${c}`);
  }

  // Check 3x3 block
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  const boxVals = new Set();
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      boxVals.add(board[br + dr][bc + dc]);
    }
  }
  if (boxVals.size === 9 && !boxVals.has(0)) {
    for (let dr = 0; dr < 3; dr++) {
      for (let dc = 0; dc < 3; dc++) {
        cells.push(`${br + dr}-${bc + dc}`);
      }
    }
  }

  return cells;
}

function removePeerNotes(notes, r, c, num) {
  const next = cloneNotes(notes);
  for (let i = 0; i < 9; i++) {
    next[r][i] = next[r][i].filter((n) => n !== num);
    next[i][c] = next[i][c].filter((n) => n !== num);
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      next[br + dr][bc + dc] = next[br + dr][bc + dc].filter((n) => n !== num);
    }
  }
  return next;
}

export default function App() {
  const [settings, setSettings] = useState(() => loadSettings());
  const [stats, setStats] = useState(() => loadStats());
  const [game, setGame] = useState(() => loadSavedGame() || buildFreshGame('medium'));

  const [selected, setSelected] = useState(null); // { r, c }
  const [notesMode, setNotesMode] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [lockedDigit, setLockedDigit] = useState(1);
  const [focusDigit, setFocusDigit] = useState(0); // used when tapping keypad with no editable cell selected

  const [isPaused, setIsPaused] = useState(false);
  const [activeModal, setActiveModal] = useState(null); // 'new' | 'settings' | 'stats' | 'result' | null
  const [isNewRecord, setIsNewRecord] = useState(false);

  // Subtle transient visual feedback
  const [toast, setToast] = useState(null);
  const [hintCell, setHintCell] = useState(null);
  const [lastEditedCell, setLastEditedCell] = useState(null);
  const [errorShakeCell, setErrorShakeCell] = useState(null);
  const [flashingCells, setFlashingCells] = useState(() => new Set());

  const toastTimerRef = useRef(null);
  const flashTimerRef = useRef(null);
  const editSeqRef = useRef(0);

  const showToast = useCallback((message, tone = 'info', duration = 3800) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, tone });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, duration);
  }, []);

  const flashUnits = useCallback((cellKeys) => {
    if (!cellKeys.length) return;
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashingCells(new Set(cellKeys));
    flashTimerRef.current = setTimeout(() => {
      setFlashingCells(new Set());
    }, 520);
  }, []);

  // Apply theme attribute & mobile theme-color meta
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    const themeColor =
      settings.theme === 'light'
        ? '#f3f5f8'
        : settings.theme === 'amoled'
          ? '#000000'
          : '#0b1120';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', themeColor);
    saveSettings(settings);
  }, [settings]);

  // Persist stats
  useEffect(() => {
    saveStats(stats);
  }, [stats]);

  // Persist game state
  useEffect(() => {
    saveGameState(game);
  }, [game]);

  // Auto-pause when tab/app goes to background on mobile
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && !game.isWon && !game.isGameOver) {
        setIsPaused(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [game.isWon, game.isGameOver]);

  // Timer tick
  const timerActive = !isPaused && !game.isWon && !game.isGameOver && activeModal === null;
  useEffect(() => {
    if (!timerActive) return;
    const id = setInterval(() => {
      setGame((prev) => ({
        ...prev,
        elapsedSeconds: prev.elapsedSeconds + 1,
      }));
    }, 1000);
    return () => clearInterval(id);
  }, [timerActive]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const conflicts = useMemo(() => getConflicts(game.board), [game.board]);

  // Remaining count per digit (1..9), ignoring erroneous placements
  const digitRemaining = useMemo(() => {
    const counts = Array(10).fill(0);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const val = game.board[r][c];
        if (val === 0) continue;
        if (settings.errorMode === 'instant') {
          if (val === game.solution[r][c]) counts[val]++;
        } else if (!conflicts.has(`${r}-${c}`)) {
          counts[val]++;
        }
      }
    }
    const rem = {};
    for (let d = 1; d <= 9; d++) {
      rem[d] = Math.max(0, 9 - counts[d]);
    }
    return rem;
  }, [game.board, game.solution, settings.errorMode, conflicts]);

  const highlightedDigit = useMemo(() => {
    if (fastMode) return lockedDigit;
    if (selected) {
      const val = game.board[selected.r][selected.c];
      if (val !== 0) return val;
    }
    return focusDigit;
  }, [fastMode, lockedDigit, selected, game.board, focusDigit]);

  const recordGameStartedIfNeeded = useCallback(
    (difficulty, alreadyRecorded) => {
      if (alreadyRecorded) return;
      setStats((prev) => {
        const cur = prev[difficulty] || {
          played: 0,
          won: 0,
          bestTime: null,
          totalTime: 0,
          currentStreak: 0,
          bestStreak: 0,
        };
        return {
          ...prev,
          [difficulty]: {
            ...cur,
            played: cur.played + 1,
          },
        };
      });
    },
    []
  );

  const recordWin = useCallback((difficulty, elapsedSeconds) => {
    setStats((prev) => {
      const cur = prev[difficulty] || {
        played: 0,
        won: 0,
        bestTime: null,
        totalTime: 0,
        currentStreak: 0,
        bestStreak: 0,
      };
      const isRecord = cur.bestTime === null || elapsedSeconds < cur.bestTime;
      setIsNewRecord(isRecord);
      const nextStreak = cur.currentStreak + 1;
      return {
        ...prev,
        [difficulty]: {
          ...cur,
          played: Math.max(cur.played, cur.won + 1),
          won: cur.won + 1,
          bestTime: isRecord ? elapsedSeconds : cur.bestTime,
          totalTime: cur.totalTime + elapsedSeconds,
          currentStreak: nextStreak,
          bestStreak: Math.max(cur.bestStreak, nextStreak),
        },
      };
    });
  }, []);

  const recordLoss = useCallback((difficulty) => {
    setStats((prev) => {
      const cur = prev[difficulty];
      if (!cur) return prev;
      return {
        ...prev,
        [difficulty]: {
          ...cur,
          currentStreak: 0,
        },
      };
    });
  }, []);

  const startNewGame = useCallback(
    (diff = game.difficulty) => {
      // If abandoning an active unfinished game that had moves, break streak
      if (game.gameStartedRecorded && !game.isWon && !game.isGameOver) {
        recordLoss(game.difficulty);
      }
      const fresh = buildFreshGame(diff);
      setGame(fresh);
      setSelected(null);
      setFocusDigit(0);
      setHintCell(null);
      setIsPaused(false);
      setIsNewRecord(false);
      setActiveModal(null);
      setToast(null);
      triggerHaptic(settings.haptics, 12);
    },
    [game.difficulty, game.gameStartedRecorded, game.isWon, game.isGameOver, recordLoss, settings.haptics]
  );

  const restartCurrentBoard = useCallback(() => {
    setGame((prev) => ({
      ...prev,
      board: cloneBoard(prev.initial),
      notes: createEmptyNotes(),
      elapsedSeconds: 0,
      mistakes: 0,
      hintsUsed: 0,
      isWon: false,
      isGameOver: false,
      history: [],
    }));
    setSelected(null);
    setHintCell(null);
    setIsPaused(false);
    setActiveModal(null);
    showToast('Tablero reiniciado', 'info', 2000);
    triggerHaptic(settings.haptics, 12);
  }, [settings.haptics, showToast]);

  const applyDigitToCell = useCallback(
    (r, c, num, useNotes) => {
      if (game.isWon || game.isGameOver || isPaused) return;
      if (game.initial[r][c] !== 0) return;

      setHintCell(null);

      // Erase action (num === 0)
      if (num === 0) {
        if (game.board[r][c] === 0 && game.notes[r][c].length === 0) return;
        const snapshot = {
          board: cloneBoard(game.board),
          notes: cloneNotes(game.notes),
        };
        const nextBoard = cloneBoard(game.board);
        const nextNotes = cloneNotes(game.notes);
        nextBoard[r][c] = 0;
        nextNotes[r][c] = [];
        setGame((prev) => ({
          ...prev,
          board: nextBoard,
          notes: nextNotes,
          history: [...prev.history.slice(-149), snapshot],
        }));
        triggerHaptic(settings.haptics, 8);
        return;
      }

      // Notes mode
      if (useNotes) {
        if (game.board[r][c] !== 0) return; // Keep existing number intact while taking notes
        const snapshot = {
          board: cloneBoard(game.board),
          notes: cloneNotes(game.notes),
        };
        const nextNotes = cloneNotes(game.notes);
        const cellNotes = nextNotes[r][c];
        if (cellNotes.includes(num)) {
          nextNotes[r][c] = cellNotes.filter((n) => n !== num);
        } else {
          nextNotes[r][c] = [...cellNotes, num].sort((a, b) => a - b);
        }
        recordGameStartedIfNeeded(game.difficulty, game.gameStartedRecorded);
        setGame((prev) => ({
          ...prev,
          notes: nextNotes,
          gameStartedRecorded: true,
          history: [...prev.history.slice(-149), snapshot],
        }));
        triggerHaptic(settings.haptics, 6);
        return;
      }

      // Normal number placement
      const snapshot = {
        board: cloneBoard(game.board),
        notes: cloneNotes(game.notes),
      };
      const nextBoard = cloneBoard(game.board);
      let nextNotes = cloneNotes(game.notes);

      // Tapping the same already-placed user digit clears it
      if (nextBoard[r][c] === num) {
        nextBoard[r][c] = 0;
        setGame((prev) => ({
          ...prev,
          board: nextBoard,
          history: [...prev.history.slice(-149), snapshot],
        }));
        triggerHaptic(settings.haptics, 8);
        return;
      }

      nextBoard[r][c] = num;
      nextNotes[r][c] = [];

      const isCorrect = num === game.solution[r][c];
      const nextMistakes = isCorrect ? game.mistakes : game.mistakes + 1;
      const hitLimit = settings.mistakeLimit && nextMistakes >= 3;

      // Auto-clear peer notes when placement is valid (avoid wiping notes on obvious typos in instant mode)
      if (settings.autoRemoveNotes && (isCorrect || settings.errorMode !== 'instant')) {
        nextNotes = removePeerNotes(nextNotes, r, c, num);
      }

      const won = checkWin(nextBoard, game.solution);
      recordGameStartedIfNeeded(game.difficulty, game.gameStartedRecorded);

      editSeqRef.current += 1;
      if (!isCorrect && settings.errorMode === 'instant') {
        setErrorShakeCell({ r, c, seq: editSeqRef.current });
        triggerHaptic(settings.haptics, [25, 40, 25]);
      } else {
        setLastEditedCell({ r, c, seq: editSeqRef.current });
        const completed = getCompletedUnits(nextBoard, r, c);
        if (completed.length > 0 && isCorrect) {
          flashUnits(completed);
          triggerHaptic(settings.haptics, [12, 35, 18]);
        } else {
          triggerHaptic(settings.haptics, 10);
        }
      }

      setGame((prev) => ({
        ...prev,
        board: nextBoard,
        notes: nextNotes,
        mistakes: nextMistakes,
        isWon: won,
        isGameOver: !won && hitLimit,
        gameStartedRecorded: true,
        history: [...prev.history.slice(-149), snapshot],
      }));

      if (won) {
        recordWin(game.difficulty, game.elapsedSeconds);
        triggerHaptic(settings.haptics, [20, 50, 20, 50, 40]);
        setActiveModal('result');
      } else if (hitLimit) {
        recordLoss(game.difficulty);
        setActiveModal('result');
      } else if (fastMode && isCorrect) {
        // Check if locked digit is now complete (all 9 correctly placed)
        let placedCorrect = 0;
        for (let rr = 0; rr < 9; rr++) {
          for (let cc = 0; cc < 9; cc++) {
            if (nextBoard[rr][cc] === num && nextBoard[rr][cc] === game.solution[rr][cc]) {
              placedCorrect++;
            }
          }
        }
        if (placedCorrect >= 9) {
          // Auto-advance to next incomplete digit for effortless mobile flow
          for (let offset = 1; offset <= 8; offset++) {
            const candidate = ((num - 1 + offset) % 9) + 1;
            if ((digitRemaining[candidate] ?? 0) > 0) {
              setLockedDigit(candidate);
              break;
            }
          }
        }
      }
    },
    [
      game,
      isPaused,
      settings.haptics,
      settings.mistakeLimit,
      settings.autoRemoveNotes,
      settings.errorMode,
      fastMode,
      digitRemaining,
      recordGameStartedIfNeeded,
      recordWin,
      recordLoss,
      flashUnits,
    ]
  );

  const handleCellSelect = useCallback(
    (r, c) => {
      if (isPaused || game.isWon || game.isGameOver) return;
      setSelected({ r, c });
      setFocusDigit(0);

      if (fastMode) {
        if (game.initial[r][c] !== 0) {
          // Tapping a given digit in Fast Mode switches the locked digit cleanly
          setLockedDigit(game.board[r][c]);
          triggerHaptic(settings.haptics, 6);
          return;
        }
        applyDigitToCell(r, c, lockedDigit, notesMode);
      }
    },
    [
      isPaused,
      game.isWon,
      game.isGameOver,
      game.initial,
      game.board,
      fastMode,
      lockedDigit,
      notesMode,
      applyDigitToCell,
      settings.haptics,
    ]
  );

  const handleDigitPress = useCallback(
    (num) => {
      if (isPaused || game.isWon || game.isGameOver) return;
      if (fastMode) {
        setLockedDigit(num);
        triggerHaptic(settings.haptics, 6);
        return;
      }

      if (selected && game.initial[selected.r][selected.c] === 0) {
        applyDigitToCell(selected.r, selected.c, num, notesMode);
      } else {
        // Highlight all instances & notes of this digit to scan the board
        setFocusDigit((prev) => (prev === num ? 0 : num));
        triggerHaptic(settings.haptics, 6);
      }
    },
    [
      isPaused,
      game.isWon,
      game.isGameOver,
      game.initial,
      fastMode,
      selected,
      notesMode,
      applyDigitToCell,
      settings.haptics,
    ]
  );

  const handleErase = useCallback(() => {
    if (!selected || isPaused || game.isWon || game.isGameOver) return;
    applyDigitToCell(selected.r, selected.c, 0, false);
  }, [selected, isPaused, game.isWon, game.isGameOver, applyDigitToCell]);

  const handleUndo = useCallback(() => {
    if (game.history.length === 0 || isPaused || game.isWon || game.isGameOver) return;
    setHintCell(null);
    setGame((prev) => {
      if (prev.history.length === 0) return prev;
      const last = prev.history[prev.history.length - 1];
      return {
        ...prev,
        board: last.board,
        notes: last.notes,
        history: prev.history.slice(0, -1),
      };
    });
    triggerHaptic(settings.haptics, 10);
  }, [game.history.length, isPaused, game.isWon, game.isGameOver, settings.haptics]);

  const handleToggleNotes = useCallback(() => {
    setNotesMode((prev) => !prev);
    triggerHaptic(settings.haptics, 8);
  }, [settings.haptics]);

  const handleToggleFastMode = useCallback(() => {
    setFastMode((prev) => {
      const next = !prev;
      if (next) {
        // Smart default: lock selected cell's digit if filled, otherwise first incomplete digit
        const selVal = selected ? game.board[selected.r][selected.c] : 0;
        if (selVal > 0 && (digitRemaining[selVal] ?? 0) > 0) {
          setLockedDigit(selVal);
        } else {
          for (let d = 1; d <= 9; d++) {
            if ((digitRemaining[d] ?? 0) > 0) {
              setLockedDigit(d);
              break;
            }
          }
        }
        showToast('Modo Fijar activo: toca un número y pulsa celdas', 'info', 2600);
      }
      return next;
    });
    triggerHaptic(settings.haptics, 8);
  }, [selected, game.board, digitRemaining, settings.haptics, showToast]);

  const handleHint = useCallback(() => {
    if (isPaused || game.isWon || game.isGameOver) return;
    const hint = getSmartHint(game.board, game.initial, game.solution, selected);
    if (!hint) return;

    const snapshot = {
      board: cloneBoard(game.board),
      notes: cloneNotes(game.notes),
    };
    const nextBoard = cloneBoard(game.board);
    nextBoard[hint.r][hint.c] = hint.value;
    let nextNotes = cloneNotes(game.notes);
    nextNotes[hint.r][hint.c] = [];
    if (settings.autoRemoveNotes) {
      nextNotes = removePeerNotes(nextNotes, hint.r, hint.c, hint.value);
    }

    const won = checkWin(nextBoard, game.solution);
    recordGameStartedIfNeeded(game.difficulty, game.gameStartedRecorded);

    setSelected({ r: hint.r, c: hint.c });
    setHintCell({ r: hint.r, c: hint.c });
    editSeqRef.current += 1;
    setLastEditedCell({ r: hint.r, c: hint.c, seq: editSeqRef.current });

    const completed = getCompletedUnits(nextBoard, hint.r, hint.c);
    if (completed.length > 0) flashUnits(completed);

    setGame((prev) => ({
      ...prev,
      board: nextBoard,
      notes: nextNotes,
      hintsUsed: prev.hintsUsed + 1,
      isWon: won,
      gameStartedRecorded: true,
      history: [...prev.history.slice(-149), snapshot],
    }));

    showToast(hint.reason, 'hint', 4400);
    triggerHaptic(settings.haptics, [10, 30, 10]);

    if (won) {
      recordWin(game.difficulty, game.elapsedSeconds);
      setActiveModal('result');
    }
  }, [
    isPaused,
    game,
    selected,
    settings.autoRemoveNotes,
    settings.haptics,
    recordGameStartedIfNeeded,
    recordWin,
    flashUnits,
    showToast,
  ]);

  const handleAutoFillNotes = useCallback(() => {
    if (isPaused || game.isWon || game.isGameOver) return;
    const computed = computeAllCandidates(game.board);
    const unchanged = JSON.stringify(computed) === JSON.stringify(game.notes);
    if (unchanged) {
      showToast('Las notas posibles ya están actualizadas', 'info', 2000);
      return;
    }
    const snapshot = {
      board: cloneBoard(game.board),
      notes: cloneNotes(game.notes),
    };
    setGame((prev) => ({
      ...prev,
      notes: computed,
      history: [...prev.history.slice(-149), snapshot],
    }));
    showToast('Notas rellenadas con los valores posibles', 'info', 2200);
    triggerHaptic(settings.haptics, 12);
  }, [isPaused, game.board, game.notes, game.isWon, game.isGameOver, settings.haptics, showToast]);

  const handleClearNotes = useCallback(() => {
    const snapshot = {
      board: cloneBoard(game.board),
      notes: cloneNotes(game.notes),
    };
    setGame((prev) => ({
      ...prev,
      notes: createEmptyNotes(),
      history: [...prev.history.slice(-149), snapshot],
    }));
    showToast('Notas borradas', 'info', 1800);
    triggerHaptic(settings.haptics, 8);
  }, [game.board, game.notes, settings.haptics, showToast]);

  const handleSettingChange = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleContinueWithoutLimit = useCallback(() => {
    setSettings((prev) => ({ ...prev, mistakeLimit: false }));
    setGame((prev) => ({ ...prev, isGameOver: false }));
    setActiveModal(null);
  }, []);

  // Desktop keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (activeModal) {
        if (e.key === 'Escape') setActiveModal(null);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        handleDigitPress(parseInt(e.key, 10));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        handleErase();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleToggleNotes();
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleAutoFillNotes();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleToggleFastMode();
      } else if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        handleHint();
      } else if (e.key.toLowerCase() === 'z' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleUndo();
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (!game.isWon && !game.isGameOver) setIsPaused((p) => !p);
      } else if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(e.key)
      ) {
        e.preventDefault();
        setSelected((prev) => {
          let { r, c } = prev || { r: 4, c: 4 };
          if (e.key === 'ArrowUp' || e.key === 'w') r = Math.max(0, r - 1);
          if (e.key === 'ArrowDown' || e.key === 's') r = Math.min(8, r + 1);
          if (e.key === 'ArrowLeft' || e.key === 'a') c = Math.max(0, c - 1);
          if (e.key === 'ArrowRight' || e.key === 'd') c = Math.min(8, c + 1);
          return { r, c };
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeModal,
    game.isWon,
    game.isGameOver,
    handleUndo,
    handleDigitPress,
    handleErase,
    handleToggleNotes,
    handleAutoFillNotes,
    handleToggleFastMode,
    handleHint,
  ]);

  const diffMeta = DIFFICULTIES[game.difficulty] || DIFFICULTIES.medium;
  const controlsDisabled = isPaused || game.isWon || game.isGameOver;

  return (
    <div className="app-shell">
      {/* Compact Header */}
      <header className="w-full max-w-[468px] mx-auto flex items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <h1
            className="text-xl sm:text-2xl font-extrabold tracking-tight leading-none"
            style={{ color: 'var(--text-primary)' }}
          >
            Sudoku
          </h1>
          <button
            id="btn-difficulty-menu"
            type="button"
            onClick={() => setActiveModal('new')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-text)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <span>{diffMeta.label}</span>
            <ChevronDownIcon size={14} />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            id="btn-stats"
            type="button"
            aria-label="Estadísticas"
            onClick={() => setActiveModal('stats')}
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <ChartIcon size={18} />
          </button>
          <button
            id="btn-settings"
            type="button"
            aria-label="Ajustes"
            onClick={() => setActiveModal('settings')}
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <SettingsIcon size={18} />
          </button>
          <button
            id="btn-new-game"
            type="button"
            onClick={() => setActiveModal('new')}
            className="px-3 h-9 rounded-xl text-xs font-semibold text-white cursor-pointer active:scale-95 transition-transform"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Nuevo
          </button>
        </div>
      </header>

      {/* Info strip: Mistakes, Hints, Timer + Pause */}
      <div
        className="w-full max-w-[468px] mx-auto flex items-center justify-between px-1 text-xs font-medium"
        style={{ color: 'var(--text-secondary)' }}
      >
        <div className="flex items-center gap-3">
          {settings.errorMode !== 'off' && (
            <span className="tabular-nums">
              Errores:{' '}
              <strong
                style={{
                  color: game.mistakes > 0 ? 'var(--text-error)' : 'var(--text-primary)',
                }}
              >
                {settings.mistakeLimit ? `${game.mistakes}/3` : game.mistakes}
              </strong>
            </span>
          )}
          {game.hintsUsed > 0 && (
            <span className="tabular-nums">
              Pistas: <strong style={{ color: 'var(--text-primary)' }}>{game.hintsUsed}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {settings.showTimer && (
            <span className="tabular-nums font-semibold" style={{ color: 'var(--text-primary)' }}>
              {formatTime(game.elapsedSeconds)}
            </span>
          )}
          {!game.isWon && !game.isGameOver && (
            <button
              id="btn-pause"
              type="button"
              aria-label={isPaused ? 'Continuar partida' : 'Pausar partida'}
              onClick={() => setIsPaused((p) => !p)}
              className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {isPaused ? <PlayIcon size={13} /> : <PauseIcon size={14} />}
            </button>
          )}
        </div>
      </div>

      {/* Main Board */}
      <main className="w-full flex flex-col items-center justify-center relative">
        <Board
          board={game.board}
          initial={game.initial}
          solution={game.solution}
          notes={game.notes}
          selected={selected}
          highlightedDigit={highlightedDigit}
          conflicts={conflicts}
          settings={settings}
          isPaused={isPaused}
          onResume={() => setIsPaused(false)}
          onSelect={handleCellSelect}
          lastEditedCell={lastEditedCell}
          errorShakeCell={errorShakeCell}
          hintCell={hintCell}
          flashingCells={flashingCells}
        />

        {/* Floating hint/status toast at top of viewport so it never overlaps board cells */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="toast-enter fixed left-1/2 -translate-x-1/2 z-40 max-w-[92vw] sm:max-w-[440px] px-3.5 py-2 rounded-full text-xs font-medium shadow-lg text-center pointer-events-none"
            style={{
              top: 'max(10px, env(safe-area-inset-top))',
              backgroundColor:
                toast.tone === 'hint' ? 'var(--bg-modal)' : 'var(--bg-surface-active)',
              color: toast.tone === 'hint' ? 'var(--text-success)' : 'var(--text-primary)',
              border: `1px solid ${
                toast.tone === 'hint' ? 'var(--text-success)' : 'var(--border-subtle)'
              }`,
            }}
          >
            {toast.message}
          </div>
        )}
      </main>

      {/* Controls Footer: Action Bar + Ergonomic 5x2 Keypad */}
      <section className="w-full flex flex-col gap-2 pb-0.5" aria-label="Controles de juego">
        <ActionBar
          canUndo={game.history.length > 0}
          onUndo={handleUndo}
          notesMode={notesMode}
          onToggleNotes={handleToggleNotes}
          onAutoFillNotes={handleAutoFillNotes}
          fastMode={fastMode}
          onToggleFastMode={handleToggleFastMode}
          onHint={handleHint}
          disabled={controlsDisabled}
        />

        <Keypad
          onDigitPress={handleDigitPress}
          onErase={handleErase}
          digitRemaining={digitRemaining}
          activeDigit={lockedDigit}
          fastMode={fastMode}
          notesMode={notesMode}
          showRemaining={settings.showRemaining}
          disabled={controlsDisabled}
        />
      </section>

      {/* Modals */}
      {activeModal === 'new' && (
        <NewGameModal
          currentDifficulty={game.difficulty}
          onStartNew={startNewGame}
          onRestartBoard={restartCurrentBoard}
          onAutoFillNotes={handleAutoFillNotes}
          onClearNotes={handleClearNotes}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onChangeSetting={handleSettingChange}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'stats' && (
        <StatsModal
          stats={stats}
          initialDifficulty={game.difficulty}
          onResetStats={() => setStats(createEmptyStats())}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'result' && (
        <ResultModal
          mode={game.isWon ? 'won' : 'gameover'}
          difficulty={game.difficulty}
          elapsedSeconds={game.elapsedSeconds}
          mistakes={game.mistakes}
          hintsUsed={game.hintsUsed}
          isNewRecord={isNewRecord}
          onPlayAgain={() => startNewGame(game.difficulty)}
          onOpenNewGame={() => setActiveModal('new')}
          onContinueWithoutLimit={handleContinueWithoutLimit}
          onRestartBoard={restartCurrentBoard}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
