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
import { useWatchSettings, useActivitySettings, useColorThemes, useThemePreference } from '@/lib/hooks';
import { COLOR_THEMES, type ColorTheme } from '@/lib/themes';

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
  const { lightTheme, darkTheme, setColorTheme } = useColorThemes();
  // The mode is stored in the browser, so the server can't render it. Show the
  // placeholder until mounted to avoid a hydration mismatch.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <Label htmlFor="theme">Light or dark mode</Label>
          <p className="text-sm text-muted-foreground">System follows your device setting</p>
        </div>
        <Select value={mounted ? theme : ''} onValueChange={setTheme}>
          <SelectTrigger id="theme" className="w-[180px]">
            <SelectValue placeholder="Select mode" />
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

      <ColorThemeSelect
        id="lightTheme"
        label="Light mode theme"
        description="Colours used in light mode"
        themes={COLOR_THEMES.light}
        value={lightTheme}
        onChange={(value) => setColorTheme('light', value)}
      />

      <ColorThemeSelect
        id="darkTheme"
        label="Dark mode theme"
        description="Colours used in dark mode"
        themes={COLOR_THEMES.dark}
        value={darkTheme}
        onChange={(value) => setColorTheme('dark', value)}
      />
    </div>
  );
}

interface ColorThemeSelectProps {
  id: string;
  label: string;
  description: string;
  themes: ColorTheme[];
  value: string;
  onChange: (value: string) => void;
}

function ColorThemeSelect({ id, label, description, themes, value, onChange }: ColorThemeSelectProps) {
  return (
    <div className="flex items-center justify-between">
      <div className="space-y-0.5">
        <Label htmlFor={id}>{label}</Label>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-[180px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {themes.map(({ value, label, swatch: [background, primary] }) => (
            <SelectItem key={value} value={value}>
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="h-4 w-4 shrink-0 rounded-full border border-foreground/30"
                  style={{ background: `linear-gradient(135deg, ${background} 50%, ${primary} 50%)` }}
                />
                {label}
              </div>
            </SelectItem>
          ))}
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

