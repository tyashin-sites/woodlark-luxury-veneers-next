import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Inter } from 'next/font/google';

const display = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500'],
  style: ['normal', 'italic'],
  variable: '--font-display-next',
  display: 'swap',
});

const sans = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-sans-next',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://woodlarkveneer.com'),
  title: {
    default: 'The Light Room — Woodlark Hybrid Veneer catalogue',
    template: '%s · Woodlark',
  },
  description:
    'The Woodlark Hybrid Series, shown whole — decorative hybrid wood veneer for wall panelling, cabinetry and furniture, each design consistent sheet after sheet, in 8×4 and 10×4 ft.',
  openGraph: {
    type: 'website',
    siteName: 'Woodlark',
    title: 'The Light Room — Woodlark Hybrid Veneer catalogue',
    description:
      'The Woodlark Hybrid Series, shown whole — decorative hybrid wood veneer, each design consistent sheet after sheet, in 8×4 and 10×4 ft.',
  },
  // This pilot is unreleased and lives at a temporary address. It is explicitly
  // noindex until Woodlark signs the design off and it moves to
  // woodlarkveneer.com/catalogue — at which point set WOODLARK_INDEX=true.
  // Note the base layer is still fully crawlable markup; this is a deployment
  // switch, not a structural one.
  robots:
    process.env.WOODLARK_INDEX === 'true'
      ? undefined
      : { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = {
  themeColor: '#1a120c',
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* The sheets come from the platform image optimiser. Warming the
            connection saves a full handshake on Indian mobile data. */}
        <link rel="preconnect" href="https://website-api.tyashin.com" crossOrigin="" />
        <link rel="dns-prefetch" href="https://website-api.tyashin.com" />
      </head>
      <body
        className={`${display.variable} ${sans.variable}`}
        style={
          {
            '--font-display': `var(--font-display-next), 'Cormorant Garamond', Georgia, serif`,
            '--font-sans': `var(--font-sans-next), 'Inter', system-ui, sans-serif`,
          } as React.CSSProperties
        }
      >
        <a className="skip" href="#plain-catalogue">
          Skip to the catalogue
        </a>
        {children}
      </body>
    </html>
  );
}
