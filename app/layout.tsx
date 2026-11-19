import type { Metadata } from 'next';
import { Cinzel, Plus_Jakarta_Sans, Geist_Mono } from 'next/font/google';
import './globals.css';

const fantasyDisplay = Cinzel({
  variable: '--font-fantasy',
  subsets: ['latin'],
  weight: ['600', '700', '800', '900'],
});

const bodySans = Plus_Jakarta_Sans({
  variable: '--font-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'ICSE 2027 · Midnight Curse Study Tracker',
  description: 'Jujutsu Kaisen-inspired daily study streak and syllabus tracker',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${fantasyDisplay.variable} ${bodySans.variable} ${geistMono.variable} min-h-screen bg-[#060913] font-sans text-slate-100 antialiased selection:bg-sky-500/30 selection:text-sky-200`}
      >
        {children}
      </body>
    </html>
  );
}