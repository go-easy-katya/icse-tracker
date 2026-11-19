import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ICSE 2027 Study Streak',
  description: 'Daily study streak tracker for ICSE 2027',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900">
        {children}
      </body>
    </html>
  );
}