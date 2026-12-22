import React from 'react';
import { UndoIcon, PencilIcon, BoltIcon, LightbulbIcon } from './Icons';

export default function ActionBar({
  canUndo,
  onUndo,
  notesMode,
  onToggleNotes,
  fastMode,
  onToggleFastMode,
  onHint,
  disabled,
}) {
  const buttons = [
    {
      id: 'btn-undo',
      label: 'Deshacer',
      icon: <UndoIcon size={19} />,
      onClick: onUndo,
      active: false,
      isDisabled: disabled || !canUndo,
      badge: null,
    },
    {
      id: 'btn-notes',
      label: 'Notas',
      icon: <PencilIcon size={19} />,
      onClick: onToggleNotes,
      active: notesMode,
      isDisabled: disabled,
      badge: notesMode ? 'ON' : null,
    },
    {
      id: 'btn-fast-mode',
      label: 'Fijar',
      icon: <BoltIcon size={19} />,
      onClick: onToggleFastMode,
      active: fastMode,
      isDisabled: disabled,
      badge: fastMode ? 'ON' : null,
    },
    {
      id: 'btn-hint',
      label: 'Pista',
      icon: <LightbulbIcon size={19} />,
      onClick: onHint,
      active: false,
      isDisabled: disabled,
      badge: null,
    },
  ];

  return (
    <div
      className="grid grid-cols-4 gap-2 w-full max-w-[468px] mx-auto"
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
          aria-pressed={btn.active}
          className="relative flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl transition-all active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            backgroundColor: btn.active ? 'var(--accent-soft)' : 'var(--bg-surface)',
            color: btn.active ? 'var(--accent-text)' : 'var(--text-primary)',
            border: `1px solid ${btn.active ? 'var(--accent)' : 'var(--border-subtle)'}`,
            boxShadow: 'var(--shadow-key)',
          }}
        >
          {btn.badge && (
            <span
              className="absolute top-1 right-1.5 text-[9px] font-bold tracking-wider px-1 rounded"
              style={{
                backgroundColor: 'var(--accent)',
                color: '#ffffff',
              }}
            >
              {btn.badge}
            </span>
          )}
          {btn.icon}
          <span className="text-[11px] font-semibold leading-tight">{btn.label}</span>
        </button>
      ))}
    </div>
  );
}
