/** Where the cave's acts begin and end along its scroll track (0 to 1). The
 *  scene (influences-scene.ts) and the gallery's rail and exit
 *  (InfluenceGallery.tsx) both read them from here. */

/** Act II: the view turns to the fire. */
export const ACT_TURN: [number, number] = [0.38, 0.6];
/** Act III: the figures fall into line as the tape's cells. */
export const ACT_TAPE: [number, number] = [0.7, 0.88];
/** The rail's marks: where each act's label takes over. The machine's label
 *  comes in at 0.74, a little after the tape begins to form (0.7): the cards are
 *  still arriving until then. */
export const ACT_STARTS = { cave: 0, fire: ACT_TURN[0], machine: 0.74 };
/** The last 8% of the track is the walk out of the cave into daylight. */
export const EXIT = 0.92;
