import type { Metadata } from "next";
import { Container } from "@/components/Section";
import { Reveal } from "@/components/Reveal";
import { DocFrame } from "@/components/agenda/DocFrame";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Agenda — privacy",
  description: "What Francisco Cascalheira's agenda does with the name, email and note you give it, and with his Google account.",
  alternates: { canonical: "/agenda/privacy" },
};

const clauses = [
  {
    k: "Collected",
    v: "The name, email address and optional note you type into the booking form, and the time you pick. Nothing else: no cookies, no tracking, no analytics on this page.",
  },
  {
    k: "Where it goes",
    v: "Into one event on my Google Calendar, with you as the guest, so Google can send you the invite and the Meet link. I also get a notice by email with the same details. The agenda keeps no database of its own and shares nothing with anyone else.",
  },
  {
    k: "Google access",
    v: "The agenda uses my Google account, with my consent, for three things only: reading my calendar to work out free times; creating, moving and deleting the events it booked itself; and sending me those notices. It does not read email and never touches your calendar. Its use of Google data follows the Google API Services User Data Policy, including the Limited Use requirements.",
  },
  {
    k: "Removal",
    v: "Cancel through the link in your invite and the event is deleted. For anything else, write to me at the address below.",
  },
];

export default function AgendaPrivacyPage() {
  return (
    <DocFrame docId="FC-AGENDA · PRIVACY" end="End of notice" back="agenda">
      <section className="border-b border-border">
        <Container>
          <Reveal immediate className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b border-border pb-5 pt-10 sm:pt-16">
            <p className="mono-label">{"/// FC-Agenda"}</p>
            <p className="mono-label">Privacy notice</p>
            <p className="mono-label">Stated 10 Oct 2026</p>
          </Reveal>
          <div className="pb-14 pt-12 sm:pb-20 sm:pt-16">
            <Reveal immediate>
              <h1 className="line-mask">
                <span className="line-inner display max-w-[16ch] text-[clamp(2.7rem,7.4vw,7rem)] leading-[0.92]">
                  What the agenda <em className="italic text-accent-text">keeps</em>.
                </span>
              </h1>
            </Reveal>
            <Reveal delay={140} immediate>
              <p className="measure mt-12 text-lg leading-relaxed text-text-muted sm:mt-14">
                Almost nothing. The booking page at {site.url.replace("https://", "")}/agenda exists to put a call in two calendars; this is everything it does with your details and with mine.
              </p>
            </Reveal>
          </div>
        </Container>
      </section>
      <section>
        <Container>
          <Reveal>
            <dl className="max-w-4xl py-14 sm:py-20">
              {clauses.map((c, i) => (
                <div key={c.k} className="grid gap-2 border-t border-border py-6 last:border-b sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-8">
                  <dt className="mono-label pt-1">
                    {String(i + 1).padStart(2, "0")} · {c.k}
                  </dt>
                  <dd className="measure leading-relaxed text-text-muted">{c.v}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </Container>
      </section>
    </DocFrame>
  );
}
