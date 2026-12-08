package io.taskmigo.foundation.spring;

import com.google.re2j.Pattern;
import com.google.re2j.PatternSyntaxException;
import jakarta.validation.ConstraintDeclarationException;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.constraints.Pattern.Flag;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/// Replaces the Jakarta Pattern validator with RE2/J full-string matching.
/// Unsupported Java flags or regex syntax fail closed; no backtracking fallback is permitted.
public final class Re2PatternValidator
    implements ConstraintValidator<jakarta.validation.constraints.Pattern, CharSequence>
{

    private @Nullable Pattern compiled;

    @Override
    public void initialize(jakarta.validation.constraints.Pattern constraint) {
        int flags = 0;
        for (Flag flag : constraint.flags()) {
            flags |= switch (flag) {
                case CASE_INSENSITIVE -> Pattern.CASE_INSENSITIVE;
                case MULTILINE -> Pattern.MULTILINE;
                case DOTALL -> Pattern.DOTALL;
                default -> throw new ConstraintDeclarationException("Unsupported RE2/J Pattern flag: " + flag);
            };
        }
        try {
            this.compiled = Pattern.compile(constraint.regexp(), flags);
        } catch (PatternSyntaxException exception) {
            throw new ConstraintDeclarationException("Pattern must use RE2/J syntax", exception);
        }
    }

    @Override
    public boolean isValid(@Nullable CharSequence value, ConstraintValidatorContext context) {
        return value == null || Objects.requireNonNull(this.compiled).matcher(value).matches();
    }
}
