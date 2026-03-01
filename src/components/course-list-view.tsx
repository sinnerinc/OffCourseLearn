'use client';

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, ChevronUp, ChevronDown, ChevronsUpDown, LayoutGrid, List } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Tag } from '@/types';

// ─── Public types ───────────────────────────────────────────────────────────────

export interface ListRow {
  id: string;
  href: string;
  title: string;
  status: string;
  statusLabel: string;
  statusClassName: string;
  source?: string;
  url?: string;
  cost?: number;
  costDisplay?: string;
  tags: Tag[];
}

export type ViewMode = 'grid' | 'list';

// ─── Status config (exported so pages can reuse it) ─────────────────────────────

export const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  not_started: {
    label: 'Not Started',
    className: 'bg-muted text-muted-foreground',
  },
  in_progress: {
    label: 'In Progress',
    className: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  },
  completed: {
    label: 'Completed',
    className: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  },
  active: {
    label: 'Active',
    className: 'bg-muted text-muted-foreground',
  },
  archived: {
    label: 'Archived',
    className: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
  },
};

export function formatCostDisplay(
  cost?: number,
  currency?: { symbol?: string; code?: string }
): string | undefined {
  if (cost == null) return undefined;
  if (cost === 0) return 'Free';
  if (currency) {
    return currency.symbol
      ? `${cost} ${currency.symbol}`
      : `${cost} ${currency.code}`;
  }
  return String(cost);
}

// ─── Persistent view mode hook ──────────────────────────────────────────────────

const VIEW_MODE_KEY = 'ocl-view-mode';

export function useViewMode(): [ViewMode, (v: ViewMode) => void] {
  const [view, setView] = useState<ViewMode>(() => {
    if (typeof window === 'undefined') return 'grid';
    return (localStorage.getItem(VIEW_MODE_KEY) as ViewMode) ?? 'grid';
  });

  const set = (v: ViewMode) => {
    setView(v);
    localStorage.setItem(VIEW_MODE_KEY, v);
  };

  return [view, set];
}

// ─── View toggle ────────────────────────────────────────────────────────────────

export function ViewToggle({
  view,
  onChange,
}: {
  view: ViewMode;
  onChange: (v: ViewMode) => void;
}) {
  return (
    <div className="flex items-center border rounded-md overflow-hidden shrink-0">
      <Button
        variant="ghost"
        size="icon"
        className={cn('h-9 w-9 rounded-none', view === 'grid' && 'bg-muted')}
        onClick={() => onChange('grid')}
        title="Grid view"
      >
        <LayoutGrid className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className={cn('h-9 w-9 rounded-none border-l', view === 'list' && 'bg-muted')}
        onClick={() => onChange('list')}
        title="List view"
      >
        <List className="h-4 w-4" />
      </Button>
    </div>
  );
}

// ─── Sortable list view ──────────────────────────────────────────────────────────

type SortField = 'title' | 'status' | 'source' | 'url' | 'cost' | 'tags';
type SortDir = 'asc' | 'desc';

function SortIndicator({
  field,
  sortField,
  sortDir,
}: {
  field: SortField;
  sortField: SortField;
  sortDir: SortDir;
}) {
  if (field !== sortField) return <ChevronsUpDown className="h-3.5 w-3.5 opacity-30" />;
  return sortDir === 'asc'
    ? <ChevronUp className="h-3.5 w-3.5" />
    : <ChevronDown className="h-3.5 w-3.5" />;
}

export function CourseListView({ rows }: { rows: ListRow[] }) {
  const router = useRouter();
  const [sortField, setSortField] = useState<SortField>('title');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const sorted = useMemo(() => {
    return [...rows].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'title':
          cmp = a.title.localeCompare(b.title);
          break;
        case 'status':
          cmp = a.statusLabel.localeCompare(b.statusLabel);
          break;
        case 'source':
          cmp = (a.source ?? '').localeCompare(b.source ?? '');
          break;
        case 'url':
          // Has URL sorts first on asc
          cmp = (a.url ? 1 : 0) - (b.url ? 1 : 0);
          break;
        case 'cost': {
          // Undefined cost always sorts to bottom
          const noA = a.cost == null;
          const noB = b.cost == null;
          if (noA && noB) { cmp = 0; break; }
          if (noA) { cmp = 1; break; }
          if (noB) { cmp = -1; break; }
          cmp = a.cost! - b.cost!;
          break;
        }
        case 'tags':
          cmp = (a.tags[0]?.name ?? '').localeCompare(b.tags[0]?.name ?? '');
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, sortField, sortDir]);

  function Th({
    field,
    label,
    className,
  }: {
    field: SortField;
    label: string;
    className?: string;
  }) {
    return (
      <th className={cn('px-3 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wide', className)}>
        <button
          onClick={() => handleSort(field)}
          className="flex items-center gap-1 hover:text-foreground transition-colors whitespace-nowrap"
        >
          {label}
          <SortIndicator field={field} sortField={sortField} sortDir={sortDir} />
        </button>
      </th>
    );
  }

  return (
    <div className="border rounded-lg overflow-auto">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 border-b">
          <tr>
            <Th field="title" label="Title" className="pl-4 min-w-[200px]" />
            <Th field="status" label="Status" />
            <Th field="source" label="Source" />
            <Th field="url" label="URL" />
            <Th field="cost" label="Cost" />
            <Th field="tags" label="Tags" className="pr-4" />
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                No items to display
              </td>
            </tr>
          ) : (
            sorted.map((row) => (
              <tr
                key={row.id}
                className="border-b last:border-0 cursor-pointer hover:bg-muted/40 transition-colors"
                onClick={() => router.push(row.href)}
              >
                {/* Title */}
                <td className="px-3 py-2.5 pl-4 font-medium">
                  <span className="line-clamp-1 max-w-[280px] block">{row.title}</span>
                </td>

                {/* Status */}
                <td className="px-3 py-2.5 whitespace-nowrap">
                  <span
                    className={cn(
                      'inline-flex px-2 py-0.5 rounded text-xs font-medium',
                      row.statusClassName
                    )}
                  >
                    {row.statusLabel}
                  </span>
                </td>

                {/* Source */}
                <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">
                  {row.source ?? <span className="opacity-30">—</span>}
                </td>

                {/* URL */}
                <td className="px-3 py-2.5">
                  {row.url ? (
                    <a
                      href={row.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-muted-foreground hover:text-foreground transition-colors inline-flex"
                      title={row.url}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  ) : (
                    <span className="text-muted-foreground opacity-30">—</span>
                  )}
                </td>

                {/* Cost */}
                <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">
                  {row.costDisplay ?? <span className="opacity-30">—</span>}
                </td>

                {/* Tags */}
                <td className="px-3 py-2.5 pr-4">
                  <div className="flex flex-wrap gap-1">
                    {(Array.isArray(row.tags) ? row.tags : []).slice(0, 3).map((tag) => (
                      <Badge
                        key={tag.id}
                        variant="outline"
                        className="text-xs py-0 h-5"
                        style={{ borderColor: tag.color, color: tag.color }}
                      >
                        {tag.name}
                      </Badge>
                    ))}
                    {(Array.isArray(row.tags) ? row.tags : []).length > 3 && (
                      <Badge variant="outline" className="text-xs py-0 h-5">
                        +{row.tags.length - 3}
                      </Badge>
                    )}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
