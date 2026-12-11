import type { ReactNode } from "react";
import { ledgerRows } from "@/lib/claims";

/** A numeral the build verifies. Renders the numeral untouched, tagged with the
 *  name of its check; the evidence layer finds the tag, so without script the
 *  page is exactly what it was. An unknown name fails the build; no name, no tag. */
export function Claim({ check, children }: { check?: string; children: ReactNode }) {
  if (!check) return <>{children}</>;
  if (!ledgerRows(check).length) throw new Error(`Claim: no ledger check named "${check}"`);
  return <span data-claim={check}>{children}</span>;
}
