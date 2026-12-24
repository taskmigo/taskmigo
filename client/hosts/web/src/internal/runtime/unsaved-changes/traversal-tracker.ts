/** A strategy for telling how far Back or Forward moved, whichever features the browser has. */
export interface TraversalTracker {
  /**
   * Call it once for each `popstate` event. Returns the number of entries moved, negative for Back, or undefined when the
   * strategy does not know the entry that was reached.
   */
  measure: () => number | undefined;
}
