import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Gallery } from "./Gallery";

export const metadata: Metadata = { title: "Laboratório: influências", robots: { index: false, follow: false } };
export function generateStaticParams() {
  return [{ c: "1" }, { c: "2" }];
}

export default async function Page({ params, searchParams }: { params: Promise<{ c: string }>; searchParams: Promise<{ pal?: string }> }) {
  const { c } = await params;
  const { pal } = await searchParams;
  if (c !== "1" && c !== "2") notFound();
  return (
    <main>
      <span className="font-serif hidden">.</span>
      <span className="font-mono hidden">.</span>
      <Gallery mode={c === "1" ? "time" : "cave"} pal={pal === "paper" ? "paper" : "night"} />
    </main>
  );
}
