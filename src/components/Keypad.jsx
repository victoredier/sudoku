import React from 'react';
import { EraseIcon } from './Icons';

export default function Keypad({
  onDigitPress,
  onErase,
  digitRemaining,
  activeDigit,
  fastMode,
  notesMode,
  showRemaining,
  disabled,
}) {
  const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  return (
    <div
      className="grid grid-cols-5 gap-1.5 sm:gap-2 w-full max-w-[468px] mx-auto"
      role="group"
      aria-label="Teclado numérico"
    >
      {numbers.map((num) => {
        const remaining = digitRemaining[num] ?? 9;
        const isComplete = remaining <= 0;
        const isLocked = fastMode && activeDigit === num;

        return (
          <button
            key={num}
            id={`key-${num}`}
            type="button"
            disabled={disabled}
            onClick={() => onDigitPress(num)}
            aria-label={`Número ${num}${isComplete ? ', completado' : `, quedan ${remaining}`}`}
            aria-pressed={isLocked}
            className="relative flex flex-col items-center justify-center h-[48px] sm:h-[54px] rounded-xl transition-all active:scale-95 outline-none cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: isLocked
                ? 'var(--accent)'
                : isComplete
                  ? 'transparent'
                  : 'var(--bg-surface)',
              color: isLocked
                ? '#ffffff'
                : isComplete
                  ? 'var(--text-muted)'
                  : 'var(--text-primary)',
              border: `1px solid ${
                isLocked
                  ? 'var(--accent)'
                  : isComplete
                    ? 'var(--border-subtle)'
                    : 'var(--border-subtle)'
              }`,
              opacity: isComplete && !isLocked ? 0.42 : 1,
              boxShadow: isComplete && !isLocked ? 'none' : 'var(--shadow-key)',
            }}
          >
            <span
              className={`leading-none tabular-nums ${
                notesMode ? 'text-lg sm:text-xl font-medium' : 'text-xl sm:text-2xl font-semibold'
              }`}
            >
              {num}
            </span>
            {showRemaining && (
              <span
                className="text-[10px] leading-none mt-0.5 tabular-nums font-medium"
                style={{
                  color: isLocked ? 'rgba(255,255,255,0.85)' : 'var(--text-secondary)',
                }}
              >
                {isComplete ? '✓' : remaining}
              </span>
            )}
          </button>
        );
      })}

      <button
        id="key-erase"
        type="button"
        disabled={disabled}
        onClick={onErase}
        aria-label="Borrar celda"
        className="flex flex-col items-center justify-center h-[48px] sm:h-[54px] rounded-xl transition-all active:scale-95 outline-none cursor-pointer disabled:opacity-40"
        style={{
          backgroundColor: 'var(--danger-soft)',
          color: 'var(--text-error)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-key)',
        }}
      >
        <EraseIcon size={20} />
        <span className="text-[10px] leading-none mt-0.5 font-semibold">Borrar</span>
      </button>
    </div>
  );
}
