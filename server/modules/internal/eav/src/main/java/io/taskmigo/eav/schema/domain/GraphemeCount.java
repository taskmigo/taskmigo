package io.taskmigo.eav.schema.domain;

import java.text.BreakIterator;
import java.util.Locale;

/// Counts user-perceived characters (extended grapheme clusters, UAX #29).
///
/// The web client counts text length the same way with `unicode-segmenter`, so the limit a user sees is the limit
/// enforced here. Keep the cases in `GraphemeCountTest` aligned with the client's `text.test.ts`.
final class GraphemeCount {

    private GraphemeCount() {}

    static int of(String text) {
        BreakIterator boundaries = BreakIterator.getCharacterInstance(Locale.ROOT);
        boundaries.setText(text);
        int count = 0;
        while (boundaries.next() != BreakIterator.DONE) {
            count++;
        }
        return count;
    }
}
