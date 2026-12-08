import { renderOgImage, ogSize, ogContentType } from "@/lib/og";

export const size = ogSize;
export const contentType = ogContentType;
export const alt = "Book a call with Francisco Cascalheira";

/** The card a link to /agenda unfurls into. No times on it: a preview is
 *  cached for days, and a stale "next open" would be a false claim. */
export default async function Image() {
  return renderOgImage({
    header: "/// FC-Agenda · Book a call · Porto · PT",
    claim: "Book",
    rupture: "thirty minutes",
    after: "with me.",
    foot: "franciscocascalheira.com/agenda",
    stamp: "Read live from my calendar",
  });
}
