import React from 'react';
import { promises as fs } from 'fs';
import path from 'path';
import { Github, ExternalLink } from 'lucide-react';
import { AppLogo } from '@/components/app-logo';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import packageJson from '../../../package.json';

async function getChangelog(): Promise<string> {
  const filePath = path.join(process.cwd(), 'CHANGELOG.md');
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
  const changelog = await getChangelog();
  const releaseDate = getReleaseDate(changelog, packageJson.version);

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
            <AppLogo className="h-14 w-14 shrink-0" />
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
    </div>
  );
}
