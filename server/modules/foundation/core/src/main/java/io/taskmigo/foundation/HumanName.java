package io.taskmigo.foundation;

import com.ibm.icu.lang.UCharacter;
import com.ibm.icu.lang.UCharacterCategory;
import com.ibm.icu.lang.UProperty;
import com.ibm.icu.lang.UScript;
import com.ibm.icu.text.Normalizer2;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/// Normalizes and checks a name that people read, such as an Organization name or a Field label (GENERAL-FR-0006).
///
/// This is Taskmigo's own Unicode profile. It uses normalization form C, the joining rules of RFC 5892 and the
/// combining mark detections of UTS #39, and claims conformance to neither RFC 8266 nor UTS #39: scripts and digit
/// systems may be mixed, and names that look alike are accepted. Keys and other identifiers must not use it.
///
/// The client shows the returned form, so length limits apply to that form and stay with the caller.
public final class HumanName {

    /// Longest entry that is read at all, so that a very long one cannot make normalization slow.
    private static final int MAX_ENTERED_UNITS = 4_000;

    /// The variation sequences that Unicode defines, read once from its own data files.
    private static final Set<Long> DEFINED_SEQUENCES = Stream.of(
        "StandardizedVariants.txt",
        "emoji-variation-sequences.txt"
    )
        .flatMap(HumanName::readSequences)
        .collect(Collectors.toUnmodifiableSet());

    private static final int VIRAMA = 9;
    private static final int MAX_MARKS = 4;
    private static final int BLACK_FLAG = 0x1F3F4;
    private static final int CANCEL_TAG = 0xE007F;
    /// The subdivision flags that Unicode recommends for general interchange, as their tag letters.
    private static final String[] FLAGS = { "gbeng", "gbsct", "gbwls" };

    private HumanName() {}

    /// Returns whether the entry holds nothing but spaces and line breaks.
    public static boolean isBlank(String entered) {
        return entered.codePoints().allMatch(HumanName::isSpace);
    }

    /// Returns whether the entry is too long to be read at all.
    public static boolean isTooLongToRead(String entered) {
        return entered.length() > MAX_ENTERED_UNITS;
    }

    /// Returns the form in which the entry is stored, or nothing when it cannot be a name.
    public static Optional<String> normalize(String entered) {
        if (isTooLongToRead(entered)) {
            return Optional.empty();
        }
        int[] composed = Normalizer2.getNFCInstance().normalize(entered).codePoints().toArray();
        StringBuilder spaced = new StringBuilder();
        boolean space = false;
        boolean lineBreak = false;
        for (int c : composed) {
            if (isSpace(c)) {
                space = true;
                lineBreak |= isLineBreak(c);
                continue;
            }
            if (space && !spaced.isEmpty()) {
                if (lineBreak) {
                    return Optional.empty();
                }
                spaced.append(' ');
            }
            space = false;
            lineBreak = false;
            spaced.appendCodePoint(c);
        }
        String name = spaced.toString();
        return accepts(name) ? Optional.of(name) : Optional.empty();
    }

    private static boolean isSpace(int c) {
        return UCharacter.hasBinaryProperty(c, UProperty.WHITE_SPACE);
    }

    private static boolean isLineBreak(int c) {
        return (c >= '\n' && c <= '\r') || c == 0x85 || c == 0x2028 || c == 0x2029;
    }

    private static boolean accepts(String name) {
        int[] characters = name.codePoints().toArray();
        boolean visible = false;
        for (int i = 0; i < characters.length; i++) {
            if (!allowed(characters, i)) {
                return false;
            }
            visible |= isVisibleBase(characters[i]);
        }
        return visible && stacksMarksSensibly(name);
    }

    private static boolean allowed(int[] characters, int i) {
        int c = characters[i];
        return switch (UCharacter.getType(c)) {
            case
                UCharacterCategory.CONTROL,
                UCharacterCategory.SURROGATE,
                UCharacterCategory.PRIVATE_USE,
                UCharacterCategory.UNASSIGNED -> false;
            default -> !isBlankFiller(c) && (!isInvisible(c) || changesWriting(characters, i));
        };
    }

    /// Characters drawn as blank space that are not spaces, and have no place where they change the writing.
    private static boolean isBlankFiller(int c) {
        return switch (c) {
            case 0x2800, 0x1D159, 0x115F, 0x1160, 0x3164, 0xFFA0, 0x17B4, 0x17B5 -> true;
            default -> false;
        };
    }

    private static boolean isInvisible(int c) {
        if (UCharacter.hasBinaryProperty(c, UProperty.DEFAULT_IGNORABLE_CODE_POINT)) {
            return true;
        }
        // Format characters take no place, except the signs that are drawn before the digits they belong to.
        return (
            UCharacter.getType(c) == UCharacterCategory.FORMAT &&
            !UCharacter.hasBinaryProperty(c, UProperty.PREPENDED_CONCATENATION_MARK)
        );
    }

    private static boolean isVisibleBase(int c) {
        if (isInvisible(c) || c == 0x13441 || c == 0x13442) {
            return false;
        }
        return switch (UCharacter.getType(c)) {
            case
                UCharacterCategory.SPACE_SEPARATOR,
                UCharacterCategory.NON_SPACING_MARK,
                UCharacterCategory.COMBINING_SPACING_MARK,
                UCharacterCategory.ENCLOSING_MARK,
                UCharacterCategory.FORMAT -> false;
            default -> true;
        };
    }

    /// The places where an invisible character changes what is written.
    private static boolean changesWriting(int[] characters, int i) {
        int c = characters[i];
        if (UCharacter.hasBinaryProperty(c, UProperty.VARIATION_SELECTOR)) {
            return variesPrevious(at(characters, i - 1), c);
        }
        if (c >= 0xE0020 && c <= CANCEL_TAG) {
            return belongsToFlag(characters, i);
        }
        return switch (c) {
            case 0x200C -> besideVirama(characters, i) || shapesKhmer(characters, i) || joinsAcross(characters, i);
            case 0x200D -> besideVirama(characters, i) ||
                shapesKhmer(characters, i) ||
                joinsEmoji(characters, i) ||
                joinsBeside(characters, i);
            case 0x034F -> i > 0 && characters[i - 1] != ' ' && isMark(at(characters, i + 1));
            case 0x180E -> isMongolian(previousUnselected(characters, i)) && isMongolian(at(characters, i + 1));
            // Format controls of Egyptian hieroglyphs. One that stands before this one has passed already.
            default -> c >= 0x13430 && c <= 0x1343F && isOfScript(at(characters, i - 1), UScript.EGYPTIAN_HIEROGLYPHS);
        };
    }

    /// Returns the neighbour at the index, or a space, which satisfies no rule, beyond either end.
    private static int at(int[] characters, int i) {
        return i < 0 || i >= characters.length ? ' ' : characters[i];
    }

    private static boolean variesPrevious(int previous, int selector) {
        if (previous == ' ' || isInvisible(previous)) {
            return false;
        }
        // Ideographic sequences are registered outside the Unicode Character Database, in a collection too large to
        // carry, so any selector of their range is taken after a Han ideograph.
        if (selector >= 0xE0100) {
            return UCharacter.hasBinaryProperty(previous, UProperty.IDEOGRAPHIC) && isOfScript(previous, UScript.HAN);
        }
        // U+180F, the fourth Mongolian selector, has no listed sequence yet writes real words.
        if (selector == 0x180F) {
            return isMongolian(previous) && UCharacter.isLetter(previous);
        }
        return DEFINED_SEQUENCES.contains(sequence(previous, selector));
    }

    private static long sequence(int base, int selector) {
        return ((long) base << 32) | selector;
    }

    private static boolean belongsToFlag(int[] characters, int i) {
        int start = i;
        while (start > 0 && i - start < 6 && at(characters, start) != BLACK_FLAG) {
            start--;
        }
        if (at(characters, start) != BLACK_FLAG) {
            return false;
        }
        for (String flag : FLAGS) {
            if (spells(characters, start + 1, flag)) {
                return i <= start + flag.length() + 1;
            }
        }
        return false;
    }

    private static boolean spells(int[] characters, int from, String flag) {
        for (int i = 0; i < flag.length(); i++) {
            if (at(characters, from + i) != 0xE0000 + flag.charAt(i)) {
                return false;
            }
        }
        return at(characters, from + flag.length()) == CANCEL_TAG;
    }

    private static boolean besideVirama(int[] characters, int i) {
        int previous = at(characters, i - 1);
        if (UCharacter.getCombiningClass(previous) == VIRAMA) {
            return true;
        }
        // Some scripts write the joiner before the virama, to choose the shape of the consonant before it.
        return (
            UCharacter.getCombiningClass(at(characters, i + 1)) == VIRAMA &&
            (isMark(previous) || UCharacter.isLetter(previous))
        );
    }

    /// The Khmer section of the Unicode Standard writes a joiner before a consonant shifter to choose its shape.
    private static boolean shapesKhmer(int[] characters, int i) {
        int previous = at(characters, i - 1);
        int next = at(characters, i + 1);
        return (
            (next == 0x17C9 || next == 0x17CA) &&
            isOfScript(previous, UScript.KHMER) &&
            (isMark(previous) || UCharacter.isLetter(previous))
        );
    }

    private static boolean joinsEmoji(int[] characters, int i) {
        int before = i - 1;
        while (
            at(characters, before) == 0xFE0F ||
            UCharacter.hasBinaryProperty(at(characters, before), UProperty.EMOJI_MODIFIER)
        ) {
            before--;
        }
        return isPictograph(at(characters, before)) && isPictograph(at(characters, i + 1));
    }

    private static boolean isPictograph(int c) {
        return UCharacter.hasBinaryProperty(c, UProperty.EXTENDED_PICTOGRAPHIC);
    }

    /// A non-joiner stands between a letter that joins forwards and one that joins backwards, marks aside.
    private static boolean joinsAcross(int[] characters, int i) {
        return joinsForwards(characters, i) && joinsBackwards(characters, i);
    }

    /// A joiner asks a letter beside it for its joining shape.
    private static boolean joinsBeside(int[] characters, int i) {
        return joinsForwards(characters, i) || joinsBackwards(characters, i);
    }

    private static boolean joinsForwards(int[] characters, int i) {
        int before = i - 1;
        while (joiningType(at(characters, before)) == UCharacter.JoiningType.TRANSPARENT) {
            before--;
        }
        int type = joiningType(at(characters, before));
        return type == UCharacter.JoiningType.LEFT_JOINING || type == UCharacter.JoiningType.DUAL_JOINING;
    }

    private static boolean joinsBackwards(int[] characters, int i) {
        int after = i + 1;
        while (joiningType(at(characters, after)) == UCharacter.JoiningType.TRANSPARENT) {
            after++;
        }
        int type = joiningType(at(characters, after));
        return type == UCharacter.JoiningType.RIGHT_JOINING || type == UCharacter.JoiningType.DUAL_JOINING;
    }

    private static int joiningType(int c) {
        return UCharacter.getIntPropertyValue(c, UProperty.JOINING_TYPE);
    }

    private static int previousUnselected(int[] characters, int i) {
        int before = i - 1;
        while (UCharacter.hasBinaryProperty(at(characters, before), UProperty.VARIATION_SELECTOR)) {
            before--;
        }
        return at(characters, before);
    }

    private static boolean isMongolian(int c) {
        return isOfScript(c, UScript.MONGOLIAN);
    }

    private static boolean isOfScript(int c, int script) {
        return UScript.getScript(c) == script;
    }

    private static boolean isMark(int c) {
        int type = UCharacter.getType(c);
        return (
            type == UCharacterCategory.NON_SPACING_MARK ||
            type == UCharacterCategory.COMBINING_SPACING_MARK ||
            type == UCharacterCategory.ENCLOSING_MARK
        );
    }

    /// The optional detections of UTS #39, section 5.4, on the decomposed name. Invisible characters are passed over,
    /// so that they cannot hide a repeated or stacked mark.
    private static boolean stacksMarksSensibly(String name) {
        int previous = ' ';
        int stacked = 0;
        for (int c : Normalizer2.getNFDInstance().normalize(name).codePoints().toArray()) {
            if (isInvisible(c)) {
                continue;
            }
            if (isMark(c) && previous == ' ') {
                return false;
            }
            if (isMark(c) && UCharacter.getType(c) != UCharacterCategory.COMBINING_SPACING_MARK) {
                stacked++;
                if (c == previous || stacked > MAX_MARKS) {
                    return false;
                }
            } else {
                stacked = 0;
            }
            previous = c;
        }
        return true;
    }

    private static Stream<Long> readSequences(String file) {
        InputStream data = Objects.requireNonNull(HumanName.class.getResourceAsStream("unicode/" + file), file);
        try (var lines = new BufferedReader(new InputStreamReader(data, StandardCharsets.UTF_8))) {
            // A data line starts with the base and the selector: "0030 FE00; short diagonal stroke form; # ..."
            return lines
                .lines()
                .filter(line -> !line.isEmpty() && line.charAt(0) != '#')
                .map(line -> {
                    int space = line.indexOf(' ');
                    int end = line.indexOf(';');
                    return sequence(
                        Integer.parseInt(line.substring(0, space), 16),
                        Integer.parseInt(line.substring(space + 1, end).strip(), 16)
                    );
                })
                .toList()
                .stream();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
