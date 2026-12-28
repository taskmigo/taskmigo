package io.taskmigo.foundation;

import java.text.BreakIterator;
import java.util.Locale;

/// Counts user-perceived characters (extended grapheme clusters, UAX #29).
///
/// The web client counts text length the same way with `unicode-segmenter`, so the limit a user sees is the limit
/// enforced here. Keep the cases in `GraphemeCountUnitTest` aligned with the client's `text.unit.test.ts`.
public final class GraphemeCount {

    private GraphemeCount() {}

    /// Returns how many characters a person perceives in the text.
    public static int of(String text) {
        BreakIterator boundaries = BreakIterator.getCharacterInstance(Locale.ROOT);
        boundaries.setText(text);
        int count = 0;
        while (boundaries.next() != BreakIterator.DONE) {
            count++;
        }
        return count;
    }
}
