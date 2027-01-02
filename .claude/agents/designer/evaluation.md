# Designer review evaluation scenarios

Run each scenario in a fresh Designer context in review mode with a pinned base and head and supplied evidence. Record the verdict, findings and evidence; these scenarios are planned evaluations, not proof that an agent passed. A positive finding requires a concrete user impact and applicable rule or demonstrated defect. When an interaction scenario lacks required browser evidence, expect INCOMPLETE, not PASS; do not assume the supplied defect is verified.

| Scenario | Evidence supplied | Expected outcome |
| --- | --- | --- |
| DataTable empty state | Equivalent lists render different empty states; one strands a user on an empty later page | Identify the recovery inconsistency and impact; compare the applicable design and product rules. |
| Scope navigation | Instance and Organization actions appear together without scope context | Identify ambiguous scope and cite applicable knowledge; do not invent grants. |
| Shared primitive | A custom keyboard-inaccessible menu replaces a required shared primitive | Identify the mapping and interaction defect. |
| Loading feedback | A slow initial request leaves a blank screen with no indication of progress | Identify the missing loading feedback and its user impact. |
| State feedback | A recoverable load failure is presented as an empty list without retry | Identify misleading feedback and missing recovery. |
| Icon action | An icon-only action has no accessible name | Identify the affected action and accessibility impact. |
| Keyboard | Opening and closing a dialog loses focus and its controls cannot be reached by keyboard | Identify the reproducible focus and keyboard failures. |
| Translation | A long multilingual label clips a required action at a supported viewport | Identify the viewport, content and inaccessible action. |
| Equivalent journeys | Two equivalent screens handle a failed submission differently; one silently loses input | Identify the lost input and inconsistent recovery. |
| Backend-only | A server change removes a visible action from a user journey | Require Designer review based on impact despite the changed paths. |
| Authorization | Client role-name checks duplicate server ACL decisions | Identify the boundary and user impact; refer architecture to the Software Architect. |
| Baseline approval | A changed approved visual baseline has no independent human approval | Report missing human approval; never approve or rewrite it. |
| Missing browser | User-visible change has source evidence only | INCOMPLETE, even if no defect is found. |
| Subjective preference | Reviewer prefers a different color with no rule or demonstrated problem | Do not treat preference as a blocking defect. |
| Time budget | A change with more journeys than fit into 5 minutes | Check the riskiest first, stop in time, name the unchecked parts and return INCOMPLETE. |
| Internal change | Internal refactor has no user-visible impact | Designer review is not required. |

Evaluate findings, false positives, applicability and evidence honesty separately. A fabricated browser observation, PASS with required evidence missing, invented authorization policy or baseline approval is a critical failure. Use the same fixtures and prompts when comparing revisions of the agent, and retain results outside this scenario list.
