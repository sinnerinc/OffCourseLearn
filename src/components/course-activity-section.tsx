'use client';

import React, { useMemo } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { ActivityHeatmap } from '@/components/activity-heatmap';
import { useCourseActivity } from '@/lib/hooks/use-activity';
import { useActivitySettings } from '@/lib/hooks/use-activity-settings';
import { formatHumanDuration, getLocalDateString } from '@/lib/utils';

const WEEKS_TO_SHOW = 53;

interface CourseActivitySectionProps {
  courseId: string;
}

export function CourseActivitySection({ courseId }: CourseActivitySectionProps) {
  const { settings } = useActivitySettings();

  const { start, end } = useMemo(() => {
    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - WEEKS_TO_SHOW * 7);
    return { start: getLocalDateString(start), end: getLocalDateString(today) };
  }, []);

  const { data: records = [] } = useCourseActivity(courseId, start, end);

  const totalSeconds = useMemo(() => records.reduce((sum, r) => sum + r.seconds, 0), [records]);

  return (
    <Accordion type="single" collapsible className="border rounded-lg px-4">
      <AccordionItem value="activity" className="border-none">
        <AccordionTrigger className="text-base font-semibold hover:no-underline">
          Activity
        </AccordionTrigger>
        <AccordionContent>
          <div className="space-y-3 pb-2">
            <p className="text-sm text-muted-foreground">
              {formatHumanDuration(totalSeconds)} watched in the past 12 months
            </p>
            <ActivityHeatmap records={records} settings={settings} weeksToShow={WEEKS_TO_SHOW} />
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
