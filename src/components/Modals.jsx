import React, { useState } from 'react';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../utils/sudoku';
import { formatTime } from '../utils/storage';
import { CloseIcon, RefreshIcon, SparklesIcon, TrophyIcon } from './Icons';

function ModalFrame({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'var(--bg-backdrop)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="modal-sheet w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-5 pb-[max(20px,env(safe-area-inset-bottom))]"
        style={{
          backgroundColor: 'var(--bg-modal)',
          border: '1px solid var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg cursor-pointer transition-colors"
            style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface)' }}
          >
            <CloseIcon size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function NewGameModal({
  currentDifficulty,
  onStartNew,
  onRestartBoard,
  onAutoFillNotes,
  onClearNotes,
  onClose,
}) {
  return (
    <ModalFrame title="Nueva partida" onClose={onClose}>
      <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
        Todos los tableros garantizan solución única y dificultad calibrada por técnicas lógicas.
      </p>

      <div className="flex flex-col gap-2 mb-4">
        {DIFFICULTY_ORDER.map((diffKey) => {
          const d = DIFFICULTIES[diffKey];
          const isCurrent = diffKey === currentDifficulty;
          return (
            <button
              key={diffKey}
              id={`new-game-${diffKey}`}
              type="button"
              onClick={() => {
                onStartNew(diffKey);
                onClose();
              }}
              className="w-full text-left px-4 py-3 rounded-xl flex items-center justify-between transition-all active:scale-[0.99] cursor-pointer"
              style={{
                backgroundColor: isCurrent ? 'var(--accent-soft)' : 'var(--bg-surface)',
                border: `1px solid ${isCurrent ? 'var(--accent)' : 'var(--border-subtle)'}`,
              }}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">{d.label}</span>
                  {isCurrent && (
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                      style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
                    >
                      Actual
                    </span>
                  )}
                </div>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {d.shortDesc}
                </p>
              </div>
              <span
                className="text-xs font-medium tabular-nums shrink-0 ml-2"
                style={{ color: 'var(--text-muted)' }}
              >
                {d.clueRange[0]}–{d.clueRange[1]} pistas
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="pt-3 flex flex-col gap-2"
        style={{ borderTop: '1px solid var(--border-subtle)' }}
      >
        <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
          Opciones del tablero actual
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            id="btn-restart-current"
            type="button"
            onClick={() => {
              onRestartBoard();
              onClose();
            }}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <RefreshIcon size={15} />
            Reiniciar tablero
          </button>

          <button
            id="btn-autofill-notes"
            type="button"
            onClick={() => {
              onAutoFillNotes();
              onClose();
            }}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <SparklesIcon size={15} />
            Llenar notas
          </button>
        </div>
        <button
          id="btn-clear-notes"
          type="button"
          onClick={() => {
            onClearNotes();
            onClose();
          }}
          className="w-full py-2 rounded-xl text-xs font-medium cursor-pointer"
          style={{
            color: 'var(--text-secondary)',
            backgroundColor: 'transparent',
            border: '1px solid var(--border-subtle)',
          }}
        >
          Limpiar todas las notas
        </button>
      </div>
    </ModalFrame>
  );
}

function ToggleRow({ id, label, desc, checked, onChange }) {
  return (
    <label
      htmlFor={id}
      className="flex items-center justify-between gap-3 py-2.5 cursor-pointer"
    >
      <div className="text-left">
        <div className="text-sm font-medium leading-tight">{label}</div>
        {desc && (
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {desc}
          </div>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer"
        style={{
          backgroundColor: checked ? 'var(--accent)' : 'var(--bg-surface-active)',
        }}
      >
        <span
          className="block w-5 h-5 rounded-full bg-white shadow transition-transform"
          style={{
            transform: checked ? 'translateX(22px)' : 'translateX(2px)',
          }}
        />
      </button>
    </label>
  );
}

export function SettingsModal({ settings, onChangeSetting, onClose }) {
  const themes = [
    { id: 'dark', label: 'Oscuro' },
    { id: 'light', label: 'Claro' },
    { id: 'amoled', label: 'AMOLED' },
  ];

  const errorModes = [
    { id: 'instant', label: 'Instantáneo' },
    { id: 'conflicts', label: 'Conflictos' },
    { id: 'off', label: 'Ninguno' },
  ];

  return (
    <ModalFrame title="Ajustes" onClose={onClose}>
      <div className="space-y-4">
        {/* Theme selector */}
        <div>
          <p className="text-xs font-semibold mb-2 text-left" style={{ color: 'var(--text-secondary)' }}>
            Apariencia
          </p>
          <div className="grid grid-cols-3 gap-2">
            {themes.map((t) => {
              const active = settings.theme === t.id;
              return (
                <button
                  key={t.id}
                  id={`theme-${t.id}`}
                  type="button"
                  onClick={() => onChangeSetting('theme', t.id)}
                  className="py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Error validation mode */}
        <div>
          <p className="text-xs font-semibold mb-2 text-left" style={{ color: 'var(--text-secondary)' }}>
            Comprobación de errores
          </p>
          <div className="grid grid-cols-3 gap-2">
            {errorModes.map((m) => {
              const active = settings.errorMode === m.id;
              return (
                <button
                  key={m.id}
                  id={`error-mode-${m.id}`}
                  type="button"
                  onClick={() => onChangeSetting('errorMode', m.id)}
                  className="py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] mt-1.5 text-left" style={{ color: 'var(--text-secondary)' }}>
            {settings.errorMode === 'instant'
              ? 'Marca en rojo cualquier número que no coincida con la solución.'
              : settings.errorMode === 'conflicts'
                ? 'Solo marca números repetidos en la misma fila, columna o bloque.'
                : 'Sin avisos visuales, como en papel.'}
          </p>
        </div>

        {/* Toggles */}
        <div
          className="divide-y"
          style={{
            borderTop: '1px solid var(--border-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <ToggleRow
            id="toggle-auto-notes"
            label="Auto-limpiar notas"
            desc="Elimina candidatos de la fila, columna y bloque al escribir un número"
            checked={settings.autoRemoveNotes}
            onChange={(v) => onChangeSetting('autoRemoveNotes', v)}
          />
          <ToggleRow
            id="toggle-highlight-peers"
            label="Resaltar fila, columna y bloque"
            checked={settings.highlightPeers}
            onChange={(v) => onChangeSetting('highlightPeers', v)}
          />
          <ToggleRow
            id="toggle-highlight-same"
            label="Resaltar números iguales"
            desc="Incluye las notas que coinciden con el número seleccionado"
            checked={settings.highlightSameNumber}
            onChange={(v) => onChangeSetting('highlightSameNumber', v)}
          />
          <ToggleRow
            id="toggle-mistake-limit"
            label="Modo desafío (límite de 3 errores)"
            desc="Termina la partida al cometer 3 fallos"
            checked={settings.mistakeLimit}
            onChange={(v) => onChangeSetting('mistakeLimit', v)}
          />
          <ToggleRow
            id="toggle-show-timer"
            label="Mostrar temporizador"
            checked={settings.showTimer}
            onChange={(v) => onChangeSetting('showTimer', v)}
          />
          <ToggleRow
            id="toggle-show-remaining"
            label="Contador en teclado"
            desc="Muestra cuántas casillas faltan por cada número"
            checked={settings.showRemaining}
            onChange={(v) => onChangeSetting('showRemaining', v)}
          />
          <ToggleRow
            id="toggle-haptics"
            label="Vibración táctil"
            desc="Respuesta háptica suave en dispositivos compatibles"
            checked={settings.haptics}
            onChange={(v) => onChangeSetting('haptics', v)}
          />
        </div>
      </div>
    </ModalFrame>
  );
}

export function StatsModal({ stats, initialDifficulty, onResetStats, onClose }) {
  const [tab, setTab] = useState(initialDifficulty || 'medium');
  const [confirmReset, setConfirmReset] = useState(false);

  const s = stats[tab] || {
    played: 0,
    won: 0,
    bestTime: null,
    totalTime: 0,
    currentStreak: 0,
    bestStreak: 0,
  };

  const winRate = s.played > 0 ? Math.round((s.won / s.played) * 100) : 0;
  const avgTime = s.won > 0 ? Math.round(s.totalTime / s.won) : null;

  const cards = [
    { label: 'Jugadas', value: s.played },
    { label: 'Ganadas', value: s.won },
    { label: '% Victoria', value: `${winRate}%` },
    { label: 'Mejor tiempo', value: s.bestTime !== null ? formatTime(s.bestTime) : '—' },
    { label: 'Tiempo medio', value: avgTime !== null ? formatTime(avgTime) : '—' },
    { label: 'Racha actual / máx.', value: `${s.currentStreak} / ${s.bestStreak}` },
  ];

  return (
    <ModalFrame title="Estadísticas" onClose={onClose}>
      <div role="tablist" aria-label="Dificultad" className="grid grid-cols-4 gap-1.5 mb-4">
        {DIFFICULTY_ORDER.map((diffKey) => {
          const active = tab === diffKey;
          return (
            <button
              key={diffKey}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(diffKey)}
              className="py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                color: active ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              {DIFFICULTIES[diffKey].label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2.5 mb-5">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-xl p-3 text-left"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              {c.label}
            </div>
            <div className="text-lg font-bold tabular-nums mt-0.5">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="text-xs font-medium px-3 py-1.5 rounded-lg cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            Reiniciar estadísticas
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              ¿Seguro?
            </span>
            <button
              type="button"
              onClick={() => {
                onResetStats();
                setConfirmReset(false);
              }}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer text-white"
              style={{ backgroundColor: 'var(--text-error)' }}
            >
              Sí, borrar
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </ModalFrame>
  );
}

export function ResultModal({
  mode, // 'won' | 'gameover'
  difficulty,
  elapsedSeconds,
  mistakes,
  hintsUsed,
  isNewRecord,
  onPlayAgain,
  onOpenNewGame,
  onContinueWithoutLimit,
  onRestartBoard,
  onClose,
}) {
  const diffLabel = DIFFICULTIES[difficulty]?.label || 'Medio';

  if (mode === 'gameover') {
    return (
      <ModalFrame title="Límite de errores alcanzado" onClose={onClose}>
        <p className="text-sm mb-4 text-left" style={{ color: 'var(--text-secondary)' }}>
          Has cometido 3 errores en esta partida de nivel <strong>{diffLabel}</strong>. Puedes
          continuar sin límite o empezar una nueva partida.
        </p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onContinueWithoutLimit}
            className="w-full py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer active:scale-98"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Seguir jugando (quitar límite)
          </button>
          <button
            type="button"
            onClick={onRestartBoard}
            className="w-full py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            Reiniciar este tablero
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            Nuevo tablero ({diffLabel})
          </button>
        </div>
      </ModalFrame>
    );
  }

  return (
    <ModalFrame title="¡Sudoku completado!" onClose={onClose}>
      <div className="flex flex-col items-center text-center mb-5">
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
          style={{ backgroundColor: 'var(--bg-cell-hint)', color: 'var(--text-success)' }}
        >
          <TrophyIcon size={30} />
        </div>
        {isNewRecord && (
          <span
            className="text-xs font-bold px-2.5 py-1 rounded-full mb-2"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            ¡Nuevo récord personal!
          </span>
        )}
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Nivel <strong>{diffLabel}</strong> resuelto con éxito.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-5">
        <div
          className="rounded-xl p-2.5 text-center"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Tiempo
          </div>
          <div className="text-base font-bold tabular-nums">{formatTime(elapsedSeconds)}</div>
        </div>
        <div
          className="rounded-xl p-2.5 text-center"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Errores
          </div>
          <div className="text-base font-bold tabular-nums">{mistakes}</div>
        </div>
        <div
          className="rounded-xl p-2.5 text-center"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Pistas
          </div>
          <div className="text-base font-bold tabular-nums">{hintsUsed}</div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          id="btn-play-again"
          type="button"
          onClick={onPlayAgain}
          className="w-full py-3 rounded-xl text-sm font-semibold text-white cursor-pointer active:scale-98"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Jugar otro ({diffLabel})
        </button>
        <button
          type="button"
          onClick={onOpenNewGame}
          className="w-full py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          Cambiar dificultad
        </button>
      </div>
    </ModalFrame>
  );
}
