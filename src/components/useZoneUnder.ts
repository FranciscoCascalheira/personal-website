"use client";
import { useEffect, useState } from "react";

/** True when the point (8, y) of the viewport sits over a .zone-night element:
 *  a fixed bar uses it to take the register of what scrolls under it. */
export function useZoneUnder(y = 72): boolean {
  const [night, setNight] = useState(true);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      setNight(!!document.elementFromPoint(8, y)?.closest(".zone-night"));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(check); };
    check();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, [y]);
  return night;
}
