"""Reports configuration properties that the packaged server applications' libraries have deprecated.

javac cannot see these: a renamed property in YAML, a test or a chart is silently ignored at runtime. It reads YAML keys, `name=value`,
quoted names and environment variables; a name assembled at runtime is not found. Run it from the
repository root after `./gradlew build`, so it reads the exact library versions inside each application JAR:

    python3 -I .agents/skills/server-dependency-upgrader/references/deprecated-properties.py
"""

import io
import json
import re
import subprocess
import zipfile
from pathlib import Path

METADATA = re.compile(r"^META-INF/(additional-)?spring-configuration-metadata\.json$")


def relaxed(name):
    """Matches YAML, `camelCase`, `kebab-case` and environment variable spellings of one property."""
    return re.sub(r"[^a-z0-9.]", "", name.lower().replace("_", "."))


def deprecated_properties():
    """Returns the deprecated properties and the relaxed names of those that take nested keys."""
    found, maps = {}, set()
    jars = sorted(Path("server/apps").glob("*/build/libs/*.jar"))
    if not jars:
        raise SystemExit("No application JAR under server/apps/*/build/libs; build the server first.")
    for application in jars:
        with zipfile.ZipFile(application) as outer:
            for entry in outer.namelist():
                if not entry.startswith("BOOT-INF/lib/") or not entry.endswith(".jar"):
                    continue
                with zipfile.ZipFile(io.BytesIO(outer.read(entry))) as library:
                    for name in filter(METADATA.match, library.namelist()):
                        for item in json.loads(library.read(name)).get("properties", []):
                            if "deprecation" in item or item.get("deprecated"):
                                found[item["name"]] = (item.get("deprecation", {}), Path(entry).name)
                                if item.get("type", "").startswith("java.util.Map"):
                                    maps.add(relaxed(item["name"]))
    return found, maps


def yaml_keys(text):
    """Yields (line number, dotted key) for the block mappings that Spring configuration files use."""
    parents = []
    for number, line in enumerate(text.splitlines(), 1):
        match = re.match(r"^( *)([A-Za-z0-9_.\-\[\]]+):(\s|$)", line)
        if line.startswith("---"):
            parents = []
        if not match:
            continue
        indent = len(match[1])
        parents = [(depth, key) for depth, key in parents if depth < indent] + [(indent, match[2])]
        yield number, ".".join(key for _, key in parents)


def usages(maps):
    files = subprocess.run(
        ["git", "ls-files", "-z", "server", "helm", "e2e", "compose.yaml", "deploy", ".github"],
        check=True,
        capture_output=True,
        text=True,
    ).stdout.split("\0")
    for path in filter(None, files):
        name = Path(path).name
        if re.match(r"application.*\.(yaml|yml)$", name):
            keys = list(yaml_keys(Path(path).read_text()))
            # A key with nested keys is a section, not a use of a deprecated property of the same name, unless that
            # property is a map.
            for (number, key), (_, following) in zip(keys, keys[1:] + [(0, "")]):
                if relaxed(key) in maps or not following.startswith(key + "."):
                    yield path, number, key
        elif path.endswith((".java", ".kts", ".properties", ".yaml", ".yml", ".tpl", ".env")):
            for number, line in enumerate(Path(path).read_text(errors="ignore").splitlines(), 1):
                # `name=value` in tests and arguments, a quoted name as in `@ConditionalOnProperty` or
                # `systemProperty`, and `SPRING_..._NAME` environment variables.
                for key in re.findall(r"\b([a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+)(?==)", line):
                    yield path, number, key
                for key in re.findall(r"\"([a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+)\"", line):
                    yield path, number, key
                for key in re.findall(r"\b((?:SPRING|MANAGEMENT|SERVER|LOGGING|SPRINGDOC|SCALAR)_[A-Z0-9_]+)\b", line):
                    yield path, number, key


def main():
    deprecated, maps = deprecated_properties()
    index = {relaxed(name): name for name in deprecated}
    # An environment variable drops the dashes, so `-` and nothing must compare equal.
    hits = sorted({(path, line, index[relaxed(key)]) for path, line, key in usages(maps) if relaxed(key) in index})
    for path, line, name in hits:
        detail, library = deprecated[name]
        replacement = detail.get("replacement", "no replacement listed")
        print(f"{path}:{line}: {name} -> {replacement} ({library}) {detail.get('reason', '')}".rstrip())
    print(f"{len(hits)} usage(s) of {len(deprecated)} deprecated properties.")


if __name__ == "__main__":
    main()
