import { redirect } from "next/navigation";

/** The appendix is back on the index, at its end; old links land there. */
export default function AppendixPage() {
  redirect("/#appendix");
}
