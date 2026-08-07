'use client';

import React, { useRef, useState, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Rewind,
  FastForward,
  Settings,
  BookmarkPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn, formatDuration, throttle } from '@/lib/utils';

export interface VideoPlayerHandle {
  seek: (time: number) => void;
  getCurrentTime: () => number;
  pause: () => void;
  play: () => void;
}

interface VideoPlayerProps {
  lessonId: string;
  initialTime?: number;
  autoPlay?: boolean;
  seekTo?: number | null;
  skipSeconds?: number;
  onPlay?: () => void;
  onTimeUpdate?: (currentTime: number) => void;
  onEnded?: () => void;
  onPause?: (currentTime: number, duration: number) => void;
  onProgress?: (currentTime: number, duration: number) => void;
  onAddBookmark?: () => void;
  className?: string;
}

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const DEFAULT_SKIP_SECONDS = 10;
const DOUBLE_CLICK_DELAY = 250;

export const VideoPlayer = forwardRef<VideoPlayerHandle, VideoPlayerProps>(function VideoPlayer(
  {
    lessonId,
    initialTime = 0,
    autoPlay = false,
    seekTo,
    skipSeconds = DEFAULT_SKIP_SECONDS,
    onPlay,
    onTimeUpdate,
    onEnded,
    onPause,
    onProgress,
    onAddBookmark,
    className,
  },
  ref
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const clickTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // skipFeedback.key changes on every double-click to re-trigger the animation
  const [skipFeedback, setSkipFeedback] = useState<{ direction: 'backward' | 'forward'; key: number } | null>(null);

  const hideControlsTimeout = useRef<NodeJS.Timeout | null>(null);

  const videoSrc = `/api/video/${lessonId}`;

  // Expose imperative handle for external pause/play/seek
  useImperativeHandle(ref, () => ({
    seek: (time: number) => {
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = Math.max(0, Math.min(time, video.duration));
    },
    getCurrentTime: () => videoRef.current?.currentTime ?? 0,
    pause: () => videoRef.current?.pause(),
    play: () => videoRef.current?.play().catch(() => {}),
  }));

  // Throttled progress callback
  const throttledProgress = useCallback(
    throttle((time: number, dur: number) => {
      onProgress?.(time, dur);
    }, 5000),
    [onProgress]
  );

  // Handle time update
  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    setCurrentTime(video.currentTime);
    onTimeUpdate?.(video.currentTime);

    if (duration > 0) {
      throttledProgress(video.currentTime, duration);
    }
  }, [duration, onTimeUpdate, throttledProgress]);

  // Handle video loaded
  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    setDuration(video.duration);
    if (initialTime > 0 && initialTime < video.duration) {
      video.currentTime = initialTime;
    }
    if (autoPlay) {
      video.play().catch(() => {});
    }
  }, [initialTime, autoPlay]);

  // Play/Pause toggle
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
    } else {
      video.play();
    }
  }, [isPlaying]);

  // Seek
  const seek = useCallback((time: number) => {
    const video = videoRef.current;
    if (!video) return;

    video.currentTime = Math.max(0, Math.min(time, video.duration));
  }, []);

  // Skip forward/backward
  const skip = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video) return;

    seek(video.currentTime + seconds);
  }, [seek]);

  // Volume control
  const handleVolumeChange = useCallback((value: number[]) => {
    const video = videoRef.current;
    if (!video) return;

    const newVolume = value[0];
    video.volume = newVolume;
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
  }, []);

  // Toggle mute
  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isMuted) {
      video.muted = false;
      video.volume = volume || 1;
      setIsMuted(false);
    } else {
      video.muted = true;
      setIsMuted(true);
    }
  }, [isMuted, volume]);

  // Playback rate
  const handlePlaybackRateChange = useCallback((rate: number) => {
    const video = videoRef.current;
    if (!video) return;

    video.playbackRate = rate;
    setPlaybackRate(rate);
  }, []);

  // Fullscreen
  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current;
    if (!container) return;

    try {
      if (!document.fullscreenElement) {
        await container.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen not supported
    }
  }, []);

  // Progress bar click
  const handleProgressClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const progress = progressRef.current;
    const video = videoRef.current;
    if (!progress || !video) return;

    const rect = progress.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    seek(percent * video.duration);
  }, [seek]);

  // Show/hide controls
  const showControlsTemporarily = useCallback(() => {
    setShowControls(true);
    if (hideControlsTimeout.current) {
      clearTimeout(hideControlsTimeout.current);
    }
    hideControlsTimeout.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
      }
    }, 3000);
  }, [isPlaying]);

  // Single click / double-click handler for the video overlay
  const handleOverlayClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    // Ignore clicks on buttons, sliders, or other interactive controls
    if (target.closest('button, [role="slider"]')) return;

    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;

    if (clickTimerRef.current !== null) {
      // Second click within delay → double click
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;

      if (relX < 0.35) {
        skip(-skipSeconds);
        setSkipFeedback({ direction: 'backward', key: Date.now() });
      } else if (relX > 0.65) {
        skip(skipSeconds);
        setSkipFeedback({ direction: 'forward', key: Date.now() });
      } else {
        // Double click in center area — toggle fullscreen
        toggleFullscreen();
      }
    } else {
      // First click — wait to see if a second click follows
      clickTimerRef.current = setTimeout(() => {
        clickTimerRef.current = null;
        togglePlay();
        showControlsTemporarily();
      }, DOUBLE_CLICK_DELAY);
    }
  }, [skip, skipSeconds, togglePlay, showControlsTemporarily]);

  // Cleanup double-click timer on unmount
  useEffect(() => {
    return () => {
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      // Ignore shortcuts while any modal dialog is open — covers the brief
      // window where a dialog has mounted but focus hasn't reached its
      // input yet, so keystrokes still land on document.body.
      if (document.querySelector('[role="dialog"]')) {
        return;
      }

      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
        case 'j':
          e.preventDefault();
          skip(-skipSeconds);
          break;
        case 'ArrowRight':
        case 'l':
          e.preventDefault();
          skip(skipSeconds);
          break;
        case 'ArrowUp':
          e.preventDefault();
          handleVolumeChange([Math.min(1, volume + 0.1)]);
          break;
        case 'ArrowDown':
          e.preventDefault();
          handleVolumeChange([Math.max(0, volume - 0.1)]);
          break;
        case 'm':
          e.preventDefault();
          toggleMute();
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, skip, skipSeconds, handleVolumeChange, volume, toggleMute, toggleFullscreen]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // External seek command
  useEffect(() => {
    if (seekTo !== null && seekTo !== undefined) {
      seek(seekTo);
    }
  }, [seekTo, seek]);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const effectiveVolume = isMuted ? 0 : volume;

  return (
    <div
      ref={containerRef}
      className={cn(
        'video-player-container group relative bg-black',
        isFullscreen && 'fixed inset-0 z-50',
        className
      )}
      onMouseMove={showControlsTemporarily}
      onMouseLeave={() => isPlaying && setShowControls(false)}
    >
      <video
        ref={videoRef}
        src={videoSrc}
        className="h-full w-full object-contain"
        onPlay={() => { setIsPlaying(true); onPlay?.(); }}
        onPause={() => {
          setIsPlaying(false);
          if (videoRef.current && duration > 0) {
            onPause?.(videoRef.current.currentTime, duration);
          }
        }}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={onEnded}
      />

      {/* Click / double-click overlay — covers entire player, sits above video */}
      <div
        className="absolute inset-0 cursor-pointer"
        onClick={handleOverlayClick}
      />

      {/* Skip feedback flash */}
      {skipFeedback && (
        <div
          key={skipFeedback.key}
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-y-1/2 flex flex-col items-center gap-1',
            'animate-fadeInOut',
            skipFeedback.direction === 'backward' ? 'left-[10%]' : 'right-[10%]'
          )}
        >
          <div className="rounded-full bg-black/50 px-4 py-2 text-white text-sm font-semibold">
            {skipFeedback.direction === 'backward' ? `−${skipSeconds}s` : `+${skipSeconds}s`}
          </div>
        </div>
      )}

      {/* Controls overlay */}
      <div
        className={cn(
          'pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/70 via-transparent to-transparent transition-opacity',
          showControls ? 'opacity-100' : 'opacity-0'
        )}
      >
        {/* Progress bar */}
        <div
          ref={progressRef}
          className="pointer-events-auto mx-4 mb-2 h-1 cursor-pointer rounded-full bg-white/30 hover:h-2 transition-all"
          onClick={handleProgressClick}
        >
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Control buttons */}
        <div className="pointer-events-auto flex items-center gap-2 px-4 pb-4">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
            onClick={(e) => { e.stopPropagation(); togglePlay(); }}
          >
            {isPlaying ? (
              <Pause className="h-5 w-5" />
            ) : (
              <Play className="h-5 w-5" />
            )}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
            onClick={(e) => { e.stopPropagation(); skip(-skipSeconds); }}
          >
            <Rewind className="h-5 w-5" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
            onClick={(e) => { e.stopPropagation(); skip(skipSeconds); }}
          >
            <FastForward className="h-5 w-5" />
          </Button>

          {/* Time display */}
          <span className="text-sm text-white">
            {formatDuration(currentTime)} / {formatDuration(duration)}
          </span>

          <div className="flex-1" />

          {/* Bookmark button */}
          {onAddBookmark && (
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20"
              onClick={(e) => { e.stopPropagation(); onAddBookmark(); }}
              title="Add bookmark"
            >
              <BookmarkPlus className="h-5 w-5" />
            </Button>
          )}

          {/* Volume — white fill = set volume, dim track = unused */}
          <div
            className="flex items-center gap-2"
            style={{ '--primary': '0 0% 100%', '--secondary': '0 0% 100% / 0.25' } as React.CSSProperties}
          >
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20"
              onClick={(e) => { e.stopPropagation(); toggleMute(); }}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-5 w-5" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
            </Button>
            <Slider
              className="w-20"
              value={[effectiveVolume]}
              max={1}
              step={0.01}
              onValueChange={handleVolumeChange}
            />
          </div>

          {/* Playback rate */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/20"
                onClick={(e) => e.stopPropagation()}
              >
                <Settings className="mr-1 h-4 w-4" />
                {playbackRate}x
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {PLAYBACK_RATES.map((rate) => (
                <DropdownMenuItem
                  key={rate}
                  onClick={() => handlePlaybackRateChange(rate)}
                  className={playbackRate === rate ? 'bg-accent' : ''}
                >
                  {rate}x
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Fullscreen */}
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
            onClick={(e) => { e.stopPropagation(); toggleFullscreen(); }}
          >
            <Maximize className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Center play/pause indicator when paused — visual only, no click handler */}
      {!isPlaying && showControls && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-full bg-black/50 p-4">
            <Play className="h-12 w-12 text-white" />
          </div>
        </div>
      )}
    </div>
  );
});
