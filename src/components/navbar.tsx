'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Home,
  Info,
  Settings,
  Bookmark,
  Package,
  Library,
  ChevronDown,
  LogOut,
  Activity,
  UserCog,
  SlidersHorizontal,
} from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import { UserAvatar } from '@/components/user-avatar';
import { cn } from '@/lib/utils';
import { useCurrentUser, useSignOut, getUserDisplayName } from '@/lib/hooks/use-auth';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const navItemsBefore = [
  { href: '/', label: 'Dashboard', icon: Home },
  { href: '/courses', label: 'Courses', icon: BookOpen },
];

const adminNavItems = [{ href: '/settings', label: 'Administration', icon: Settings }];

const navItemsAfterAll = [{ href: '/about', label: 'About', icon: Info }];

const profileItems = [
  { href: '/activity', label: 'My activity', icon: Activity },
  { href: '/account', label: 'Account', icon: UserCog },
  { href: '/profile', label: 'Profile', icon: SlidersHorizontal },
];

const libraryItems = [
  { href: '/wishlist', label: 'Wishlist', icon: Bookmark },
  { href: '/other-courses', label: 'Other Courses', icon: Package },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, isAdmin } = useCurrentUser();
  const signOut = useSignOut();

  // Popped-out notes windows are small, focused popups — skip the app chrome
  if (pathname.endsWith('/notes') && pathname.includes('/lessons/')) {
    return null;
  }

  const navItemsAfter = [...(isAdmin ? adminNavItems : []), ...navItemsAfterAll];

  const isLibraryActive = libraryItems.some(
    ({ href }) => pathname === href || pathname.startsWith(href)
  );

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 items-center">
        <div className="mr-4 flex">
          <Link href="/" className="flex items-center space-x-2">
            <BookOpen className="h-6 w-6" />
            <span className="font-bold">OffCourseLearn</span>
          </Link>
        </div>

        <nav className="flex items-center space-x-6 text-sm font-medium flex-1">
          {navItemsBefore.map(({ href, label, icon: Icon }) => {
            const isActive =
              pathname === href || (href !== '/' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-2 transition-colors hover:text-foreground/80',
                  isActive ? 'text-foreground' : 'text-foreground/60'
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}

          {/* Library dropdown — directly after Courses */}
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(
                'flex items-center gap-2 transition-colors hover:text-foreground/80 outline-none',
                isLibraryActive ? 'text-foreground' : 'text-foreground/60'
              )}
            >
              <Library className="h-4 w-4" />
              Library
              <ChevronDown className="h-3 w-3" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {libraryItems.map(({ href, label, icon: Icon }) => {
                const isActive = pathname === href || pathname.startsWith(href);
                return (
                  <DropdownMenuItem key={href} asChild>
                    <Link
                      href={href}
                      className={cn(
                        'flex items-center gap-2 w-full',
                        isActive ? 'text-foreground' : 'text-foreground/70'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </Link>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          {navItemsAfter.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-2 transition-colors hover:text-foreground/80',
                  isActive ? 'text-foreground' : 'text-foreground/60'
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center space-x-2">
          <ThemeToggle />
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger
                className="flex items-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                title="Profile"
              >
                <UserAvatar user={user} size={30} />
                <ChevronDown className="h-3 w-3 text-foreground/60" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <p className="truncate text-sm font-medium">{getUserDisplayName(user)}</p>
                  {user.name?.trim() && (
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  )}
                  {isAdmin && <p className="text-xs text-muted-foreground">Administrator</p>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {profileItems.map(({ href, label, icon: Icon }) => (
                  <DropdownMenuItem key={href} asChild>
                    <Link
                      href={href}
                      className={cn(
                        'flex items-center gap-2 w-full',
                        pathname.startsWith(href) ? 'text-foreground' : 'text-foreground/70'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </Link>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut} className="flex items-center gap-2">
                  <LogOut className="h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </header>
  );
}
