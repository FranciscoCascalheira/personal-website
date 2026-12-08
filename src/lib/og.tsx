import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";
export const ogAlt = "Francisco Cascalheira — Software Developer";

// The PUBLIC RECORD identity, in link-preview form: warm ivory paper, ruled
// hairlines, the claim in Instrument Serif, mono marginalia, an amber stamp.
const PAPER = "#f7f3ea";
const INK = "#191510";
const INK_MUTED = "#504a3d";
const FAINT = "#6d6452";
const RULE = "rgba(58, 45, 24, 0.16)";
const RULE_STRONG = "rgba(58, 45, 24, 0.32)";
const AMBER = "#a06a10";
const AMBER_FIELD = "#e3a83c";

/** Fetch a Google font as TTF faces Satori can rasterise, one per @font-face
 *  block, each with its real style. (Taking only the first `src:` used to grab
 *  the italic Instrument Serif and register it as normal — and as the only face,
 *  it leaked italic glyphs into the mono header and the sans footer.) Returns []
 *  if the network is unavailable; the card still renders in the default face. */
type Face = { name: string; data: ArrayBuffer; style: "normal" | "italic"; weight: 400 | 500 };
async function loadFaces(name: string, family: string, text: string): Promise<Face[]> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`, {
        // an old UA makes Google serve TTF instead of woff2 (unsupported)
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 6.1) AppleWebKit/537.36 (KHTML, like Gecko)" },
      })
    ).text();
    const blocks = [...css.matchAll(/font-style:\s*(normal|italic);[\s\S]*?font-weight:\s*(\d+);[\s\S]*?src: url\((.+?)\) format\('(?:opentype|truetype)'\)/g)];
    return await Promise.all(
      blocks.map(async ([, style, weight, url]) => ({
        name,
        style: style as Face["style"],
        weight: Number(weight) as Face["weight"],
        data: await (await fetch(url)).arrayBuffer(),
      })),
    );
  } catch {
    return [];
  }
}

/** Defaults are the homepage card; other documents (e.g. /agenda) pass their own lines. */
export async function renderOgImage({
  header = "/// FC-Dossier · Software developer · Porto · PT",
  claim = "The City of Porto runs its youth-internship programme",
  rupture = "on software I built alone.",
  after = "",
  foot = "franciscocascalheira.com",
  stamp = "In production · City of Porto",
}: { header?: string; claim?: string; rupture?: string; after?: string; foot?: string; stamp?: string } = {}) {
  const fonts = (
    await Promise.all([
      loadFaces("Instrument Serif", "Instrument+Serif:ital@0;1", `${claim} ${rupture} ${after}`),
      loadFaces("Geist", "Geist:wght@400", foot),
      loadFaces("Geist Mono", "Geist+Mono:wght@500", `${header}${stamp}`.toUpperCase() + `${header}${stamp}`),
    ])
  ).flat();
  const serif = fonts.some((f) => f.name === "Instrument Serif");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          backgroundColor: PAPER,
          fontFamily: "Geist",
          color: INK,
        }}
      >
        {/* running header — mono marginalia + square accent */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: `1px solid ${RULE}`,
            paddingBottom: 24,
          }}
        >
          <div
            style={{
              fontSize: 22,
              letterSpacing: 4,
              fontFamily: "Geist Mono",
              textTransform: "uppercase",
              color: FAINT,
            }}
          >
            {header}
          </div>
          <div style={{ width: 18, height: 18, backgroundColor: AMBER_FIELD }} />
        </div>

        {/* the claim, in the serif voice with the amber rupture */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              fontFamily: serif ? "Instrument Serif" : "serif",
              fontSize: 68,
              lineHeight: 1.02,
              letterSpacing: -1,
            }}
          >
            <span style={{ color: INK }}>{claim} </span>
            <span style={{ color: AMBER, marginLeft: 14, fontStyle: "italic" }}>{rupture}</span>
            {after ? <span style={{ color: INK, marginLeft: 14 }}>{after}</span> : null}
          </div>
        </div>

        {/* colophon — ruled, with the live stamp */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: `1px solid ${RULE_STRONG}`,
            paddingTop: 26,
            fontSize: 22,
            color: INK_MUTED,
          }}
        >
          <div style={{ color: INK, fontSize: 24 }}>
            {foot}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              border: `1.5px solid ${AMBER}`,
              color: AMBER,
              padding: "8px 14px",
              fontSize: 18,
              letterSpacing: 3,
              fontFamily: "Geist Mono",
              textTransform: "uppercase",
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: "#1f7d46",
              }}
            />
            {stamp}
          </div>
        </div>
      </div>
    ),
    {
      ...ogSize,
      fonts: fonts.length ? fonts : undefined,
    }
  );
}
