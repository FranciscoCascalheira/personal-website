import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Container } from "@/components/Section";
import { Reveal } from "@/components/Reveal";
import { DocFrame } from "@/components/agenda/DocFrame";
import { DocSection } from "@/components/case/DocSection";
import { publicRecord } from "@/lib/case-study";

const title = "How this site checks what it claims";
const description =
  "Three claims on this site were wrong in one week, so I wrote a script to check them. Then the script agreed with a wrong number. The city council’s own minutes caught it.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/notes/checking-the-claims" },
  openGraph: { type: "article", url: "/notes/checking-the-claims", title, description },
  twitter: { card: "summary_large_image", title, description },
};

/** The facts here come from the comments in scripts/verify-claims.mjs, on
 *  `publicRecord` (lib/case-study.ts) and on `availability` (lib/site.ts). If
 *  one of those changes its story, this page has to change with it. */

function Prose({ children }: { children: ReactNode }) {
  return (
    <Reveal>
      <div className="measure space-y-5 text-lg leading-relaxed text-text-muted">{children}</div>
    </Reveal>
  );
}

function Code({ children }: { children: ReactNode }) {
  return <code className="break-words font-mono text-[0.85em] text-text">{children}</code>;
}

function Source({ id, children }: { id: (typeof publicRecord)[number]["id"]; children: ReactNode }) {
  return (
    <a
      href={publicRecord.find((r) => r.id === id)!.url}
      target="_blank"
      rel="noreferrer"
      className="accent-underline text-text"
    >
      {children}
    </a>
  );
}

export default function CheckingTheClaimsPage() {
  return (
    <DocFrame docId="FC-NOTE 01" end="End of note" back="index">
      <section className="zone-night border-b border-border bg-bg">
        <Container>
          <Reveal immediate className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b border-border pb-5 pt-10 sm:pt-16">
            <p className="mono-label">FC-Note 01</p>
            <p className="mono-label">On method</p>
            <p className="mono-label"><time dateTime="2026-12-11">11 December 2026</time></p>
          </Reveal>
          <div className="pb-14 pt-12 sm:pb-20 sm:pt-16">
            <Reveal immediate>
              <h1 className="line-mask">
                <span className="line-inner t-section max-w-[16ch]">
                  How this site <em className="italic text-accent-text">checks</em> what it claims
                </span>
              </h1>
            </Reveal>
            <Reveal delay={140} immediate>
              <p className="measure mt-12 text-lg leading-relaxed text-text-muted sm:mt-14">
                This site asks you to believe some numbers. Before I deploy, I run a script that checks the hard ones. I wrote it because three claims were wrong in the same week. Then the script
                itself agreed with a wrong one.
              </p>
            </Reveal>
          </div>
        </Container>
      </section>

      <DocSection n="01" label="The errors" title="Three claims that rotted.">
        <Prose>
          <p>
            The point of this site is that a reader can check it. Three claims went bad anyway, all
            for the same reason: I was verifying them by hand.
          </p>
          <p>
            The first said “308 commits, all mine”, with a footnote naming the command:{" "}
            <Code>git shortlog -sn</Code>. That week, the command returned 294. The 308 came from a
            different one, <Code>git rev-list --count --all</Code>, which also counts branches that
            were never merged. The work on those branches was mine. It was not part of the platform
            in use.
          </p>
          <p>
            The second was a name. In fig. 0, the engraved map of Porto, the title block said
            “opPORTOnidades”. The programme is called opPORTOnities. The name I had engraved appears
            nowhere in the source code of the platform.
          </p>
          <p>
            The third was the footer, which said the page weighed about 310 kB, “measured at build”.
            By then it weighed 316 kB.
          </p>
        </Prose>
      </DocSection>

      <DocSection n="02" label="The script" title="Three rules.">
        <Prose>
          <p>
            So I wrote a script that compares each hard claim with the thing it claims to describe.
            The commit count goes to git. The number of data models goes to the database schema. The
            programme’s name is searched for in the platform’s source. Every commit the case study
            cites as evidence has to exist on the main branch.
          </p>
          <p>
            The commit count is checked in four places, because the 308 survived when its copies drifted apart one at a time. A second script weighs the page after every build. Every check, with its command and the date of its last run, is listed in <Link href="/evidence" className="accent-underline text-text">the register</Link>.
          </p>
          
          <ol className="list-decimal space-y-3 pl-5 text-text">
            <li>
              A claim the script cannot find is a failure. If I reword a sentence and the pattern
              stops matching, the check goes red. A verifier that silently matches nothing is worse
              than no verifier.
            </li>
            <li>
              Check with the command the site prints next to the number. That is where 308 went wrong.
            </li>
            <li>
              A command can only prove arithmetic. It cannot prove that a column means what its name
              suggests.
            </li>
          </ol>
        </Prose>
      </DocSection>

      <DocSection n="03" label="The false pass" title="The check that agreed with me.">
        <Prose>
          <p>
            The <Link href="/work/opportonities" className="accent-underline text-text">opPORTOnities case study</Link>{" "}
            says how many internship positions the platform holds. That figure has been wrong twice.
          </p>
          <p>
            First it said “380+ vacancies handled”. That matched nothing in production, and it stayed
            up for months, because I assumed, like everyone else, that I could not query the production database. I could. It sat in a hosting project with an unrelated name, so searching for
            the platform’s name found nothing.
          </p>
          <p>
            Then it said “138 positions”. This time there was a query behind it,{" "}
            <Code>sum(slot_number)</Code>. The script ran the same query, got the same answer and
            passed. Both were wrong.
          </p>
          <p>
            <Code>slot_number</Code> is a label. It is 1 or 2. A company that offers two positions
            gets two rows in the table, one labelled 1 and the other labelled 2. Adding up labels means nothing. The claim and the check shared one misreading, so the check
            could never have caught it.
          </p>
          <p>
            What caught it, on 16 July 2026, was a source with no assumptions in common with mine:
            the council’s own <Source id="entities">published minutes</Source>. They count 90
            admitted positions. My arithmetic implied 138.
          </p>
          <p>
            The right figure is the number of rows, which was 99 that day. The nine that separate it
            from the council’s 90 belong to five companies its jury excluded, and the minutes name
            them.
          </p>
          <p>
            The footnote under that number now has to say what is counted and on what date,
            because the programme is live. The script fails if the footnote ever names the sum
            again. It also tests the assumption underneath: within each company the slots are
            numbered 1, 2 and so on, with no repeats. When I found the bug, that held for 60 companies out of 60. If it
            stops holding, the column has changed meaning and the figure cannot be trusted.
          </p>
          <p>
            The queries bring back totals, never a person. That database holds real data about people aged 18 to 21.
          </p>
        </Prose>
      </DocSection>

      <DocSection n="04" label="The citations" title="A public record that cited none.">
        <Prose>
          <p>
            I called the case study a public record, and until that same day it cited no public
            source. I had checked every figure on my machine, against a repository nobody else can
            clone and a database nobody else can open. A sceptic could not reproduce one of them.
          </p>
          <p>
            The council publishes its own. Its jury’s minutes are signed, dated and hosted on the
            city’s website, and they agree with the database, including in the place where I had
            misread it. They do not name me. They back up the programme, the platform and the
            numbers. That I wrote the software is still git’s word and nobody else’s.
          </p>
          <p>
            So the site now links to them, including the{" "}
            <Source id="allocation">final allocation</Source>, and the script checks the links. A
            dead citation is a false citation. It says evidence exists when it does not.
          </p>
          <p>
            The first version of that check passed a URL I had invented to make it fail. Ask the
            council’s website for a document it does not have and it answers with an error page
            and status 200, which means success.
          </p>
          <p>
            So each citation now declares something that must come back in the response: a phrase
            from the page or, for a document, the <Code>%PDF</Code> mark that opens a PDF file.
            For the minutes, that proves the link still returns a PDF. It cannot prove the PDF still says what I quote. The final allocation is a scan, with no text to search.
          </p>
        </Prose>
      </DocSection>

      <DocSection n="05" label="The exception" title="The claim no command can check.">
        <Prose>
          <p>
            Whether I am open to work is a fact
            about my intentions, and it goes false silently, on the day I accept an offer and not on
            the day I edit the file.
          </p>
          <p>
            So that line carries a date, and it expires. Once the date is more than 90 days old, the
            script fails. This does not check that the line is true. Nothing can. It checks that I
            looked at it recently and said it again. If I stop being available, one switch takes that dated line off the page. The start date written elsewhere I would have to change by hand.
          </p>
          <p>
            This check broke too. Its first version found the words <Code>open: false</Code> in the
            comment that explains the switch, concluded that I was not claiming to be available,
            and skipped itself without saying so.
          </p>
        </Prose>
      </DocSection>

      <DocSection n="06" label="The limits" title="What it still cannot do.">
        <Prose>
          <p>
            The script needs the private repositories, so it runs on my machine before I deploy. The
            server that builds this site does not have them. There the script says it has skipped,
            and the build carries on.
          </p>
          <p>
            When it cannot reach the production database, it does not mark the figure as checked. It
            lists it apart, as something it could not check from where it was.
          </p>
          <p>
            And it only asks the questions I thought to ask. If I misread another column the way I
            misread that one, the script will agree with me again. Last time, the correction came
            from a document someone else wrote, for their own reasons. That is why the council’s
            minutes are linked here. You can open them without trusting me.
          </p>
        </Prose>
      </DocSection>
    </DocFrame>
  );
}
