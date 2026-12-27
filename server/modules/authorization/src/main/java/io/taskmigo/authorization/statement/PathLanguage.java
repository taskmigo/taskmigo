package io.taskmigo.authorization.statement;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.BitSet;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/// The set of API addresses that a target expression or a route template describes.
///
/// RE2/J can only test one address. Deciding what a Statement gives needs an answer about every address of an
/// operation, so this builds a small automaton for the expression subset of {@link StatementTargetPathMatcher}. Where
/// the expression is not understood exactly, both questions get the answer that gives less access.
final class PathLanguage {

    private static final int STATE_WORK = 20;
    private static final int PAIR_WORK = 20;

    /// The characters that an accepted API address can have.
    private static final BitSet ADDRESS = characters(
        "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~/"
    );
    private static final BitSet NAME = without(ADDRESS, characters("/"));

    private final List<List<Integer>> jumps = new ArrayList<>();
    private final List<List<Step>> steps = new ArrayList<>();
    private int start;
    private int end;
    private boolean exact = true;

    private PathLanguage() {}

    /// Describes an expression that {@link StatementTargetPathMatcher} accepts.
    static PathLanguage ofExpression(String expression, Work work) {
        // Each character makes a few states, which are kept until the change is decided.
        if (!work.spend((long) expression.length() * STATE_WORK)) {
            return everything();
        }
        PathLanguage language = new PathLanguage();
        try {
            language.accept(new Parser(language, expression).parse());
        } catch (IndexOutOfBoundsException | IllegalArgumentException _) {
            return everything();
        }
        return language;
    }

    /// Describes the addresses of a route, whose names in braces stand for any single name.
    static PathLanguage ofTemplate(String template) {
        PathLanguage language = new PathLanguage();
        Part path = language.nothing();
        int index = 0;
        while (index < template.length()) {
            if (template.charAt(index) == '{') {
                path = language.sequence(path, language.repeated(language.one(NAME), false, true));
                index = template.indexOf('}', index) + 1;
                if (index == 0) {
                    throw new IllegalArgumentException("a route variable is not closed: " + template);
                }
            } else {
                path = language.sequence(path, language.one(characters(template.substring(index, index + 1))));
                index++;
            }
        }
        language.accept(path);
        return language;
    }

    /// Returns whether an address may exist that both describe.
    boolean intersects(PathLanguage other, Work work) {
        int width = other.jumps.size();
        BitSet seen = new BitSet();
        Deque<Integer> open = new ArrayDeque<>();
        visit(seen, open, this.start * width + other.start);
        while (!open.isEmpty()) {
            int pair = open.remove();
            if (!work.spend(1)) {
                return true;
            }
            int left = pair / width;
            int right = pair % width;
            if (left == this.end && right == other.end) {
                return true;
            }
            this.jumps.get(left).forEach(next -> visit(seen, open, next * width + right));
            other.jumps.get(right).forEach(next -> visit(seen, open, left * width + next));
            for (Step mine : this.steps.get(left)) {
                for (Step theirs : other.steps.get(right)) {
                    if (mine.characters().intersects(theirs.characters())) {
                        visit(seen, open, mine.next() * width + theirs.next());
                    }
                }
            }
        }
        return false;
    }

    /// Returns whether this certainly describes every address that the other describes.
    boolean includes(PathLanguage other, Work work) {
        if (!this.exact) {
            return false;
        }
        Set<Pair> seen = new HashSet<>();
        Deque<Pair> open = new ArrayDeque<>();
        Pair first = new Pair(other.start, this.closure(this.start));
        seen.add(first);
        open.add(first);
        while (!open.isEmpty()) {
            Pair pair = open.remove();
            if (pair.single() == other.end && !pair.subset().get(this.end)) {
                return false;
            }
            // A pair is kept until the end, so its size counts as well as the steps that lead to it.
            List<Pair> next = new ArrayList<>();
            other.jumps.get(pair.single()).forEach(target -> next.add(new Pair(target, pair.subset())));
            for (Step step : other.steps.get(pair.single())) {
                for (int character : step.characters().stream().toArray()) {
                    BitSet subset = this.after(pair.subset(), character);
                    if (!work.spend((long) pair.subset().cardinality() + subset.cardinality())) {
                        return false;
                    }
                    next.add(new Pair(step.next(), subset));
                }
            }
            for (Pair target : next) {
                if (seen.add(target)) {
                    if (!work.spend(PAIR_WORK + target.subset().size() / Byte.SIZE)) {
                        return false;
                    }
                    open.add(target);
                }
            }
        }
        return true;
    }

    private static PathLanguage everything() {
        PathLanguage language = new PathLanguage();
        language.accept(language.repeated(language.one(ADDRESS), true, true));
        language.exact = false;
        return language;
    }

    private static void visit(BitSet seen, Deque<Integer> open, int pair) {
        if (!seen.get(pair)) {
            seen.set(pair);
            open.add(pair);
        }
    }

    private BitSet closure(int state) {
        BitSet result = new BitSet();
        this.reach(result, state);
        return result;
    }

    private void reach(BitSet result, int first) {
        Deque<Integer> open = new ArrayDeque<>();
        visit(result, open, first);
        while (!open.isEmpty()) {
            this.jumps.get(open.remove()).forEach(next -> visit(result, open, next));
        }
    }

    private BitSet after(BitSet states, int character) {
        BitSet result = new BitSet();
        states.stream().forEach(state -> {
            for (Step step : this.steps.get(state)) {
                if (step.characters().get(character)) {
                    this.reach(result, step.next());
                }
            }
        });
        return result;
    }

    private void accept(Part part) {
        this.start = part.first();
        this.end = part.last();
    }

    private int state() {
        this.jumps.add(new ArrayList<>());
        this.steps.add(new ArrayList<>());
        return this.jumps.size() - 1;
    }

    private Part nothing() {
        int state = this.state();
        return new Part(state, state);
    }

    private Part one(BitSet characters) {
        int first = this.state();
        int last = this.state();
        this.steps.get(first).add(new Step(characters, last));
        return new Part(first, last);
    }

    private Part sequence(Part left, Part right) {
        this.jumps.get(left.last()).add(right.first());
        return new Part(left.first(), right.last());
    }

    private Part either(Part left, Part right) {
        int first = this.state();
        int last = this.state();
        this.jumps.get(first).addAll(List.of(left.first(), right.first()));
        this.jumps.get(left.last()).add(last);
        this.jumps.get(right.last()).add(last);
        return new Part(first, last);
    }

    private Part repeated(Part part, boolean mayBeAbsent, boolean mayRepeat) {
        int first = this.state();
        int last = this.state();
        this.jumps.get(first).add(part.first());
        this.jumps.get(part.last()).add(last);
        if (mayBeAbsent) {
            this.jumps.get(first).add(last);
        }
        if (mayRepeat) {
            this.jumps.get(part.last()).add(part.first());
        }
        return new Part(first, last);
    }

    private static BitSet characters(String text) {
        BitSet result = new BitSet();
        text.chars().forEach(result::set);
        return result;
    }

    private static BitSet without(BitSet characters, BitSet removed) {
        BitSet result = (BitSet) characters.clone();
        result.andNot(removed);
        return result;
    }

    /// Counts down the work that may still be done.
    static final class Work {

        private long left;

        Work(long most) {
            this.left = most;
        }

        /// Returns whether so much work may still be done, and takes it.
        boolean spend(long units) {
            this.left = Math.max(-1, this.left - units);
            return this.left >= 0;
        }
    }

    private record Step(BitSet characters, int next) {}

    private record Part(int first, int last) {}

    private record Pair(int single, BitSet subset) {}

    /// Reads the expression subset with the meaning that RE2/J gives it.
    private static final class Parser {

        private final PathLanguage language;
        private final String text;
        private int index;

        private Parser(PathLanguage language, String text) {
            this.language = language;
            this.text = text;
        }

        private Part parse() {
            Part result = this.alternatives();
            if (this.index != this.text.length()) {
                throw new IllegalArgumentException("unexpected character");
            }
            return result;
        }

        private Part alternatives() {
            Part result = this.sequence();
            while (this.peek('|')) {
                this.index++;
                result = this.language.either(result, this.sequence());
            }
            return result;
        }

        private Part sequence() {
            Part result = this.language.nothing();
            while (this.index < this.text.length() && !this.peek('|') && !this.peek(')')) {
                result = this.language.sequence(result, this.repetition());
            }
            return result;
        }

        private Part repetition() {
            Part result = this.atom();
            while (this.peek('*') || this.peek('+') || this.peek('?')) {
                char operator = this.next();
                result = this.language.repeated(result, operator != '+', operator != '?');
                // A lazy operator finds the same complete addresses.
                if (this.peek('?')) {
                    this.index++;
                }
            }
            return result;
        }

        private Part atom() {
            char current = this.next();
            return switch (current) {
                case '(' -> {
                    Part result = this.alternatives();
                    if (!this.peek(')')) {
                        throw new IllegalArgumentException("a group is not closed");
                    }
                    this.index++;
                    yield result;
                }
                case '[' -> this.language.one(this.characterClass());
                case '\\' -> this.language.one(escaped(this.next()));
                case '.' -> this.language.one(ADDRESS);
                case '^', '$' -> {
                    // An anchor inside the expression can only make it describe less.
                    boolean outer = current == '^' ? this.index == 1 : this.index == this.text.length();
                    this.language.exact &= outer;
                    yield this.language.nothing();
                }
                case '*', '+', '?' -> throw new IllegalArgumentException("nothing to repeat");
                default -> this.language.one(characters(String.valueOf(current)));
            };
        }

        private BitSet characterClass() {
            boolean negated = this.peek('^');
            if (negated) {
                this.index++;
            }
            BitSet result = new BitSet();
            boolean first = true;
            while (first || !this.peek(']')) {
                first = false;
                if (this.text.startsWith("[:", this.index)) {
                    throw new IllegalArgumentException("named classes are not described");
                }
                char current = this.next();
                if (current == '\\') {
                    char name = this.next();
                    if (Character.isLetter(name)) {
                        result.or(escaped(name));
                        continue;
                    }
                    current = name;
                }
                char last = current;
                if (this.peek('-') && this.index + 1 < this.text.length() && this.text.charAt(this.index + 1) != ']') {
                    this.index++;
                    last = this.next();
                    if (last == '\\') {
                        last = this.next();
                    }
                }
                result.set(current, last + 1);
            }
            this.index++;
            return negated ? without(ADDRESS, result) : result;
        }

        private static BitSet escaped(char name) {
            String digits = "0123456789";
            String word = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_" + digits;
            return switch (name) {
                case 'd' -> characters(digits);
                case 'D' -> without(ADDRESS, characters(digits));
                case 'w' -> characters(word);
                case 'W' -> without(ADDRESS, characters(word));
                case 's' -> new BitSet();
                case 'S' -> ADDRESS;
                default -> characters(String.valueOf(name));
            };
        }

        private char next() {
            char character = this.text.charAt(this.index);
            this.index++;
            return character;
        }

        private boolean peek(char expected) {
            return this.index < this.text.length() && this.text.charAt(this.index) == expected;
        }
    }
}
