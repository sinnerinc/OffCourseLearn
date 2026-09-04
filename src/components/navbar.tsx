'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BookOpen, Home, Info, Settings, Bookmark, Package, Library, ChevronDown, LogOut, Activity } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { getPocketBase, clearRememberMeCookie } from '@/lib/pocketbase';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const navItemsBefore = [
  { href: '/', label: 'Dashboard', icon: Home },
  { href: '/courses', label: 'Courses', icon: BookOpen },
];

const navItemsAfter = [
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/about', label: 'About', icon: Info },
];

const libraryItems = [
  { href: '/wishlist', label: 'Wishlist', icon: Bookmark },
  { href: '/other-courses', label: 'Other Courses', icon: Package },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  // Popped-out notes windows are small, focused popups — skip the app chrome
  if (pathname.endsWith('/notes') && pathname.includes('/lessons/')) {
    return null;
  }

  const handleLogout = () => {
    const pb = getPocketBase();
    pb.authStore.clear();
    // Ensure cookie is deleted
    document.cookie = 'pb_auth=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    clearRememberMeCookie();
    router.push('/login');
  };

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
          <Button
            variant="ghost"
            size="icon"
            asChild
            className={pathname.startsWith('/activity') ? 'text-foreground' : 'text-foreground/60'}
          >
            <Link href="/activity" title="Activity">
              <Activity className="h-4 w-4" />
            </Link>
          </Button>
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
