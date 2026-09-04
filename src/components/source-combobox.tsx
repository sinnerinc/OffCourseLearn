'use client';

import React, { useState } from 'react';
import { Check, ChevronsUpDown, X, Plus } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSources, useCreateSource } from '@/lib/hooks/use-sources';
import { useScrollLockEscape } from '@/lib/hooks/use-scroll-lock-escape';
import { cn } from '@/lib/utils';
import type { Source } from '@/types';

interface SourceComboboxProps {
  value: string | null;
  onChange: (id: string | null) => void;
}

export function SourceCombobox({ value, onChange }: SourceComboboxProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const { data: sources = [] } = useSources();
  const createSource = useCreateSource();
  const listRef = useScrollLockEscape<HTMLDivElement>();

  const selected = sources.find((s: Source) => s.id === value) ?? null;

  const filtered = sources.filter((s: Source) =>
    s.name.toLowerCase().includes(input.toLowerCase())
  );

  const exactMatch = sources.some(
    (s: Source) => s.name.toLowerCase() === input.trim().toLowerCase()
  );

  const handleSelect = (id: string) => {
    onChange(id === value ? null : id);
    setOpen(false);
    setInput('');
  };

  const handleCreate = async () => {
    const name = input.trim();
    if (!name) return;
    try {
      const source = await createSource.mutateAsync({ name });
      onChange(source.id);
      setOpen(false);
      setInput('');
    } catch {
      // ignore
    }
  };

  // Enter picks the only remaining match, or creates the source when nothing matches.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const name = input.trim();
    if (!name) return;

    const target =
      sources.find((s: Source) => s.name.toLowerCase() === name.toLowerCase()) ??
      (filtered.length === 1 ? filtered[0] : null);

    if (target) {
      onChange(target.id);
      setOpen(false);
      setInput('');
      return;
    }

    if (filtered.length === 0 && !createSource.isPending) void handleCreate();
  };

  return (
    <div className="flex gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className={cn('flex-1 min-w-0 justify-between font-normal', !selected && 'text-muted-foreground')}
            title={selected?.name}
          >
            <span className="truncate">{selected ? selected.name : 'Select source…'}</span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-2" align="start">
          <Input
            placeholder="Search or create source…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            className="mb-2 h-8"
            autoFocus
          />
          <div ref={listRef} className="max-h-48 overflow-y-auto overscroll-contain space-y-0.5">
            {filtered.map((source: Source) => (
              <button
                key={source.id}
                type="button"
                className={cn(
                  'w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-sm hover:bg-muted text-left',
                  value === source.id && 'bg-muted/50'
                )}
                onClick={() => handleSelect(source.id)}
              >
                <span className="flex-1 min-w-0 truncate" title={source.name}>{source.name}</span>
                {value === source.id && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                )}
              </button>
            ))}

            {input.trim() && !exactMatch && (
              <button
                type="button"
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-sm hover:bg-muted text-left text-primary"
                onClick={handleCreate}
                disabled={createSource.isPending}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                Create &quot;{input.trim()}&quot;
              </button>
            )}

            {filtered.length === 0 && !input.trim() && (
              <p className="text-xs text-muted-foreground text-center py-2">
                No sources yet. Type to create one.
              </p>
            )}
          </div>
        </PopoverContent>
      </Popover>

      {selected && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onChange(null)}
          aria-label="Clear source"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
