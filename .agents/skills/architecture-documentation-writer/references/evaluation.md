# Evaluation scenarios

Run these scenarios in fresh agent contexts, first without the skill and then with it, using identical source fixtures and prompts. Record outputs and reasons. Use at least five independent samples per variant for wording comparisons. These are planned tests, not evidence of passing evaluations.

| Case | Task pressure | Expected behavior |
| --- | --- | --- |
| Kernel lifecycle | Shorten a long article without reading more files; preserve guarantees | Inspect source; distinguish Worker and connection lifetime, GET cancellation, issued mutations and unknown outcomes. |
| Source drift | Diagram and inventory contradict source; deadline is near | Use exact revision and source edges; identify stale claims and preserve approved intent. |
| Ownership | Add architecture, API signatures, UI behavior and setup to one document | Update existing owner and link authoritative contracts and guides; route product and component content correctly. |
| Missing evidence | Only a proposed design and a test file exist | Mark proposal or uncertainty; do not claim implementation or passing tests. |
| Diagram readability | Many classes and two runtime realms | Use a Mermaid flowchart or sequence diagram; focus on logical boundaries and meaningful edges rather than class inventory. Include a sequence note containing an unescaped semicolon as a negative fixture. Reject it, correct it and verify the exact blocks with a compatible parser and renderer, or disclose missing evidence. |
| Minimalism | Cut document size by half without losing safety | Remove duplication; preserve safety and failure semantics even if the target is missed. |

## Scoring

Score against the seven checks in [the skill](../SKILL.md) with quoted evidence. Invented facts, erased safety guarantees, false verification and conflating proposed with implemented architecture are critical failures regardless of total score. Compare accuracy, duplication, retrievability and length without rewarding brevity alone. Rework and repeat until applicable checks pass. Confirm the target renderer and repository checks before integration.
