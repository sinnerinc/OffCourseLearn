import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';
import { Navbar } from '@/components/navbar';
import { Toaster } from '@/components/ui/toaster';
import { colorThemeInitScript } from '@/lib/themes';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'OffCourseLearn',
  description: 'Personal offline course learning tracker',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <script dangerouslySetInnerHTML={{ __html: colorThemeInitScript }} />
        <Providers>
          <div className="relative flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">{children}</main>
          </div>
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
