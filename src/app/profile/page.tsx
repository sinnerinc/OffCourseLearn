'use client';

import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Accordion } from '@/components/ui/accordion';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SettingsSection } from '@/components/settings-section';
import { useWatchSettings, useActivitySettings, useThemePreference } from '@/lib/hooks';

const ALL_SECTIONS = ['appearance', 'watching', 'activity'];

// Per-user preferences, saved to the signed-in user's profile so they follow
// them across devices.
export default function ProfileSettingsPage() {
  const [openSections, setOpenSections] = React.useState<string[]>(ALL_SECTIONS);
  const allOpen = openSections.length === ALL_SECTIONS.length;

  return (
    <div className="container py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
          <p className="text-muted-foreground">Your personal preferences, saved to your account</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpenSections(allOpen ? [] : ALL_SECTIONS)}
        >
          {allOpen ? 'Collapse all' : 'Expand all'}
        </Button>
      </div>

      <Accordion type="multiple" value={openSections} onValueChange={setOpenSections} className="space-y-3">
        <SettingsSection value="appearance" title="Appearance" description="Customize how OffCourseLearn looks">
          <AppearanceSection />
        </SettingsSection>
        <SettingsSection value="watching" title="Playback" description="Configure playback behaviour when watching lessons">
          <WatchingSection />
        </SettingsSection>
        <SettingsSection value="activity" title="Activity Tracker" description="Configure the colour thresholds for the activity heatmap">
          <ActivitySection />
        </SettingsSection>
      </Accordion>
    </div>
  );
}

// ─── Appearance Section ─────────────────────────────────────────────────────────

function AppearanceSection() {
  const { theme, setTheme } = useThemePreference();

  return (
    <div className="flex items-center justify-between">
      <div className="space-y-0.5">
        <Label htmlFor="theme">Theme</Label>
        <p className="text-sm text-muted-foreground">Select your preferred colour scheme</p>
      </div>
      <Select value={theme} onValueChange={setTheme}>
        <SelectTrigger id="theme" className="w-[180px]">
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
  );
}

// ─── Watching Section ───────────────────────────────────────────────────────────

function WatchingSection() {
  const { settings, setAutoMarkWatched, setAutoPlayNext, setSkipSeconds, setPauseOnBookmark } = useWatchSettings();

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <Checkbox
          id="autoMarkWatched"
          checked={settings.autoMarkWatched}
          onCheckedChange={(checked) => setAutoMarkWatched(!!checked)}
          className="mt-0.5"
        />
        <div>
          <Label htmlFor="autoMarkWatched" className="cursor-pointer">Automatically mark as watched</Label>
          <p className="text-sm text-muted-foreground">Mark a lesson as complete when you watch it to the end</p>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <Checkbox
          id="autoPlayNext"
          checked={settings.autoPlayNext}
          onCheckedChange={(checked) => setAutoPlayNext(!!checked)}
          className="mt-0.5"
        />
        <div>
          <Label htmlFor="autoPlayNext" className="cursor-pointer">Auto-play next lesson</Label>
          <p className="text-sm text-muted-foreground">Automatically advance to the next lesson when the current one ends</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <Label htmlFor="skipSeconds" className="cursor-pointer">Skip forward / backward</Label>
          <p className="text-sm text-muted-foreground">Seconds to skip when using skip buttons or double-tap</p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            id="skipSeconds"
            type="number"
            min={1}
            max={120}
            value={settings.skipSeconds}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v)) setSkipSeconds(v);
            }}
            className="w-20 text-right"
          />
          <span className="text-sm text-muted-foreground">s</span>
        </div>
      </div>

      <div className="flex items-start gap-3">
        <Checkbox
          id="pauseOnBookmark"
          checked={settings.pauseOnBookmark}
          onCheckedChange={(checked) => setPauseOnBookmark(!!checked)}
          className="mt-0.5"
        />
        <div>
          <Label htmlFor="pauseOnBookmark" className="cursor-pointer">Pause when adding a bookmark</Label>
          <p className="text-sm text-muted-foreground">Automatically pause playback when the add-bookmark dialog opens, and resume when it closes</p>
        </div>
      </div>
    </div>
  );
}

// ─── Activity Section ───────────────────────────────────────────────────────────

function ActivitySection() {
  const { settings, setLightMaxMinutes, setMediumMaxMinutes } = useActivitySettings();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <Label htmlFor="lightMaxMinutes" className="cursor-pointer">Light green under</Label>
          <p className="text-sm text-muted-foreground">Days below this many minutes show as light green</p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            id="lightMaxMinutes"
            type="number"
            min={1}
            max={settings.mediumMaxMinutes}
            value={settings.lightMaxMinutes}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v)) setLightMaxMinutes(v);
            }}
            className="w-20 text-right"
          />
          <span className="text-sm text-muted-foreground">min</span>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <Label htmlFor="mediumMaxMinutes" className="cursor-pointer">Dark green at or above</Label>
          <p className="text-sm text-muted-foreground">Days at or above this many minutes show as dark green (medium green in between)</p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            id="mediumMaxMinutes"
            type="number"
            min={settings.lightMaxMinutes}
            value={settings.mediumMaxMinutes}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v)) setMediumMaxMinutes(v);
            }}
            className="w-20 text-right"
          />
          <span className="text-sm text-muted-foreground">min</span>
        </div>
      </div>
    </div>
  );
}

