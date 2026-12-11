/** The two questions every atlas surface asks of the window: is it wide enough
 *  to fly, and is motion allowed. One place, so they cannot drift apart. */
export const WIDE_QUERY = "(min-width: 1024px)";
export const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

export const isWide = () => window.matchMedia(WIDE_QUERY).matches;
export const prefersReducedMotion = () => window.matchMedia(REDUCED_QUERY).matches;
/** Wide, and motion allowed: where the live atlas and the cave run. */
export const canFly = () => isWide() && !prefersReducedMotion();

/** The oval fade of the atlas frame: the home's stage, a case's cover and the
 *  frame that follows them all wear the same one. */
export const ATLAS_MASK = "radial-gradient(closest-side, #000 72%, transparent)";
