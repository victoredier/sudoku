import React from 'react';
import { PlayIcon } from './Icons';

function isSameBlock(r1, c1, r2, c2) {
  return Math.floor(r1 / 3) === Math.floor(r2 / 3) && Math.floor(c1 / 3) === Math.floor(c2 / 3);
}

export default function Board({
  board,
  initial,
  solution,
  notes,
  selected,
  highlightedDigit,
  conflicts,
  settings,
  isPaused,
  onResume,
  onSelect,
  lastEditedCell,
  errorShakeCell,
  hintCell,
  flashingCells,
}) {
  return (
    <div
      className="board-frame relative rounded-xl overflow-hidden select-none"
      style={{
        border: '2.5px solid var(--border-outer)',
        backgroundColor: 'var(--border-cell)',
        boxShadow: 'var(--shadow-board)',
      }}
    >
      <div
        role="grid"
        aria-label="Tablero de Sudoku 9 por 9"
        className="grid grid-cols-9 grid-rows-9 w-full h-full"
      >
        {board.map((row, r) =>
          row.map((cell, c) => {
            const key = `${r}-${c}`;
            const isSelected = selected && selected.r === r && selected.c === c;
            const isPeer =
              settings.highlightPeers &&
              selected &&
              !isSelected &&
              (selected.r === r || selected.c === c || isSameBlock(selected.r, selected.c, r, c));

            const isSameNumber =
              settings.highlightSameNumber &&
              highlightedDigit > 0 &&
              cell === highlightedDigit &&
              !isSelected;

            const isInitial = initial[r][c] !== 0;

            let isError = false;
            if (cell !== 0 && settings.errorMode === 'instant') {
              isError = !isInitial && cell !== solution[r][c];
            } else if (cell !== 0 && settings.errorMode === 'conflicts') {
              isError = conflicts.has(key);
            }

            const isHinted = hintCell && hintCell.r === r && hintCell.c === c;
            const isFlashing = flashingCells.has(key);
            const isPopping =
              lastEditedCell && lastEditedCell.r === r && lastEditedCell.c === c;
            const isShaking =
              errorShakeCell && errorShakeCell.r === r && errorShakeCell.c === c;

            // Background priority
            let bgColor = 'var(--bg-cell)';
            if (isSelected) bgColor = 'var(--bg-cell-selected)';
            else if (isHinted) bgColor = 'var(--bg-cell-hint)';
            else if (isError) bgColor = 'var(--bg-cell-error)';
            else if (isSameNumber) bgColor = 'var(--bg-cell-same)';
            else if (isPeer) bgColor = 'var(--bg-cell-peer)';

            // Text color priority
            let textColor = 'var(--text-user)';
            if (isError) textColor = 'var(--text-error)';
            else if (isInitial) textColor = 'var(--text-initial)';

            // Crisp cell & 3x3 block borders
            const borderRight =
              c === 8
                ? 'none'
                : c % 3 === 2
                  ? '2px solid var(--border-block)'
                  : '1px solid var(--border-cell)';
            const borderBottom =
              r === 8
                ? 'none'
                : r % 3 === 2
                  ? '2px solid var(--border-block)'
                  : '1px solid var(--border-cell)';

            const cellNotes = notes?.[r]?.[c] || [];

            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                id={`cell-${r}-${c}`}
                aria-label={`Fila ${r + 1}, columna ${c + 1}${
                  cell !== 0
                    ? `, valor ${cell}`
                    : cellNotes.length > 0
                      ? `, notas ${cellNotes.join(', ')}`
                      : ', vacía'
                }`}
                onClick={() => onSelect(r, c)}
                className={`relative w-full h-full flex items-center justify-center p-0 m-0 outline-none transition-colors duration-100 cursor-pointer ${
                  isFlashing ? 'sudoku-unit-flash' : ''
                }`}
                style={{
                  backgroundColor: bgColor,
                  borderRight,
                  borderBottom,
                  boxShadow: isSelected
                    ? 'inset 0 0 0 2px var(--accent)'
                    : isHinted
                      ? 'inset 0 0 0 2px var(--text-success)'
                      : 'none',
                }}
              >
                {cell !== 0 ? (
                  <span
                    key={isPopping ? `pop-${lastEditedCell.seq}` : isShaking ? `err-${errorShakeCell.seq}` : 'val'}
                    className={`leading-none tabular-nums ${
                      isInitial ? 'font-bold' : 'font-semibold'
                    } ${isShaking ? 'sudoku-cell-shake' : isPopping ? 'sudoku-cell-pop' : ''}`}
                    style={{
                      color: textColor,
                      fontSize: 'clamp(1.1rem, 5.1vw, 1.75rem)',
                    }}
                  >
                    {cell}
                  </span>
                ) : cellNotes.length > 0 ? (
                  <div className="grid grid-cols-3 grid-rows-3 w-full h-full p-[2px] pointer-events-none">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                      const hasNote = cellNotes.includes(n);
                      const isMatch =
                        hasNote &&
                        settings.highlightSameNumber &&
                        highlightedDigit === n;
                      return (
                        <span
                          key={n}
                          className="flex items-center justify-center leading-none tabular-nums"
                          style={{
                            fontSize: 'clamp(0.5rem, 2.05vw, 0.7rem)',
                            fontWeight: isMatch ? 800 : 600,
                            color: isMatch ? 'var(--text-note-match)' : 'var(--text-note)',
                            backgroundColor: isMatch ? 'var(--accent-soft)' : 'transparent',
                            borderRadius: '2px',
                          }}
                        >
                          {hasNote ? n : ''}
                        </span>
                      );
                    })}
                  </div>
                ) : null}
              </button>
            );
          })
        )}
      </div>

      {/* Pause curtain hides board numbers while paused */}
      {isPaused && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 backdrop-blur-md"
          style={{ backgroundColor: 'var(--bg-backdrop)' }}
        >
          <p className="text-base font-semibold tracking-wide" style={{ color: 'var(--text-primary)' }}>
            Partida en pausa
          </p>
          <button
            id="btn-resume-board"
            type="button"
            onClick={onResume}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm text-white shadow-lg active:scale-95 transition-transform cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <PlayIcon size={16} />
            Continuar
          </button>
        </div>
      )}
    </div>
  );
}
