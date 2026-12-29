/** Blocks the thread for good in the project that hangs, so that no time limit inside it can end the file. */
export function hang(): void {
  while (process.env["HANG"]) {
    // Nothing.
  }
}
