import React from 'react';

export default function Keypad({ onInput }) {
  const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  return (
    <div className="grid grid-cols-5 gap-2 w-full max-w-sm mx-auto mt-6 px-4">
      {numbers.map((num) => (
        <button
          key={num}
          onClick={() => onInput(num)}
          className="bg-slate-800 text-slate-200 text-2xl font-semibold py-3 sm:py-4 rounded-xl shadow-md hover:bg-slate-700 active:bg-sky-600 active:scale-95 transition-all outline-none"
        >
          {num}
        </button>
      ))}
      <button
        onClick={() => onInput(0)}
        className="bg-slate-800/80 text-red-400 text-lg font-bold py-3 sm:py-4 rounded-xl shadow-md hover:bg-slate-700 active:bg-red-500/50 active:scale-95 transition-all outline-none flex items-center justify-center gap-1 leading-none"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-delete"><path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z"/><line x1="18" x2="12" y1="9" y2="15"/><line x1="12" x2="18" y1="9" y2="15"/></svg>
      </button>
    </div>
  );
}
