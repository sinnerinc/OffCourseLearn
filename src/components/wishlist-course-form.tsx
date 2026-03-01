'use client';

import React from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TagsCombobox } from '@/components/tags-combobox';
import { SourceCombobox } from '@/components/source-combobox';
import { useCurrencies } from '@/lib/hooks/use-currencies';
import type { Currency } from '@/types';

export interface WishlistCourseFormValue {
  description: string;
  source: string | null;
  originalUrl: string;
  cost: string;
  currency: string | null;
  isFree: boolean;
  notes: string;
  tags: string[];
}

interface WishlistCourseFormProps {
  value: WishlistCourseFormValue;
  onChange: (v: WishlistCourseFormValue) => void;
}

export function WishlistCourseForm({ value, onChange }: WishlistCourseFormProps) {
  const { data: currencies = [] } = useCurrencies();

  const set = <K extends keyof WishlistCourseFormValue>(key: K, val: WishlistCourseFormValue[K]) => {
    onChange({ ...value, [key]: val });
  };

  return (
    <div className="space-y-4">
      {/* Description */}
      <div className="space-y-1.5">
        <Label htmlFor="wl-description">Description</Label>
        <Textarea
          id="wl-description"
          rows={4}
          placeholder="Describe the course… (markdown supported)"
          value={value.description}
          onChange={(e) => set('description', e.target.value)}
        />
      </div>

      {/* Source */}
      <div className="space-y-1.5">
        <Label>Source</Label>
        <SourceCombobox value={value.source} onChange={(v) => set('source', v)} />
      </div>

      {/* Original URL */}
      <div className="space-y-1.5">
        <Label htmlFor="wl-url">Original URL</Label>
        <Input
          id="wl-url"
          type="url"
          placeholder="https://…"
          value={value.originalUrl}
          onChange={(e) => set('originalUrl', e.target.value)}
        />
      </div>

      {/* Cost */}
      <div className="space-y-1.5">
        <Label>Cost</Label>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Checkbox
              id="wl-free"
              checked={value.isFree}
              onCheckedChange={(checked) => set('isFree', !!checked)}
            />
            <label htmlFor="wl-free" className="text-sm cursor-pointer">
              Free
            </label>
          </div>
          <div className="flex gap-2">
            <Input
              type="number"
              min={0}
              step="0.01"
              placeholder="0.00"
              value={value.isFree ? '' : value.cost}
              onChange={(e) => set('cost', e.target.value)}
              className="flex-1"
              disabled={value.isFree}
            />
            <Select
              value={value.isFree ? '' : (value.currency ?? '')}
              onValueChange={(v) => set('currency', v || null)}
              disabled={value.isFree}
            >
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Currency" />
              </SelectTrigger>
              <SelectContent>
                {currencies.map((c: Currency) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.code}{c.symbol ? ` (${c.symbol})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Notes */}
      <div className="space-y-1.5">
        <Label htmlFor="wl-notes">Notes</Label>
        <Textarea
          id="wl-notes"
          rows={4}
          placeholder="Why do you want this course? (markdown supported)"
          value={value.notes}
          onChange={(e) => set('notes', e.target.value)}
        />
      </div>

      {/* Tags */}
      <div className="space-y-1.5">
        <Label>Tags</Label>
        <TagsCombobox value={value.tags} onChange={(v) => set('tags', v)} />
      </div>
    </div>
  );
}

export function emptyWishlistCourseForm(): WishlistCourseFormValue {
  return {
    description: '',
    source: null,
    originalUrl: '',
    cost: '',
    currency: null,
    isFree: false,
    notes: '',
    tags: [],
  };
}
