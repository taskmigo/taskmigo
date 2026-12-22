"""Validate the repository's minimal OKF authoring profile with the existing YAML toolchain."""
from pathlib import Path
import re
import subprocess

import yaml
from yamllint import linter
from yamllint.config import YamlLintConfig


ROOT = Path(__file__).resolve().parents[2]
TYPES = {
    "Product Specification",
    "UI Specification",
    "Design System",
    "Architecture",
    "Engineering Standard",
    "Runbook",
    "User Guide",
    "Evidence",
}
TAG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
PRODUCT_SECTIONS = {
    "Overview",
    "Actors and Permissions",
    "Business Model",
    "Lifecycle",
    "Business Rules",
    "Functional Requirements",
    "User Experience",
    "Acceptance Criteria",
    "Open Decisions",
    "Scope boundaries",
}


def validate_document(path, content):
    parts = content.splitlines()
    if not parts or parts[0] != "---" or "---" not in parts[1:]:
        raise ValueError("missing YAML frontmatter")
    end = parts.index("---", 1)
    frontmatter = "\n".join(parts[:end]) + "\n"
    problems = list(linter.run(frontmatter, YamlLintConfig(file=str(ROOT / ".yamllint"))))
    if problems:
        raise ValueError(str(problems[0]))
    metadata = yaml.safe_load(frontmatter)
    if not isinstance(metadata, dict):
        raise ValueError("frontmatter must be a mapping")
    for key in ("title", "description"):
        if not isinstance(metadata.get(key), str) or not metadata[key].strip():
            raise ValueError(f"missing or invalid {key}")
    if path == "docs/index.md":
        if metadata.get("okf_version") != "0.3" or "type" in metadata:
            raise ValueError("invalid OKF bundle metadata")
        return
    if not isinstance(metadata.get("type"), str) or metadata["type"] not in TYPES:
        raise ValueError("invalid concept type")
    tags = metadata.get("tags")
    if (
        not isinstance(tags, list)
        or not tags
        or any(not isinstance(tag, str) or not TAG.fullmatch(tag) for tag in tags)
        or len(set(tags)) != len(tags)
    ):
        raise ValueError("tags must be unique, nonempty kebab-case strings")
    if path.startswith("docs/product/"):
        if metadata["type"] not in {"Product Specification", "UI Specification"}:
            raise ValueError("invalid product concept type")
        headings = set(re.findall(r"^## (.+)$", "\n".join(parts[end + 1 :]), re.MULTILINE))
        required = {"Overview", "Acceptance Criteria"}
        if metadata["type"] == "UI Specification":
            required.add("User Experience")
        else:
            required.update(("Actors and Permissions", "Functional Requirements"))
        if not required <= headings:
            raise ValueError(f"missing product sections: {sorted(required - headings)}")
        if headings - PRODUCT_SECTIONS:
            raise ValueError(f"unknown product sections: {sorted(headings - PRODUCT_SECTIONS)}")


def main():
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
    paths = [
        path for path in tracked
        if path.startswith("docs/") and path.endswith(".md") and not path.startswith("docs/archive/")
    ]
    if "docs/index.md" not in paths or "docs/README.md" in paths:
        raise SystemExit("Expected one canonical OKF bundle entry point: docs/index.md")
    errors = []
    for path in paths:
        try:
            validate_document(path, (ROOT / path).read_text(encoding="utf-8"))
        except (ValueError, yaml.YAMLError) as error:
            errors.append(f"{path}: {error}")
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Validated OKF bundle and {len(paths) - 1} active knowledge concepts")


if __name__ == "__main__":
    main()
