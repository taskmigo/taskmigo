"""Negative fixtures for the knowledge metadata and product authoring profile."""
import unittest

from knowledge_metadata import validate_document


VALID = """---
type: Product Specification
title: Example
description: Example business capability.
tags:
  - example
---

# Example

## Overview

Purpose.

## Actors and Permissions

Authorized actor.

## Functional Requirements

Create a resource.

## Acceptance Criteria

Creation is atomic.
"""


class KnowledgeMetadataTest(unittest.TestCase):
    def test_valid_product(self):
        validate_document("docs/product/example.md", VALID)

    def test_invalid_metadata_and_sections(self):
        for content in (
            VALID.removeprefix("---\n"),
            VALID.replace("type: Product Specification", "type: Unknown"),
            VALID.replace("title: Example", "title: Example\ntitle: Duplicate"),
            VALID.replace("  - example", "  - Example Tag"),
            VALID.replace("## Functional Requirements", "## Implementation"),
            VALID.replace("## Acceptance Criteria", "## Acceptance"),
        ):
            with self.subTest(content=content), self.assertRaises(ValueError):
                validate_document("docs/product/example.md", content)

    def test_bundle_metadata(self):
        validate_document(
            "docs/index.md",
            '---\nokf_version: "0.3"\ntitle: Example\ndescription: Example bundle.\n---\n# Index\n',
        )
        with self.assertRaises(ValueError):
            validate_document("docs/index.md", VALID)


if __name__ == "__main__":
    unittest.main()
