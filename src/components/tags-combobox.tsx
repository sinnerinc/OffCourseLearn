'use client';

import React, { useState } from 'react';
import { Check, X, Plus } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useTags, useCreateTag } from '@/lib/hooks/use-courses';
import { cn } from '@/lib/utils';
import type { Tag } from '@/types';

const TAG_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
];

interface TagsComboboxProps {
  value: string[];
  onChange: (ids: string[]) => void;
}

export function TagsCombobox({ value, onChange }: TagsComboboxProps) {
  const safeValue: string[] = Array.isArray(value)
    ? value
    : typeof value === 'string' && value
      ? [value]
      : [];
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const { data: allTags = [] } = useTags();
  const createTag = useCreateTag();

  const filtered = allTags.filter((t: Tag) =>
    t.name.toLowerCase().includes(input.toLowerCase())
  );

  const exactMatch = allTags.some(
    (t: Tag) => t.name.toLowerCase() === input.trim().toLowerCase()
  );

  const toggle = (id: string) => {
    onChange(safeValue.includes(id) ? safeValue.filter((v) => v !== id) : [...safeValue, id]);
  };

  const handleCreate = async () => {
    const name = input.trim();
    if (!name) return;
    const color = TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)];
    try {
      const tag = await createTag.mutateAsync({ name, color });
      onChange([...safeValue, tag.id]);
      setInput('');
    } catch {
      // ignore
    }
  };

  const selectedTags = allTags.filter((t: Tag) => safeValue.includes(t.id));

  return (
    <div className="space-y-2">
      {selectedTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedTags.map((tag: Tag) => (
            <Badge
              key={tag.id}
              variant="outline"
              style={{ borderColor: tag.color, color: tag.color }}
              className="gap-1"
            >
              {tag.name}
              <button
                type="button"
                onClick={() => toggle(tag.id)}
                className="ml-0.5 hover:opacity-70"
                aria-label={`Remove ${tag.name}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start text-muted-foreground font-normal"
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            {safeValue.length === 0 ? 'Add tags…' : 'Add more tags…'}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-2" align="start">
          <Input
            placeholder="Search or create tag…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="mb-2 h-8"
            autoFocus
          />
          <div className="max-h-48 overflow-y-auto space-y-0.5">
            {filtered.map((tag: Tag) => (
              <button
                key={tag.id}
                type="button"
                className={cn(
                  'w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-sm hover:bg-muted text-left',
                  safeValue.includes(tag.id) && 'bg-muted/50'
                )}
                onClick={() => toggle(tag.id)}
              >
                <div
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: tag.color }}
                />
                <span className="flex-1 truncate">{tag.name}</span>
                {safeValue.includes(tag.id) && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                )}
              </button>
            ))}

            {input.trim() && !exactMatch && (
              <button
                type="button"
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-sm hover:bg-muted text-left text-primary"
                onClick={handleCreate}
                disabled={createTag.isPending}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                Create &quot;{input.trim()}&quot;
              </button>
            )}

            {filtered.length === 0 && !input.trim() && (
              <p className="text-xs text-muted-foreground text-center py-2">
                No tags yet. Type to create one.
              </p>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
