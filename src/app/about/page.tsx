import React from 'react';
import { promises as fs } from 'fs';
import path from 'path';
import ReactMarkdown from 'react-markdown';
import { BookOpen, Github, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import packageJson from '../../../package.json';

async function getVersionHistory(): Promise<string> {
  const filePath = path.join(process.cwd(), 'version-history.md');
  const content = await fs.readFile(filePath, 'utf8');
  return content;
}

function getReleaseDate(markdownContent: string, version: string): string | null {
  const escaped = version.replace(/\./g, '\\.');
  const regex = new RegExp(`##\\s+v${escaped}\\s+—\\s+([\\d]{4}-[\\d]{2}-[\\d]{2})`);
  const match = markdownContent.match(regex);
  if (!match) return null;
  const [year, month, day] = match[1].split('-');
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(Number(year), Number(month) - 1, Number(day))
  );
}

export default async function AboutPage() {
  const versionHistory = await getVersionHistory();
  const releaseDate = getReleaseDate(versionHistory, packageJson.version);

  return (
    <div className="container py-6 space-y-6 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">About</h1>
        <p className="text-muted-foreground">About OffCourseLearn</p>
      </div>

      {/* App Identity */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className="rounded-lg bg-primary/10 p-3">
              <BookOpen className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">OffCourseLearn</h2>
              <p className="text-sm text-muted-foreground mt-1">
                v{packageJson.version}
                {releaseDate && (
                  <span> (released on {releaseDate})</span>
                )}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Description & Features */}
      <Card>
        <CardHeader>
          <CardTitle>What is OffCourseLearn?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            OffCourseLearn is a personal offline course learning tracker that helps you manage and
            watch your locally stored course files.
          </p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>Organise and track your local course files</li>
            <li>Watch videos with progress tracking</li>
            <li>Take notes and create bookmarks</li>
            <li>Tag and filter courses by topic</li>
            <li>Track wishlisted and externally hosted courses</li>
          </ul>

          <Separator />

          <div>
            <p className="font-medium text-foreground mb-2">Tech Stack</p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Next.js 16 (App Router)</li>
              <li>PocketBase (SQLite backend)</li>
              <li>Tailwind CSS + shadcn/ui</li>
              <li>TanStack Query</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* OffCourseLearn Online */}
      <Card>
        <CardHeader>
          <CardTitle>OffCourseLearn Online</CardTitle>
        </CardHeader>
        <CardContent>
          <a
            href="https://github.com/sinnerinc/OffCourseLearn"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 text-sm hover:text-foreground/80 transition-colors group"
          >
            <Github className="h-5 w-5 shrink-0" />
            <span className="flex-1">github.com/sinnerinc/OffCourseLearn</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-50 group-hover:opacity-100 transition-opacity" />
          </a>
        </CardContent>
      </Card>

      {/* Version History — collapsible */}
      <Card>
        <details>
          <summary className="flex cursor-pointer select-none items-center justify-between px-6 py-4 font-semibold hover:bg-muted/30 transition-colors rounded-t-lg list-none [&::-webkit-details-marker]:hidden">
            <span>Version History</span>
            <svg
              className="details-chevron h-4 w-4 shrink-0 transition-transform duration-200"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </summary>
          <CardContent className="pt-2">
            <div className="markdown-content">
              <ReactMarkdown
                components={{
                  h1: () => null,
                }}
              >
                {versionHistory}
              </ReactMarkdown>
            </div>
          </CardContent>
        </details>
      </Card>
    </div>
  );
}
