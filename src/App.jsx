import React, { useState, useEffect, useCallback } from 'react';
import Board from './components/Board';
import Keypad from './components/Keypad';
import { generateSudoku, checkWin } from './utils/sudoku';

export default function App() {
  const [board, setBoard] = useState(null);
  const [initial, setInitial] = useState(null);
  const [solution, setSolution] = useState(null);
  const [selected, setSelected] = useState(null); // {r, c}
  const [difficulty, setDifficulty] = useState('medium');
  const [isWon, setIsWon] = useState(false);

  // Load from localStorage or start new game
  useEffect(() => {
    const saved = localStorage.getItem('sudoku-state');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setBoard(parsed.board);
        setInitial(parsed.initial);
        setSolution(parsed.solution);
        setDifficulty(parsed.difficulty || 'medium');
        setIsWon(false);
      } catch (e) {
        startNewGame(difficulty);
      }
    } else {
      startNewGame(difficulty);
    }
  }, []);

  // Save to localStorage
  useEffect(() => {
    if (board && initial && solution) {
      localStorage.setItem('sudoku-state', JSON.stringify({ board, initial, solution, difficulty }));
      if (checkWin(board, solution)) {
        setIsWon(true);
      }
    }
  }, [board, initial, solution, difficulty]);

  const startNewGame = (diff = difficulty) => {
    const game = generateSudoku(diff);
    setBoard(game.current);
    setInitial(game.initial);
    setSolution(game.solution);
    setDifficulty(diff);
    setSelected(null);
    setIsWon(false);
  };

  const handleInput = useCallback((num) => {
    if (!selected || isWon) return;
    const { r, c } = selected;
    if (initial[r][c] !== 0) return; // Cannot edit initial numbers

    setBoard((prevBoard) => {
      const newBoard = prevBoard.map(row => [...row]);
      newBoard[r][c] = num;
      return newBoard;
    });
  }, [selected, initial, isWon]);

  // Keyboard support
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key >= '1' && e.key <= '9') {
        handleInput(parseInt(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        handleInput(0);
      } else if (e.key.startsWith('Arrow') && selected) {
        e.preventDefault();
        let { r, c } = selected;
        if (e.key === 'ArrowUp') r = Math.max(0, r - 1);
        if (e.key === 'ArrowDown') r = Math.min(8, r + 1);
        if (e.key === 'ArrowLeft') c = Math.max(0, c - 1);
        if (e.key === 'ArrowRight') c = Math.min(8, c + 1);
        setSelected({ r, c });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleInput, selected]);

  if (!board) return null;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center py-8 px-4 font-sans max-w-lg mx-auto">
      <header className="w-full flex justify-between items-center mb-6 px-2">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-sky-400 to-sky-600 bg-clip-text text-transparent drop-shadow-sm">
          Sudoku
        </h1>
        <div className="flex gap-2">
          <select 
            value={difficulty}
            onChange={(e) => startNewGame(e.target.value)}
            className="bg-slate-800 text-sm font-medium border border-slate-700 rounded-lg px-3 py-1.5 outline-none focus:border-sky-500 transition-colors"
          >
            <option value="easy">Fácil</option>
            <option value="medium">Medio</option>
            <option value="hard">Difícil</option>
          </select>
          <button 
            onClick={() => startNewGame()}
            className="bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold py-1.5 px-3 rounded-lg shadow-md transition-all active:scale-95"
          >
            Nuevo
          </button>
        </div>
      </header>

      {isWon && (
        <div className="mb-6 animate-pulse w-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 py-3 rounded-xl flex items-center justify-center font-bold text-lg shadow-[0_0_15px_rgba(16,185,129,0.3)]">
          ¡Felicidades, ganaste!
        </div>
      )}

      <main className="w-full flex-grow flex flex-col items-center">
        <div className="w-full aspect-square max-w-[500px]">
          <Board
            board={board}
            initial={initial}
            solution={solution}
            selected={selected}
            onSelect={(r, c) => setSelected({ r, c })}
          />
        </div>
        
        <div className="w-full mt-4 flex-grow flex flex-col justify-end pb-8">
          <Keypad onInput={handleInput} board={board} />
        </div>
      </main>
    </div>
  );
}
