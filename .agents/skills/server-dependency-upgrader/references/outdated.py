"""Compares every version the server declares with the newest release in its official registry.

Run from the repository root. Libraries and plugins without a version come from a BOM and are not listed.

    python3 -I .agents/skills/server-dependency-upgrader/references/outdated.py

The output is a starting point, not a decision: read the release notes and the constraints in SKILL.md first.
"""

import json
import re
import time
import tomllib
import urllib.error
import urllib.request
import xml.etree.ElementTree
from pathlib import Path

CENTRAL = "https://repo.maven.apache.org/maven2"
PORTAL = "https://plugins.gradle.org/m2"
PRE_RELEASE = re.compile(r"(?i)(alpha|beta|snapshot|preview|[.-](rc|cr|m|ea)[.-]?\d*($|[.-]))")


def fetch(url):
    for attempt in range(6):
        try:
            with urllib.request.urlopen(url, timeout=60) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == 5:
                raise
            time.sleep(10 * (attempt + 1))


def newest(registry, module, current):
    group, artifact = module.split(":")
    url = f"{registry}/{group.replace('.', '/')}/{artifact}/maven-metadata.xml"
    versions = [node.text for node in xml.etree.ElementTree.fromstring(fetch(url)).iter("version")]
    # Stay in the channel already in use: a `-jre` or `-alpha` build is only replaced by the same kind.
    suffix = re.search(r"-[A-Za-z]+$", current)
    candidates = [
        version
        for version in versions
        if (version.endswith(suffix[0]) if suffix else not PRE_RELEASE.search(version))
    ]
    return max(candidates, key=order)


def declared(catalog):
    """Yields (version key, registry, module) once for every version the catalog pins."""
    seen = set()
    # Plugins first: a plugin library that shares the version can lag behind on Maven Central.
    for section, registry in (("plugins", PORTAL), ("libraries", CENTRAL)):
        for entry in catalog.get(section, {}).values():
            key = entry.get("version", {}).get("ref") if isinstance(entry.get("version"), dict) else None
            if key is None or key in seen:
                continue
            seen.add(key)
            module = entry["module"] if section == "libraries" else f"{entry['id']}:{entry['id']}.gradle.plugin"
            yield key, registry, module
    # Pinned in the catalog but consumed as a tool version by the root build.
    yield "checkstyle", CENTRAL, "com.puppycrawl.tools:checkstyle"


def order(version):
    return [int(part) for part in re.findall(r"\d+", version)]


def report(name, current, lookup):
    """Prints one row; a registry that cannot be read leaves that row unchecked instead of ending the run."""
    try:
        latest = lookup()
    except (OSError, ValueError, xml.etree.ElementTree.ParseError) as error:
        print(f"{name:32} {current:16} NOT CHECKED: {error}")
        return
    print(f"{name:32} {current:16} {latest:16} {'UPGRADE' if order(latest) > order(current) else ''}")


def main():
    catalog = tomllib.loads(Path("server/gradle/libs.versions.toml").read_text())
    versions = catalog["versions"]
    covered = set()
    for key, registry, module in declared(catalog):
        covered.add(key)
        report(key, versions[key], lambda: newest(registry, module, versions[key]))
    for key in sorted(set(versions) - covered):
        print(f"{key:32} {versions[key]:16} NOT CHECKED: add its module to outdated.py")
    wrapper = Path("server/gradle/wrapper/gradle-wrapper.properties").read_text()
    report(
        "gradle-wrapper",
        re.search(r"gradle-([\d.]+)-bin", wrapper)[1],
        lambda: json.loads(fetch("https://services.gradle.org/versions/current"))["version"],
    )
    for build in sorted(Path("server").rglob("*.gradle.kts")):
        for version in re.findall(r'jmhVersion = "([^"]+)"', build.read_text()):
            report("jmhVersion", version, lambda: newest(CENTRAL, "org.openjdk.jmh:jmh-core", version))


if __name__ == "__main__":
    main()
