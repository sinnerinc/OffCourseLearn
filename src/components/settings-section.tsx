'use client';

import React from 'react';
import { CardContent, CardDescription } from '@/components/ui/card';
import { AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

// One collapsible section on the Administration / Profile settings pages.
export function SettingsSection({
  value,
  title,
  description,
  children,
}: {
  value: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <AccordionItem value={value} className="border rounded-lg overflow-hidden">
      <AccordionTrigger className="px-6 py-4 hover:no-underline hover:bg-muted/30 transition-colors">
        <div className="text-left">
          <p className="font-semibold">{title}</p>
          <CardDescription>{description}</CardDescription>
        </div>
      </AccordionTrigger>
      <AccordionContent>
        <CardContent className="pt-2 pb-4">{children}</CardContent>
      </AccordionContent>
    </AccordionItem>
  );
}
