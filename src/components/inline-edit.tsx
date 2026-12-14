'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * For `onEscapeKeyDown` of a dialog containing InlineEdit fields: Escape then
 * only cancels the edit instead of closing the dialog and losing all changes.
 */
export function keepDialogOpenWhileEditing(event: KeyboardEvent) {
  if (event.target instanceof HTMLElement && event.target.hasAttribute('data-inline-edit')) {
    event.preventDefault();
  }
}

export function InlineEdit({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => { setDraft(value); }, [value]);

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed && trimmed !== value) onChange(trimmed);
    else setDraft(value);
  };

  if (editing) {
    return (
      <input
        data-inline-edit
        className={cn(
          'flex-1 min-w-0 bg-transparent border-b border-primary outline-none text-sm',
          className,
        )}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          if (e.key === 'Escape') { setDraft(value); setEditing(false); }
        }}
        autoFocus
      />
    );
  }

  return (
    <span
      className={cn('flex-1 min-w-0 text-sm cursor-pointer hover:text-primary truncate', className)}
      onClick={() => setEditing(true)}
      title={value}
    >
      {value}
    </span>
  );
}
