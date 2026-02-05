'use client';

import React from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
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

function PocketBaseStatus() {
  const [status, setStatus] = React.useState<'checking' | 'connected' | 'disconnected'>('checking');

  React.useEffect(() => {
    async function checkStatus() {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090'}/api/health`
        );
        if (response.ok) {
          setStatus('connected');
        } else {
          setStatus('disconnected');
        }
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
