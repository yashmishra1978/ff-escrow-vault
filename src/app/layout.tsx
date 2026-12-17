import DownloadAppButton from '@/components/DownloadAppButton';
import SplashIntro from '@/components/SplashIntro';
import TrustFooter from '@/components/TrustFooter';
import ProfileMenu from '@/components/ProfileMenu';
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://ff-escrow-vault.vercel.app'),
  title: 'YashMishra | FF Escrow Vault — Verified Free Fire IDs',
  description:
    'Buy & sell verified Free Fire accounts safely with YashMishra 2-Step Admin Escrow. Trusted since 2017.',
  openGraph: {
    title: 'YashMishra | FF Escrow Vault — Verified Free Fire IDs',
    description:
      'Buy & sell verified Free Fire accounts safely with YashMishra 2-Step Admin Escrow. Trusted since 2017.',
    url: 'https://ff-escrow-vault.vercel.app',
    siteName: 'YashMishra FF Escrow Vault',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'YashMishra | FF Escrow Vault',
    description:
      'Verified Free Fire Accounts with 100% Protected 2-Step Admin Escrow.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="vault-grid-bg bg-[#070709] text-zinc-100 antialiased selection:bg-amber-400 selection:text-zinc-950 min-h-screen flex flex-col">
        <SplashIntro />
        <DownloadAppButton />
        <div className="flex-1 flex flex-col">{children}</div>
        <ProfileMenu />
        <TrustFooter /></body>
    </html>
  );
}