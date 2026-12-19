import { graphemeSegments } from "unicode-segmenter/grapheme";

/**
 * Counts user-perceived characters (extended grapheme clusters, UAX #29).
 *
 * The server counts text length the same way, so a limit shown to the user is the limit that is enforced.
 */
export function countCharacters(text: string): number {
  let count = 0;
  for (const _ of graphemeSegments(text)) {
    count += 1;
  }

  return count;
}
