import React from 'react';

export default function Board({ board, initial, solution, selected, onSelect }) {
  const isSameBlock = (r1, c1, r2, c2) => {
    return Math.floor(r1 / 3) === Math.floor(r2 / 3) && Math.floor(c1 / 3) === Math.floor(c2 / 3);
  };

  return (
    <div className="w-full h-full border-[3px] border-slate-500 bg-slate-800 rounded-lg overflow-hidden shadow-xl" style={{ touchAction: 'none' }}>
      <div className="grid grid-cols-9 grid-rows-9 w-full h-full bg-slate-700 gap-[1px]">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const isSelected = selected && selected.r === r && selected.c === c;
            const isRelated = selected && !isSelected && (selected.r === r || selected.c === c || isSameBlock(selected.r, selected.c, r, c));
            const isSameNumber = selected && cell !== 0 && board[selected.r][selected.c] === cell && !isSelected;
            const isInitial = initial[r][c] !== 0;
            const isError = !isInitial && cell !== 0 && cell !== solution[r][c];

            let bgClass = 'bg-slate-900';
            if (isSelected) bgClass = 'bg-sky-600/60';
            else if (isSameNumber) bgClass = 'bg-sky-500/40';
            else if (isRelated) bgClass = 'bg-slate-700/80';

            // Thicker borders for the 3x3 blocks
            const borderR = c % 3 === 2 && c !== 8 ? 'border-r-[3px] border-slate-500' : '';
            const borderB = r % 3 === 2 && r !== 8 ? 'border-b-[3px] border-slate-500' : '';

            let textClass = 'text-transparent';
            if (cell !== 0) {
              if (isError) textClass = 'text-red-500 font-bold drop-shadow-md cursor-pointer';
              else if (isInitial) textClass = 'text-slate-100 font-bold';
              else textClass = 'text-sky-300 font-medium text-xl drop-shadow-md';
            }

            return (
              <div
                key={`${r}-${c}`}
                onClick={() => onSelect(r, c)}
                className={`
                  w-full h-full 
                  flex items-center justify-center 
                  text-lg sm:text-2xl lg:text-3xl
                  cursor-pointer transition-colors duration-200 select-none
                  ${bgClass} ${borderR} ${borderB} ${textClass}
                `}
              >
                {cell !== 0 ? cell : ''}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
