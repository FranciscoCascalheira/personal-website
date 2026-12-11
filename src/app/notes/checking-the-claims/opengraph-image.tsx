import { renderOgImage, ogSize, ogContentType } from "@/lib/og";

export const size = ogSize;
export const contentType = ogContentType;
export const alt = "How this site checks what it claims, a note by Francisco Cascalheira";

export default async function Image() {
  return renderOgImage({
    header: "FC-Note 01 · On method · Porto · PT",
    claim: "How this site",
    rupture: "checks",
    after: "what it claims.",
    foot: "franciscocascalheira.com",
    stamp: "Checked before deploy",
  });
}
