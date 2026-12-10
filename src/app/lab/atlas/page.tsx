import type { Metadata } from "next";
import { AtlasLab } from "./AtlasLab";

export const metadata: Metadata = {
  title: "Atlas bench",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <AtlasLab />;
}
