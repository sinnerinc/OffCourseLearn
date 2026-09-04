'use client';

import React from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun, Pencil, Trash2, Check, X, Plus } from 'lucide-react';
import { logger, setClientLogLevel, getLogLevel, type LogLevel } from '@/lib/logger';
import { CardContent, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useWatchSettings, useActivitySettings } from '@/lib/hooks';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  useSources,
  useCreateSource,
  useUpdateSource,
  useDeleteSource,
} from '@/lib/hooks/use-sources';
import {
  useCurrencies,
  useCreateCurrency,
  useUpdateCurrency,
  useDeleteCurrency,
} from '@/lib/hooks/use-currencies';
import { useTags, useCreateTag, useUpdateTag, useDeleteTag } from '@/lib/hooks';
import type { Source, Currency, Tag } from '@/types';

const ALL_SECTIONS = ['appearance', 'watching', 'activity', 'sources', 'tags', 'currencies', 'developer'];

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [openSections, setOpenSections] = React.useState<string[]>([]);

  const allOpen = openSections.length === ALL_SECTIONS.length;

  return (
    <div className="container py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Customize your learning experience</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpenSections(allOpen ? [] : ALL_SECTIONS)}
        >
          {allOpen ? 'Collapse all' : 'Expand all'}
        </Button>
      </div>

      <Accordion type="multiple" value={openSections} onValueChange={setOpenSections} className="space-y-3">
        {/* Appearance */}
        <AccordionItem value="appearance" className="border rounded-lg overflow-hidden">
          <AccordionTrigger className="px-6 py-4 hover:no-underline hover:bg-muted/30 transition-colors">
            <div className="text-left">
              <p className="font-semibold">Appearance</p>
              <CardDescription>Customize how OffCourseLearn looks on your device</CardDescription>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <CardContent className="pt-2 pb-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="theme">Theme</Label>
                  <p className="text-sm text-muted-foreground">Select your preferred colour scheme</p>
                </div>
                <Select value={theme} onValueChange={(value) => { setTheme(value); logger.info('SETTINGS', `Theme changed to: ${value}`); }}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select theme" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">
                      <div className="flex items-center gap-2">
                        <Sun className="h-4 w-4" />
                        Light
                      </div>
                    </SelectItem>
                    <SelectItem value="dark">
                      <div className="flex items-center gap-2">
                        <Moon className="h-4 w-4" />
                        Dark
                      </div>
                    </SelectItem>
                    <SelectItem value="system">
                      <div className="flex items-center gap-2">
                        <Monitor className="h-4 w-4" />
                        System
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </AccordionContent>
        </AccordionItem>

        {/* Playback */}
        <AccordionItem value="watching" className="border rounded-lg overflow-hidden">
          <AccordionTrigger className="px-6 py-4 hover:no-underline hover:bg-muted/30 transition-colors">
            <div className="text-left">
              <p className="font-semibold">Playback</p>
              <CardDescription>Configure playback behaviour when watching lessons</CardDescription>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <CardContent className="pt-2 pb-4">
              <WatchingSection />
            </CardContent>
          </AccordionContent>
        </AccordionItem>

        {/* Activity */}
        <AccordionItem value="activity" className="border rounded-lg overflow-hidden">
          <AccordionTrigger className="px-6 py-4 hover:no-underline hover:bg-muted/30 transition-colors">
            <div className="text-left">
              <p className="font-semibold">Activity Tracker</p>
              <CardDescription>Configure the colour thresholds for the activity heatmap</CardDescription>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <CardContent className="pt-2 pb-4">
              <ActivitySection />
            </CardContent>
          </AccordionContent>
        </AccordionItem>

        {/* Sources */}
        <AccordionItem value="sources" className="border rounded-lg overflow-hidden">
          <AccordionTrigger className="px-6 py-4 hover:no-underline hover:bg-muted/30 transition-colors">
            <div className="text-left">
              <p className="font-semibold">Sources</p>
              <CardDescription>Platforms or sources where courses originate (e.g. Coursera, Udemy)</CardDescription>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <CardContent className="pt-2 pb-4">
              <SourcesSection />
            </CardContent>
          </AccordionContent>
        </AccordionItem>

        {/* Tags */}
        <AccordionItem value="tags" className="border rounded-lg overflow-hidden">
          <AccordionTrigger className="px-6 py-4 hover:no-underline hover:bg-muted/30 transition-colors">
            <div className="text-left">
              <p className="font-semibold">Tags</p>
              <CardDescription>Custom labels for organising your courses by topic or category</CardDescription>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <CardContent className="pt-2 pb-4">
              <TagsSection />
            </CardContent>
          </AccordionContent>
        </AccordionItem>

        {/* Currencies */}
        <AccordionItem value="currencies" className="border rounded-lg overflow-hidden">
          <AccordionTrigger className="px-6 py-4 hover:no-underline hover:bg-muted/30 transition-colors">
            <div className="text-left">
              <p className="font-semibold">Currencies</p>
              <CardDescription>Currencies used for course pricing</CardDescription>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <CardContent className="pt-2 pb-4">
              <CurrenciesSection />
            </CardContent>
          </AccordionContent>
        </AccordionItem>

        {/* Developer */}
        <AccordionItem value="developer" className="border rounded-lg overflow-hidden">
          <AccordionTrigger className="px-6 py-4 hover:no-underline hover:bg-muted/30 transition-colors">
            <div className="text-left">
              <p className="font-semibold">Developer</p>
              <CardDescription>Logging and diagnostic options</CardDescription>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <CardContent className="pt-2 pb-4">
              <DeveloperSection />
            </CardContent>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {/* PocketBase Connection */}
      <div className="border rounded-lg overflow-hidden">
        <div className="px-6 py-4">
          <p className="font-semibold">PocketBase Connection</p>
          <p className="text-sm text-muted-foreground">Backend database status</p>
        </div>
        <CardContent className="pt-0 pb-4">
          <PocketBaseStatus />
        </CardContent>
      </div>
    </div>
  );
}

// ─── Watching Section ───────────────────────────────────────────────────────────

function WatchingSection() {
  const { settings, setAutoMarkWatched, setAutoPlayNext, setSkipSeconds, setPauseOnBookmark } = useWatchSettings();

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <Checkbox
          id="autoMarkWatched"
          checked={settings.autoMarkWatched}
          onCheckedChange={(checked) => setAutoMarkWatched(!!checked)}
          className="mt-0.5"
        />
        <div>
          <Label htmlFor="autoMarkWatched" className="cursor-pointer">Automatically mark as watched</Label>
          <p className="text-sm text-muted-foreground">Mark a lesson as complete when you watch it to the end</p>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <Checkbox
          id="autoPlayNext"
          checked={settings.autoPlayNext}
          onCheckedChange={(checked) => setAutoPlayNext(!!checked)}
          className="mt-0.5"
        />
        <div>
          <Label htmlFor="autoPlayNext" className="cursor-pointer">Auto-play next lesson</Label>
          <p className="text-sm text-muted-foreground">Automatically advance to the next lesson when the current one ends</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <Label htmlFor="skipSeconds" className="cursor-pointer">Skip forward / backward</Label>
          <p className="text-sm text-muted-foreground">Seconds to skip when using skip buttons or double-tap</p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            id="skipSeconds"
            type="number"
            min={1}
            max={120}
            value={settings.skipSeconds}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v)) setSkipSeconds(v);
            }}
            className="w-20 text-right"
          />
          <span className="text-sm text-muted-foreground">s</span>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <Checkbox
          id="pauseOnBookmark"
          checked={settings.pauseOnBookmark}
          onCheckedChange={(checked) => setPauseOnBookmark(!!checked)}
          className="mt-0.5"
        />
        <div>
          <Label htmlFor="pauseOnBookmark" className="cursor-pointer">Pause when adding a bookmark</Label>
          <p className="text-sm text-muted-foreground">Automatically pause playback when the add-bookmark dialog opens, and resume when it closes</p>
        </div>
      </div>
    </div>
  );
}

// ─── Activity Section ───────────────────────────────────────────────────────────

function ActivitySection() {
  const { settings, setLightMaxMinutes, setMediumMaxMinutes } = useActivitySettings();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <Label htmlFor="lightMaxMinutes" className="cursor-pointer">Light green under</Label>
          <p className="text-sm text-muted-foreground">Days below this many minutes show as light green</p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            id="lightMaxMinutes"
            type="number"
            min={1}
            max={settings.mediumMaxMinutes}
            value={settings.lightMaxMinutes}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v)) setLightMaxMinutes(v);
            }}
            className="w-20 text-right"
          />
          <span className="text-sm text-muted-foreground">min</span>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <Label htmlFor="mediumMaxMinutes" className="cursor-pointer">Dark green at or above</Label>
          <p className="text-sm text-muted-foreground">Days at or above this many minutes show as dark green (medium green in between)</p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            id="mediumMaxMinutes"
            type="number"
            min={settings.lightMaxMinutes}
            value={settings.mediumMaxMinutes}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v)) setMediumMaxMinutes(v);
            }}
            className="w-20 text-right"
          />
          <span className="text-sm text-muted-foreground">min</span>
        </div>
      </div>
    </div>
  );
}

// ─── Sources Section ────────────────────────────────────────────────────────────

function SourcesSection() {
  const { data: sources = [] } = useSources();
  const createSource = useCreateSource();
  const updateSource = useUpdateSource();
  const deleteSource = useDeleteSource();

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState('');
  const [addingNew, setAddingNew] = React.useState(false);
  const [newName, setNewName] = React.useState('');

  const startEdit = (source: Source) => {
    setEditingId(source.id);
    setEditName(source.name);
  };

  const commitEdit = async () => {
    if (!editingId || !editName.trim()) return;
    await updateSource.mutateAsync({ sourceId: editingId, data: { name: editName.trim() } });
    setEditingId(null);
  };

  const cancelEdit = () => setEditingId(null);

  const commitAdd = async () => {
    if (!newName.trim()) return;
    await createSource.mutateAsync({ name: newName.trim() });
    setNewName('');
    setAddingNew(false);
  };

  return (
    <div className="space-y-2">
      {sources.map((source: Source) => (
        <div key={source.id} className="flex items-center gap-2">
          {editingId === source.id ? (
            <>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="flex-1 h-8"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEdit();
                  if (e.key === 'Escape') cancelEdit();
                }}
                autoFocus
              />
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={commitEdit}>
                <Check className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={cancelEdit}>
                <X className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <span className="flex-1 text-sm">{source.name}</span>
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(source)}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => deleteSource.mutateAsync(source.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      ))}

      {addingNew ? (
        <div className="flex items-center gap-2 pt-1">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Source name…"
            className="flex-1 h-8"
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitAdd();
              if (e.key === 'Escape') { setAddingNew(false); setNewName(''); }
            }}
            autoFocus
          />
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={commitAdd}>
            <Check className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setAddingNew(false); setNewName(''); }}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <Button variant="outline" size="sm" className="mt-2 gap-1.5" onClick={() => setAddingNew(true)}>
          <Plus className="h-3.5 w-3.5" />
          Add Source
        </Button>
      )}
    </div>
  );
}

// ─── Tags Section ───────────────────────────────────────────────────────────────

const TAG_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899',
];

function TagsSection() {
  const { data: tags = [] } = useTags();
  const createTag = useCreateTag();
  const updateTag = useUpdateTag();
  const deleteTag = useDeleteTag();

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState('');
  const [editColor, setEditColor] = React.useState(TAG_COLORS[0]);
  const [addingNew, setAddingNew] = React.useState(false);
  const [newName, setNewName] = React.useState('');
  const [newColor, setNewColor] = React.useState(TAG_COLORS[0]);

  const startEdit = (tag: Tag) => {
    setEditingId(tag.id);
    setEditName(tag.name);
    setEditColor(tag.color);
  };

  const commitEdit = async () => {
    if (!editingId || !editName.trim()) return;
    await updateTag.mutateAsync({ tagId: editingId, data: { name: editName.trim(), color: editColor } });
    setEditingId(null);
  };

  const cancelEdit = () => setEditingId(null);

  const commitAdd = async () => {
    if (!newName.trim()) return;
    await createTag.mutateAsync({ name: newName.trim(), color: newColor });
    setNewName('');
    setNewColor(TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)]);
    setAddingNew(false);
  };

  return (
    <div className="space-y-2">
      {tags.map((tag: Tag) => (
        <div key={tag.id} className="flex items-center gap-2">
          {editingId === tag.id ? (
            <>
              <input
                type="color"
                value={editColor}
                onChange={(e) => setEditColor(e.target.value)}
                className="h-8 w-8 rounded cursor-pointer border border-input p-0.5 shrink-0"
                title="Pick colour"
              />
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="flex-1 h-8"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEdit();
                  if (e.key === 'Escape') cancelEdit();
                }}
                autoFocus
              />
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={commitEdit}>
                <Check className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={cancelEdit}>
                <X className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: tag.color }} />
              <span className="flex-1 text-sm">{tag.name}</span>
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(tag)}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => deleteTag.mutateAsync(tag.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      ))}

      {addingNew ? (
        <div className="flex items-center gap-2 pt-1">
          <input
            type="color"
            value={newColor}
            onChange={(e) => setNewColor(e.target.value)}
            className="h-8 w-8 rounded cursor-pointer border border-input p-0.5 shrink-0"
            title="Pick colour"
          />
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Tag name…"
            className="flex-1 h-8"
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitAdd();
              if (e.key === 'Escape') { setAddingNew(false); setNewName(''); }
            }}
            autoFocus
          />
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={commitAdd}>
            <Check className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setAddingNew(false); setNewName(''); }}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <Button variant="outline" size="sm" className="mt-2 gap-1.5" onClick={() => setAddingNew(true)}>
          <Plus className="h-3.5 w-3.5" />
          Add Tag
        </Button>
      )}
    </div>
  );
}

// ─── Currencies Section ─────────────────────────────────────────────────────────

function CurrenciesSection() {
  const { data: currencies = [] } = useCurrencies();
  const createCurrency = useCreateCurrency();
  const updateCurrency = useUpdateCurrency();
  const deleteCurrency = useDeleteCurrency();

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editCode, setEditCode] = React.useState('');
  const [editSymbol, setEditSymbol] = React.useState('');
  const [editName, setEditName] = React.useState('');
  const [addingNew, setAddingNew] = React.useState(false);
  const [newCode, setNewCode] = React.useState('');
  const [newSymbol, setNewSymbol] = React.useState('');
  const [newName, setNewName] = React.useState('');

  const startEdit = (c: Currency) => {
    setEditingId(c.id);
    setEditCode(c.code);
    setEditSymbol(c.symbol ?? '');
    setEditName(c.name ?? '');
  };

  const commitEdit = async () => {
    if (!editingId || !editCode.trim()) return;
    await updateCurrency.mutateAsync({
      currencyId: editingId,
      data: { code: editCode.trim(), symbol: editSymbol.trim() || undefined, name: editName.trim() || undefined },
    });
    setEditingId(null);
  };

  const cancelEdit = () => setEditingId(null);

  const commitAdd = async () => {
    if (!newCode.trim()) return;
    await createCurrency.mutateAsync({
      code: newCode.trim(),
      symbol: newSymbol.trim() || undefined,
      name: newName.trim() || undefined,
    });
    setNewCode(''); setNewSymbol(''); setNewName('');
    setAddingNew(false);
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[80px_60px_1fr_auto] gap-2 text-xs font-medium text-muted-foreground px-1">
        <span>Code</span>
        <span>Symbol</span>
        <span>Name</span>
        <span className="w-16" />
      </div>

      {currencies.map((c: Currency) => (
        <div key={c.id} className="grid grid-cols-[80px_60px_1fr_auto] gap-2 items-center">
          {editingId === c.id ? (
            <>
              <Input
                value={editCode}
                onChange={(e) => setEditCode(e.target.value)}
                className="h-8"
                autoFocus
                onKeyDown={(e) => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') cancelEdit(); }}
              />
              <Input value={editSymbol} onChange={(e) => setEditSymbol(e.target.value)} className="h-8" />
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="h-8" />
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={commitEdit}><Check className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={cancelEdit}><X className="h-4 w-4" /></Button>
              </div>
            </>
          ) : (
            <>
              <span className="text-sm font-mono">{c.code}</span>
              <span className="text-sm text-muted-foreground">{c.symbol}</span>
              <span className="text-sm">{c.name}</span>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(c)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive hover:text-destructive"
                  onClick={() => deleteCurrency.mutateAsync(c.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </>
          )}
        </div>
      ))}

      {addingNew ? (
        <div className="grid grid-cols-[80px_60px_1fr_auto] gap-2 items-center pt-1">
          <Input
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="USD"
            className="h-8"
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') commitAdd(); if (e.key === 'Escape') { setAddingNew(false); } }}
          />
          <Input value={newSymbol} onChange={(e) => setNewSymbol(e.target.value)} placeholder="$" className="h-8" />
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="US Dollar" className="h-8" />
          <div className="flex gap-1">
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={commitAdd}><Check className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setAddingNew(false); }}><X className="h-4 w-4" /></Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" size="sm" className="mt-2 gap-1.5" onClick={() => setAddingNew(true)}>
          <Plus className="h-3.5 w-3.5" />
          Add Currency
        </Button>
      )}
    </div>
  );
}

// ─── Developer Section ──────────────────────────────────────────────────────────

const LOG_LEVEL_OPTIONS: { value: LogLevel; label: string; description: string }[] = [
  { value: 'debug', label: 'Debug', description: 'Verbose — includes progress saves and all internal events' },
  { value: 'info',  label: 'Info',  description: 'Standard — course events, lesson completions, settings changes' },
  { value: 'warn',  label: 'Warn',  description: 'Warnings and errors only' },
  { value: 'error', label: 'Error', description: 'Errors only' },
];

function DeveloperSection() {
  const [level, setLevel] = React.useState<LogLevel>(() => getLogLevel());

  const handleChange = (value: LogLevel) => {
    setLevel(value);
    setClientLogLevel(value);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <Label htmlFor="logLevel">Log level</Label>
          <p className="text-sm text-muted-foreground">
            Controls verbosity of browser console output. Server-side log level is set via the{' '}
            <code className="text-xs bg-muted px-1 py-0.5 rounded">LOG_LEVEL</code> environment variable.
          </p>
        </div>
        <Select value={level} onValueChange={(v) => handleChange(v as LogLevel)}>
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LOG_LEVEL_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="text-xs text-muted-foreground">
        {LOG_LEVEL_OPTIONS.find((o) => o.value === level)?.description}
      </p>
    </div>
  );
}

// ─── PocketBase Status ──────────────────────────────────────────────────────────

function PocketBaseStatus() {
  const [status, setStatus] = React.useState<'checking' | 'connected' | 'disconnected'>('checking');
  const [pocketbaseUrl, setPocketbaseUrl] = React.useState<string>('');

  React.useEffect(() => {
    async function checkStatus() {
      try {
        const configRes = await fetch('/api/config');
        const config = await configRes.json();
        setPocketbaseUrl(config.pocketbaseUrl);
        const response = await fetch(`${config.pocketbaseUrl}/api/health`);
        setStatus(response.ok ? 'connected' : 'disconnected');
      } catch {
        setStatus('disconnected');
      }
    }

    checkStatus();
    const interval = setInterval(checkStatus, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-3">
      {pocketbaseUrl && (
        <div className="text-sm">
          <span className="text-muted-foreground">URL: </span>
          <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{pocketbaseUrl}</code>
        </div>
      )}
      <div className="flex items-center gap-3">
        <div
          className={`w-3 h-3 rounded-full shrink-0 ${
            status === 'checking'
              ? 'bg-yellow-500 animate-pulse'
              : status === 'connected'
              ? 'bg-green-500'
              : 'bg-red-500'
          }`}
        />
        <span className="text-sm">
          {status === 'checking'
            ? 'Checking connection…'
            : status === 'connected'
            ? 'Connected to PocketBase'
            : 'Not connected — make sure PocketBase is running'}
        </span>
      </div>
    </div>
  );
}
