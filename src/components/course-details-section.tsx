'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import { ExternalLink } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import type { Course, Tag } from '@/types';

interface CourseDetailsSectionProps {
  course: Course;
}

function formatCost(course: Course): string | null {
  if (course.cost === 0 || course.cost == null) return 'Free';
  const currency = course.expand?.currency;
  if (currency) {
    return currency.symbol
      ? `${course.cost} ${currency.symbol}`
      : `${course.cost} ${currency.code}`;
  }
  return String(course.cost);
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function CourseDetailsSection({ course }: CourseDetailsSectionProps) {
  const source = course.expand?.source;
  const tags = course.expand?.tags;
  const hasCost = course.cost !== undefined && course.cost !== null;

  const hasAny =
    !!course.description ||
    !!source ||
    !!course.originalUrl ||
    hasCost ||
    (tags && tags.length > 0) ||
    !!course.availableTill;

  if (!hasAny) return null;

  return (
    <Accordion type="single" collapsible className="border rounded-lg px-4">
      <AccordionItem value="details" className="border-none">
        <AccordionTrigger className="text-base font-semibold hover:no-underline">
          Course Details
        </AccordionTrigger>
        <AccordionContent>
          <div className="space-y-4 pb-2">
            {course.description && (
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  Description
                </p>
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown>{course.description}</ReactMarkdown>
                </div>
              </div>
            )}

            {source && (
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  Source
                </p>
                <p className="text-sm">{source.name}</p>
              </div>
            )}

            {course.originalUrl && (
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  Original URL
                </p>
                <a
                  href={course.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline inline-flex items-center gap-1"
                >
                  {course.originalUrl}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}

            {hasCost && (
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  Cost
                </p>
                <p className="text-sm">{formatCost(course)}</p>
              </div>
            )}

            {tags && tags.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  Tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag: Tag) => (
                    <Badge
                      key={tag.id}
                      variant="outline"
                      style={{ borderColor: tag.color, color: tag.color }}
                    >
                      {tag.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {course.availableTill && (
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  Available Till
                </p>
                <p className="text-sm">{formatDate(course.availableTill)}</p>
              </div>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
