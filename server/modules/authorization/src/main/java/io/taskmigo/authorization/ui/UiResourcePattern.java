package io.taskmigo.authorization.ui;

import com.google.re2j.Pattern;
import java.util.List;

/// Selects protected parts of the user interface by their names.
///
/// A name is two or more parts joined by dots, such as `tickets.detail.actions.edit`. In a pattern a whole part may be
/// `*`: in the middle it stands for exactly one part, at the end for one or more. The last part may also be the key of
/// a custom Field, which keeps its case.
public final class UiResourcePattern {

    private static final int MAX_LENGTH = 255;
    private static final String ANY = "*";
    private static final Pattern PART = Pattern.compile("[a-z0-9]+(-[a-z0-9]+)*");
    private static final Pattern FIELD_KEY = Pattern.compile("[A-Za-z][A-Za-z0-9_]*");

    private final String value;
    private final List<String> parts;

    private UiResourcePattern(String value, List<String> parts) {
        this.value = value;
        this.parts = parts;
    }

    /// Reads a pattern.
    ///
    /// @throws IllegalArgumentException when the value is no pattern of names
    public static UiResourcePattern parse(String value) {
        List<String> parts = List.of(value.split("\\.", -1));
        boolean valid = value.length() <= MAX_LENGTH && (parts.size() > 1 || value.equals(ANY));
        for (int index = 0; valid && index < parts.size(); index++) {
            String part = parts.get(index);
            Pattern allowed = index == parts.size() - 1 ? FIELD_KEY : PART;
            valid = part.equals(ANY) || PART.matcher(part).matches() || allowed.matcher(part).matches();
        }
        if (!valid) {
            throw new IllegalArgumentException(
                "target.ui.resource must be two or more names joined by dots, where a whole name may be *"
            );
        }
        return new UiResourcePattern(value, parts);
    }

    public String value() {
        return this.value;
    }

    /// Returns whether the pattern selects the part with this name.
    public boolean matches(String resourceId) {
        List<String> names = List.of(resourceId.split("\\.", -1));
        if (this.open() ? names.size() < this.parts.size() : names.size() != this.parts.size()) {
            return false;
        }
        for (int index = 0; index < this.parts.size(); index++) {
            String part = this.parts.get(index);
            if (!part.equals(ANY) && !part.equals(names.get(index))) {
                return false;
            }
        }
        return true;
    }

    /// Returns whether this pattern selects everything that the other one can select.
    public boolean includes(UiResourcePattern other) {
        if (
            this.open()
                ? other.parts.size() < this.parts.size()
                : other.open() || other.parts.size() != this.parts.size()
        ) {
            return false;
        }
        for (int index = 0; index < this.parts.size(); index++) {
            String part = this.parts.get(index);
            if (!part.equals(ANY) && !part.equals(other.parts.get(index))) {
                return false;
            }
        }
        return true;
    }

    /// Returns whether some name is selected by both patterns.
    public boolean overlaps(UiResourcePattern other) {
        int length = Math.max(this.parts.size(), other.parts.size());
        for (int index = 0; index < length; index++) {
            if (this.takesRestFrom(index)) {
                return index < other.parts.size();
            }
            if (other.takesRestFrom(index)) {
                return index < this.parts.size();
            }
            if (index >= this.parts.size() || index >= other.parts.size()) {
                return false;
            }
            String mine = this.parts.get(index);
            String theirs = other.parts.get(index);
            if (!mine.equals(ANY) && !theirs.equals(ANY) && !mine.equals(theirs)) {
                return false;
            }
        }
        return true;
    }

    private boolean open() {
        return this.parts.getLast().equals(ANY);
    }

    private boolean takesRestFrom(int index) {
        return this.open() && index == this.parts.size() - 1;
    }

    @Override
    public String toString() {
        return this.value;
    }
}
