import Image from 'next/image';
import appIcon from '@/app/icon.svg';
import { cn } from '@/lib/utils';

// The app's icon (same file as the favicon). Decorative: always shown next to
// the app name, so it has no alt text of its own.
export function AppLogo({ className }: { className?: string }) {
  return <Image src={appIcon} alt="" unoptimized priority className={cn('h-8 w-8', className)} />;
}
