import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { site } from "@/lib/site";
import { Visit } from "@/components/Visit";
import { AtlasHost } from "@/components/AtlasHost";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — ${site.role}`,
    template: `%s — ${site.name}`,
  },
  description: site.description,
  keywords: [
    "Francisco Cascalheira",
    "software developer",
    "full-stack developer",
    "Porto",
    "FEUP",
    "React",
    "TypeScript",
    "Next.js",
  ],
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en",
    url: site.url,
    siteName: site.name,
    title: `${site.name} — ${site.role}`,
    description: site.description,
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.name} — ${site.role}`,
    description: site.description,
  },
  robots: { index: true, follow: true },
};

/* Arm the reveal states before first paint (no-JS keeps the whole page). */
// evidence: the remembered state is read before first paint, so a reload does not flash
const themeScript = `var d=document.documentElement;d.classList.add('js');try{if(/^\\/(work\\/[\\w-]+\\/?)?$/.test(location.pathname)&&(sessionStorage.getItem('evidence')||/[?&]evidence\\b/.test(location.search)))d.setAttribute('data-evidence','')}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <a
          href="#main"
          className="no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-bg-elevated focus:px-4 focus:py-3 focus:text-text"
        >
          Skip to content
        </a>
        <AtlasHost>{children}</AtlasHost>
        <Visit />
      </body>
    </html>
  );
}
