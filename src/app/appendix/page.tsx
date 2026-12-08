import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Container } from "@/components/Section";
import { Appendix } from "@/components/Appendix";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Appendix — what I read, and where the habit comes from",
  description:
    "The appendix to the dossier: the authors I keep coming back to, and the family workshop where I learned to find the failing part.",
};

/** The appendix has its own page. On the index it was three phone screens
 *  between the contact section and the footer, in front of a reader who had
 *  ninety seconds; here it is one link away for the reader who wants it. */
export default function AppendixPage() {
  return (
    <>
      <header className="no-print fixed inset-x-0 top-0 z-40 border-b border-border bg-bg">
        <Container className="flex h-14 items-center justify-between">
          <Link href="/" className="link-quiet font-mono text-xs">
            ← Francisco Cascalheira
          </Link>
          <ThemeToggle />
        </Container>
      </header>
      <main className="pt-14">
        <Appendix />
      </main>
      <Footer />
    </>
  );
}
