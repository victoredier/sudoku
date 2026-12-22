import React from 'react';
import { UndoIcon, PencilIcon, SparklesIcon, BoltIcon, LightbulbIcon } from './Icons';

export default function ActionBar({
  canUndo,
  onUndo,
  notesMode,
  onToggleNotes,
  onAutoFillNotes,
  fastMode,
  onToggleFastMode,
  onHint,
  disabled,
}) {
  const buttons = [
    {
      id: 'btn-undo',
      label: 'Deshacer',
      ariaLabel: 'Deshacer último movimiento',
      icon: <UndoIcon size={18} />,
      onClick: onUndo,
      active: false,
      isDisabled: disabled || !canUndo,
      badge: null,
    },
    {
      id: 'btn-notes',
      label: 'Notas',
      ariaLabel: 'Alternar modo notas',
      icon: <PencilIcon size={18} />,
      onClick: onToggleNotes,
      active: notesMode,
      isDisabled: disabled,
      badge: notesMode ? 'ON' : null,
    },
    {
      id: 'btn-auto-notes',
      label: 'Autonotas',
      ariaLabel: 'Autollenar notas con los valores posibles',
      icon: <SparklesIcon size={18} />,
      onClick: onAutoFillNotes,
      active: false,
      isDisabled: disabled,
      badge: null,
    },
    {
      id: 'btn-fast-mode',
      label: 'Fijar',
      ariaLabel: 'Alternar modo fijar número',
      icon: <BoltIcon size={18} />,
      onClick: onToggleFastMode,
      active: fastMode,
      isDisabled: disabled,
      badge: fastMode ? 'ON' : null,
    },
    {
      id: 'btn-hint',
      label: 'Pista',
      ariaLabel: 'Obtener pista lógica',
      icon: <LightbulbIcon size={18} />,
      onClick: onHint,
      active: false,
      isDisabled: disabled,
      badge: null,
    },
  ];

  return (
    <div
      className="grid grid-cols-5 gap-1.5 sm:gap-2 w-full max-w-[468px] mx-auto"
      role="toolbar"
      aria-label="Herramientas de juego"
    >
      {buttons.map((btn) => (
        <button
          key={btn.id}
          id={btn.id}
          type="button"
          onClick={btn.onClick}
          disabled={btn.isDisabled}
          aria-label={btn.ariaLabel}
          aria-pressed={btn.active}
          className="relative flex flex-col items-center justify-center gap-0.5 py-2 px-0.5 rounded-xl transition-all active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            backgroundColor: btn.active ? 'var(--accent-soft)' : 'var(--bg-surface)',
            color: btn.active ? 'var(--accent-text)' : 'var(--text-primary)',
            border: `1px solid ${btn.active ? 'var(--accent)' : 'var(--border-subtle)'}`,
            boxShadow: 'var(--shadow-key)',
          }}
        >
          {btn.badge && (
            <span
              className="absolute top-1 right-1 text-[8px] font-bold tracking-wider px-1 rounded"
              style={{
                backgroundColor: 'var(--accent)',
                color: '#ffffff',
              }}
            >
              {btn.badge}
            </span>
          )}
          {btn.icon}
          <span className="text-[10px] sm:text-[11px] font-semibold leading-tight whitespace-nowrap">
            {btn.label}
          </span>
        </button>
      ))}
    </div>
  );
}
