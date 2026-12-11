import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { Work } from "@/components/Work";
import { Journey } from "@/components/Journey";
import { AtlasStage } from "@/components/AtlasStage";
import { Fig0Plate } from "@/components/Fig0Plate";
import { Reveal } from "@/components/Reveal";
import { About } from "@/components/About";
import { Stack } from "@/components/Stack";
import { Path } from "@/components/Path";
import { Contact } from "@/components/Contact";
import { Appendix } from "@/components/Appendix";
import { Footer } from "@/components/Footer";
import { getProductionStatus } from "@/lib/proof";

export default async function Home() {
  const status = await getProductionStatus();

  const proof = {
    productionOk: status?.ok ?? false,
    checkedAt: status
      ? new Intl.DateTimeFormat("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "UTC",
        }).format(new Date(status.checkedAt))
      : null,
  };

  return (
    <>
      <Nav />
      <main id="main" tabIndex={-1}>
        <AtlasStage
          plate={
            <Reveal>
              <Fig0Plate />
            </Reveal>
          }
        >
          <Hero proof={proof} />
          <Journey />
        </AtlasStage>
        <Work />
        <Path />
        <About />
        <Stack />
        <Contact />
        <Appendix />
      </main>
      <Footer />
    </>
  );
}
