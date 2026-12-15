import TrustFooter from '@/components/TrustFooter';
import ProfileMenu from '@/components/ProfileMenu';
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'YashMishra | Verified Account Escrow Marketplace',
  description:
    'Admin-verified Free Fire account marketplace protected by a 2-Step Binding Escrow workflow.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="vault-grid-bg bg-[#070709] text-zinc-100 antialiased selection:bg-amber-400 selection:text-zinc-950 min-h-screen flex flex-col">
        <div className="flex-1 flex flex-col">{children}</div>
        <ProfileMenu />
        <TrustFooter /></body>
    </html>
  );
}