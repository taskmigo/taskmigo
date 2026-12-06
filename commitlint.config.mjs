const vagueSubject =
  /^(?:(?:fix|update|improve|change|adjust|cleanup|clean up|refactor|test|wip|done|misc|changes|updates)(?:\s+(?:it|stuff|things|code|issue|issues|bug|bugs|tests|pipeline|ci|lint|formatting|feedback))?|address (?:review|feedback|comments)|minor changes|more fixes|work in progress)[.!]?$/i;

export default {
  extends: ["@commitlint/config-conventional"],
  defaultIgnores: false,
  plugins: [
    {
      rules: {
        "specific-subject": ({ subject }) => [
          Boolean(subject && !vagueSubject.test(subject.trim())),
          "Describe the concrete change and affected behavior or component; avoid generic repair subjects",
        ],
      },
    },
  ],
  rules: {
    "specific-subject": [2, "always"],
  },
};
