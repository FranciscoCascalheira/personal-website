import type { Metadata } from "next";
import { Booking } from "@/components/agenda/Booking";
import { DocFrame } from "@/components/agenda/DocFrame";
import { lengthIn } from "@/lib/agenda";

const description =
  "Book a call with Francisco Cascalheira. Open times are read live from his calendar; the Google Meet invite arrives by email.";

/** Its own title, description and URL for link previews — otherwise /agenda
 *  inherits the homepage's and a shared link unfurls as the dossier. */
export const metadata: Metadata = {
  title: "Book a call",
  description,
  alternates: { canonical: "/agenda" },
  openGraph: { type: "website", url: "/agenda", title: "Book a call with Francisco Cascalheira", description },
  twitter: { card: "summary_large_image", title: "Book a call with Francisco Cascalheira", description },
};

/** Booking links carry a private token (?booking=…), so the page asks for no
 *  referrer: the token never leaves for fonts or anywhere else. */
export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = await searchParams;
  const one = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : null);

  return (
    <>
      <meta name="referrer" content="no-referrer" />
      {one("booking") ? <meta name="robots" content="noindex" /> : null}
      <DocFrame docId="FC-AGENDA" end="End of agenda">
        <Booking initialLen={lengthIn(one("len"))} token={one("booking")} preselect={one("slot")} />
      </DocFrame>
    </>
  );
}
