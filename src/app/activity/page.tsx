'use client';

import React, { useMemo, useState } from 'react';
import { ActivityHeatmap } from '@/components/activity-heatmap';
import { CourseActivityFilter } from '@/components/course-activity-filter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useActivityRange } from '@/lib/hooks/use-activity';
import { useActivitySettings } from '@/lib/hooks/use-activity-settings';
import { formatHumanDuration, getLocalDateString } from '@/lib/utils';

const WEEKS_TO_SHOW = 53;

export default function ActivityPage() {
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const { settings } = useActivitySettings();

  const { start, end } = useMemo(() => {
    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - WEEKS_TO_SHOW * 7);
    return { start: getLocalDateString(start), end: getLocalDateString(today) };
  }, []);

  const { data: records = [], isLoading } = useActivityRange(start, end, courseIds.length > 0 ? courseIds : undefined);

  const { totalSeconds, activeDays } = useMemo(() => {
    const days = new Set<string>();
    let total = 0;
    for (const record of records) {
      total += record.seconds;
      days.add(record.date);
    }
    return { totalSeconds: total, activeDays: days.size };
  }, [records]);

  return (
    <div className="container py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">My activity</h1>
        <p className="text-muted-foreground">Track when and how much you&apos;ve been learning</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
          <div>
            <CardTitle className="text-base font-semibold">Past 12 months</CardTitle>
            <p className="text-sm text-muted-foreground">
              {formatHumanDuration(totalSeconds)} watched across {activeDays} active day{activeDays === 1 ? '' : 's'}
            </p>
          </div>
          <CourseActivityFilter value={courseIds} onChange={setCourseIds} />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <ActivityHeatmap records={records} settings={settings} weeksToShow={WEEKS_TO_SHOW} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
