'use client';

import React from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun, Info, Pencil, Trash2, Check, X, Plus } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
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
import type { Source, Currency } from '@/types';
import packageJson from '../../../package.json';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="container py-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Customize your learning experience
        </p>
      </div>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>
            Customize how OffCourseLearn looks on your device
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="theme">Theme</Label>
              <p className="text-sm text-muted-foreground">
                Select your preferred color scheme
              </p>
            </div>
            <Select value={theme} onValueChange={setTheme}>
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
      </Card>

      {/* Sources */}
      <SourcesCard />

      {/* Currencies */}
      <CurrenciesCard />

      {/* About */}
      <Card>
        <CardHeader>
          <CardTitle>About</CardTitle>
          <CardDescription>
            Information about OffCourseLearn
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div>
              <p className="font-medium">OffCourseLearn</p>
              <p className="text-sm text-muted-foreground">Version {packageJson.version}</p>
            </div>
          </div>

          <Separator />

          <div className="text-sm text-muted-foreground space-y-2">
            <p>
              OffCourseLearn is a personal offline course learning tracker that helps you:
            </p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Organize and track your local course files</li>
              <li>Watch videos with progress tracking</li>
              <li>Take notes and create bookmarks</li>
              <li>Tag and filter courses by topic</li>
            </ul>
          </div>

          <Separator />

          <div className="text-sm text-muted-foreground">
            <p className="font-medium mb-1">Tech Stack:</p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Next.js 16 (App Router)</li>
              <li>PocketBase (SQLite backend)</li>
              <li>Tailwind CSS + shadcn/ui</li>
              <li>TanStack Query</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* PocketBase Status */}
      <Card>
        <CardHeader>
          <CardTitle>PocketBase Connection</CardTitle>
          <CardDescription>
            Backend database status
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PocketBaseStatus />
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Sources Card ──────────────────────────────────────────────────────────────

function SourcesCard() {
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
    <Card>
      <CardHeader>
        <CardTitle>Sources</CardTitle>
        <CardDescription>
          Platforms or sources where courses originate (e.g. Coursera, Udemy)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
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
          <Button
            variant="outline"
            size="sm"
            className="mt-2 gap-1.5"
            onClick={() => setAddingNew(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Source
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Currencies Card ───────────────────────────────────────────────────────────

function CurrenciesCard() {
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
    <Card>
      <CardHeader>
        <CardTitle>Currencies</CardTitle>
        <CardDescription>
          Currencies used for course pricing
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {/* Header row */}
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
      </CardContent>
    </Card>
  );
}

// ─── PocketBase Status ─────────────────────────────────────────────────────────

function PocketBaseStatus() {
  const [status, setStatus] = React.useState<'checking' | 'connected' | 'disconnected'>('checking');

  React.useEffect(() => {
    async function checkStatus() {
      try {
        const configRes = await fetch('/api/config');
        const { pocketbaseUrl } = await configRes.json();
        const response = await fetch(`${pocketbaseUrl}/api/health`);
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
    <div className="flex items-center gap-3">
      <div
        className={`w-3 h-3 rounded-full ${
          status === 'checking'
            ? 'bg-yellow-500 animate-pulse'
            : status === 'connected'
            ? 'bg-green-500'
            : 'bg-red-500'
        }`}
      />
      <span className="text-sm">
        {status === 'checking'
          ? 'Checking connection...'
          : status === 'connected'
          ? 'Connected to PocketBase'
          : 'Not connected - Make sure PocketBase is running'}
      </span>
    </div>
  );
}
