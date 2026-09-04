'use client';

import React, { useMemo } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn, formatHumanDuration, getLocalDateString, parseLocalDateString } from '@/lib/utils';
import { getActivityBucket, type ActivitySettings } from '@/lib/hooks/use-activity-settings';
import type { Activity } from '@/types';

interface DayActivity {
  totalSeconds: number;
  byCourse: { courseId: string; title: string; seconds: number }[];
}

interface ActivityHeatmapProps {
  records: Activity[];
  settings: ActivitySettings;
  weeksToShow?: number;
  className?: string;
}

const DAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
const BUCKET_CLASSES: Record<0 | 1 | 2 | 3, string> = {
  0: 'bg-muted',
  1: 'bg-green-200 dark:bg-green-950',
  2: 'bg-green-400 dark:bg-green-700',
  3: 'bg-green-600 dark:bg-green-500',
};

function aggregateActivity(records: Activity[]): Map<string, DayActivity> {
  const map = new Map<string, DayActivity>();
  for (const record of records) {
    const courseId = record.course;
    const title = record.expand?.course?.title ?? 'Unknown course';
    const existing = map.get(record.date);
    if (existing) {
      existing.totalSeconds += record.seconds;
      const courseEntry = existing.byCourse.find((c) => c.courseId === courseId);
      if (courseEntry) {
        courseEntry.seconds += record.seconds;
      } else {
        existing.byCourse.push({ courseId, title, seconds: record.seconds });
      }
    } else {
      map.set(record.date, {
        totalSeconds: record.seconds,
        byCourse: [{ courseId, title, seconds: record.seconds }],
      });
    }
  }
  return map;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function buildWeeks(weeksToShow: number): Date[][] {
  const today = parseLocalDateString(getLocalDateString());
  // Align the grid end to the coming Saturday and start `weeksToShow` weeks back on a Sunday,
  // GitHub-style.
  const endOfWeek = addDays(today, 6 - today.getDay());
  const start = addDays(endOfWeek, -(weeksToShow * 7 - 1));

  const weeks: Date[][] = [];
  let cursor = start;
  for (let w = 0; w < weeksToShow; w++) {
    const week: Date[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(cursor);
      cursor = addDays(cursor, 1);
    }
    weeks.push(week);
  }
  return weeks;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function ActivityHeatmap({ records, settings, weeksToShow = 53, className }: ActivityHeatmapProps) {
  const activityByDate = useMemo(() => aggregateActivity(records), [records]);
  const weeks = useMemo(() => buildWeeks(weeksToShow), [weeksToShow]);
  const todayStr = getLocalDateString();

  const monthLabels = useMemo(() => {
    const labels: { weekIndex: number; label: string }[] = [];
    let lastMonth = -1;
    weeks.forEach((week, i) => {
      const month = week[0].getMonth();
      if (month !== lastMonth) {
        labels.push({ weekIndex: i, label: MONTH_NAMES[month] });
        lastMonth = month;
      }
    });
    return labels;
  }, [weeks]);

  return (
    <TooltipProvider delayDuration={100}>
      <div className={cn('overflow-x-auto', className)}>
        <div className="inline-flex flex-col gap-1 min-w-max">
          <div className="flex gap-1 pl-8">
            {weeks.map((week, i) => {
              const label = monthLabels.find((m) => m.weekIndex === i)?.label;
              return (
                <div key={i} className="w-3 text-[10px] text-muted-foreground">
                  {label}
                </div>
              );
            })}
          </div>
          <div className="flex gap-1">
            <div className="flex flex-col gap-1 pr-1">
              {DAY_LABELS.map((label, i) => (
                <div key={i} className="h-3 text-[10px] leading-3 text-muted-foreground">
                  {label}
                </div>
              ))}
            </div>
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1">
                {week.map((date, di) => {
                  const dateStr = getLocalDateString(date);
                  const isFuture = dateStr > todayStr;
                  const day = activityByDate.get(dateStr);
                  const bucket = isFuture ? 0 : getActivityBucket(day?.totalSeconds ?? 0, settings);

                  return (
                    <Tooltip key={di}>
                      <TooltipTrigger asChild>
                        <div
                          className={cn(
                            'h-3 w-3 rounded-sm',
                            isFuture ? 'bg-transparent' : BUCKET_CLASSES[bucket]
                          )}
                        />
                      </TooltipTrigger>
                      {!isFuture && (
                        <TooltipContent>
                          <div className="text-xs space-y-1">
                            <p className="font-medium">
                              {date.toLocaleDateString(undefined, {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </p>
                            {day ? (
                              <>
                                <p>{formatHumanDuration(day.totalSeconds)} watched</p>
                                <ul className="space-y-0.5">
                                  {day.byCourse
                                    .sort((a, b) => b.seconds - a.seconds)
                                    .map((c) => (
                                      <li key={c.courseId} className="text-muted-foreground">
                                        {c.title} — {formatHumanDuration(c.seconds)}
                                      </li>
                                    ))}
                                </ul>
                              </>
                            ) : (
                              <p className="text-muted-foreground">No activity</p>
                            )}
                          </div>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
