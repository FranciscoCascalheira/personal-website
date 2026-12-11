import Link from "next/link";
import { site } from "@/lib/site";

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden border-t border-border">
      <div className="mx-auto w-full max-w-[1520px] px-5 pt-20 sm:px-10">
        <div className="flex flex-col gap-10 pb-16 sm:flex-row sm:items-end sm:justify-between">
          {/* the colophon — how the document is made, stated like one */}
          <div className="max-w-4xl">
            <p className="mono-label mb-4">Colophon</p>
            <ul className="gap-x-10 space-y-2 border-l border-border pl-5 text-sm leading-relaxed text-text-muted lg:columns-2 [&>li]:break-inside-avoid">
              <li>
                Set in Instrument Serif, Geist and Geist Mono. One design:
                the record is on paper; the cover and the cave are night;
                one amber ink.
              </li>
              <li>
                fig. 0 is engraved from the official administrative charts
                (CAOP, EPSG:3763) — the Douro drawn as the legal Porto–Gaia
                boundary, bridges at true longitude.
              </li>
              <li>
                fig. A&apos;s marble is museum photogrammetry via
                threedscans.com, cross-hatched in the browser; the portrait
                plates are engraved at build from license-checked archives
                (credits on each plate), by the same line-displacement
                technique.
              </li>
              <li>
                fig. 4 is a real PostgreSQL compiled to WebAssembly, running in
                the page on the real schema sanitised to shapes; the two
                transactions are interleaved with two-phase commit.
              </li>
              <li>
                Next.js, statically rendered; Three.js, the marble and fig.
                4&apos;s database load only on demand.
              </li>
              <li>
                The atlas behind the hero is drawn from public data: relief
                produced using Copernicus WorldDEM-30 and WorldDEM-90 © DLR e.V. 2010-2014 and ©
                Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS
                by the European Union and ESA; all rights reserved. Parishes from
                CAOP 2025 (Direção-Geral do Território), coast and borders from
                Natural Earth; water, buildings, streets and rail in Porto, at
                FEUP and in Algés © OpenStreetMap contributors (ODbL), from
                Geofabrik extracts. The sun is where it is now, from the NOAA
                solar equations, and the buildings cast its shadows.
              </li>
              <li>
                Reading is counted without cookies or addresses: which pages,
                for how long, and whether the CV was opened. A link I send
                carries a tag, so I know it was read; the tab forgets it on
                closing. The agenda counts nothing.
              </li>
              <li>
                Before I deploy, a script checks the hard numbers against their
                source: git for the commits, the production database for the
                positions (when it can reach it). Every citation must still
                answer with the document it cites, and a claim the script
                cannot find in the page fails the check.{" "}
                <Link href="/notes/checking-the-claims" className="accent-underline text-text">
                  How this site checks what it claims.
                </Link>
              </li>
              <li>
                The register: every check, its command and its date.{" "}
                <Link href="/evidence" className="accent-underline text-text">
                  Read it.
                </Link>
              </li>
              <li className="font-mono text-xs text-text-faint">
                First load ≈ 380 kB compressed · measured at build, 11 Dec 2026
                · the marble, the map and the database arrive on demand
              </li>
            </ul>
          </div>
          <div className="no-print flex flex-wrap items-center gap-x-6 gap-y-2 whitespace-nowrap text-sm">
            <Link href="/#work" className="tap link-quiet">
              Work
            </Link>
            <Link href="/#contact" className="tap link-quiet">
              Contact
            </Link>
            <Link href="/#appendix" className="tap link-quiet">
              Appendix
            </Link>
            <a href="/agenda" className="tap link-quiet">
              Book a call
            </a>
            <a
              href={site.socials.github}
              target="_blank"
              rel="noreferrer"
              className="tap link-quiet"
            >
              GitHub
            </a>
          </div>
        </div>

        {/* the colophon signature — the document signs itself in its own
            display voice, faint ink on the paper. Rendered as a ::after
            pseudo-element because it is pure ornament: the name is already in
            the © line, so this conveys no information and is presentation, not
            text. That representation is also why axe/Lighthouse correctly stop
            contrast-flagging it — a 7%-ink ghost watermark is a deliberate
            flourish, not unreadable content (it stays hidden from AT via the
            aria-hidden host). */}
        <div
          aria-hidden
          role="presentation"
          className="relative block select-none whitespace-nowrap font-serif text-[14.5vw] italic leading-[0.9] tracking-[-0.02em] text-text/[0.07] after:content-['Cascalheira']"
        />

        <div className="flex flex-col gap-2 border-t border-border py-6 text-xs text-text-faint sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {site.name}
          </p>
          <p className="font-mono">{site.coordinates}</p>
        </div>
      </div>
    </footer>
  );
}
