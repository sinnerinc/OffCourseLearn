'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { getUserAvatarUrl, getUserDisplayName } from '@/lib/hooks/use-auth';
import type { AppUser } from '@/types';

function initials(user: AppUser): string {
  const name = getUserDisplayName(user);
  const parts = name.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function UserAvatar({
  user,
  size = 32,
  className,
}: {
  user: AppUser;
  size?: number;
  className?: string;
}) {
  const url = getUserAvatarUrl(user, size > 64 ? '256x256' : '64x64');

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground font-medium select-none',
        className
      )}
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) }}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        initials(user)
      )}
    </span>
  );
}
