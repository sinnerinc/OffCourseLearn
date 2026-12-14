'use client';

import React from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { LessonNumbering, RenameCase, RenameOptions } from '@/lib/rename-scheme';

interface RenameOptionsPanelProps {
  value: RenameOptions;
  onChange: (value: RenameOptions) => void;
}

function OptionCheckbox({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <Label htmlFor={id} className="text-sm font-normal cursor-pointer">
        {label}
      </Label>
    </div>
  );
}

export function RenameOptionsPanel({ value, onChange }: RenameOptionsPanelProps) {
  const set = (changes: Partial<RenameOptions>) => onChange({ ...value, ...changes });
  const isNumbering = value.numberModules || value.numberLessons !== 'none';

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="rename-case">Letter case</Label>
        <Select value={value.letterCase} onValueChange={(v) => set({ letterCase: v as RenameCase })}>
          <SelectTrigger id="rename-case">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="keep">Keep as is</SelectItem>
            <SelectItem value="lower">all lowercase</SelectItem>
            <SelectItem value="upper">ALL UPPERCASE</SelectItem>
            <SelectItem value="pascal">Pascal Case</SelectItem>
            <SelectItem value="sentence">Only first letter uppercase</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2.5">
        <p className="text-sm font-medium leading-none">Convert to spaces</p>
        <OptionCheckbox
          id="rename-underscores"
          label="Underscores ( _ )"
          checked={value.underscoresToSpaces}
          onChange={(v) => set({ underscoresToSpaces: v })}
        />
        <OptionCheckbox
          id="rename-dashes"
          label="Dashes ( - )"
          checked={value.dashesToSpaces}
          onChange={(v) => set({ dashesToSpaces: v })}
        />
      </div>

      <div className="space-y-2.5">
        <p className="text-sm font-medium leading-none">Numbering</p>
        <OptionCheckbox
          id="rename-number-modules"
          label="Number modules"
          checked={value.numberModules}
          onChange={(v) => set({ numberModules: v })}
        />
        <OptionCheckbox
          id="rename-number-lessons"
          label="Number lessons"
          checked={value.numberLessons !== 'none'}
          onChange={(v) => set({ numberLessons: v ? 'perModule' : 'none' })}
        />
        {value.numberLessons !== 'none' && (
          <Select
            value={value.numberLessons}
            onValueChange={(v) => set({ numberLessons: v as LessonNumbering })}
          >
            <SelectTrigger aria-label="Lesson numbering">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="perModule">Restart in each module</SelectItem>
              <SelectItem value="continuous">Continue across modules</SelectItem>
            </SelectContent>
          </Select>
        )}
        {isNumbering && (
          <OptionCheckbox
            id="rename-replace-numbers"
            label="Replace existing numbers"
            checked={value.replaceExistingNumbers}
            onChange={(v) => set({ replaceExistingNumbers: v })}
          />
        )}
      </div>
    </div>
  );
}
