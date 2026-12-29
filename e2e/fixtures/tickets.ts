import { defineFixture } from "#/sdk";

// Fields alone.

export const effort = defineFixture({ fields: { effort: { label: "Estimated hours", dataType: "NUMBER" } } });

export const inspectorField = defineFixture({
  fields: { inspector: { label: "Inspector estimate", dataType: "NUMBER" } },
});

// Tickets of the installed Type "Task".

export const tasks = defineFixture({
  tickets: {
    laptop: { title: "Order a laptop" },
    keyboard: { title: "Order a keyboard" },
  },
});

/** A Ticket to talk about. */
export const outage = defineFixture({ tickets: { gateway: { title: "Find out why the gateway failed" } } });

export const remoteImage = "https://e2e-image.invalid/picture.png";

export const untrustedMarkdown = [
  "**Safe content**",
  '<span data-e2e-raw-html="true">Raw HTML marker</span>',
  "<script>document.title = 'Unexpected script execution'</script>",
  "[Unsafe link](javascript:void%280%29)",
  "[Safe local link](/work/tickets)",
  `![Remote image reference](${remoteImage})`,
].join("\n\n");

export const untrustedReport = defineFixture({
  tickets: { report: { title: "Report from a stranger", customFields: { description: untrustedMarkdown } } },
});

// Types, some of them with Tickets.

/** The simplest Type: it has no Fields. */
export const repairType = defineFixture({ type: { name: "Repair" } });

export const repairs = defineFixture({
  ...repairType,
  tickets: {
    projector: { title: "Projector shows no picture" },
    printer: { title: "Printer jams on every page" },
  },
});

export const incident = defineFixture({
  type: { name: "Incident" },
  tickets: { elevator: { title: "Elevator is stuck" } },
});

/** The scenario creates this Type on the page, with the installed Field "description". */
export const equipment = defineFixture({
  type: { name: "Equipment" },
  tickets: { drill: { title: "Lend the drill" } },
});

/** The scenario creates the Type of this Ticket on the page. */
export const productIssue = defineFixture({
  fields: { components: { label: "Components", dataType: "ENUM" } },
  type: { name: "Product issue" },
  tickets: { login: { title: "Login fails" } },
});

export const accessRequest = defineFixture({
  fields: {
    remote: { label: "Remote work", dataType: "BOOLEAN" },
    approved: { label: "Approved", dataType: "BOOLEAN" },
    urgency: { label: "Urgency", dataType: "ENUM" },
  },
  type: {
    name: "Access request",
    fields: {
      remote: {},
      approved: { required: true },
      urgency: {
        constraints: {
          options: [
            { key: "low", labels: { en: "Low" } },
            { key: "high", labels: { en: "High" } },
          ],
        },
      },
    },
  },
  tickets: {
    vpn: { title: "Access to the network", customFields: { remote: false, approved: false, urgency: "low" } },
  },
});

export const estimates = defineFixture({
  fields: { estimate: { label: "Search estimate", dataType: "NUMBER" } },
  type: { name: "Work order", fields: { estimate: {} } },
  tickets: {
    high: { title: "Move the server room", customFields: { estimate: 5 } },
    low: { title: "Label the cables", customFields: { estimate: 0 } },
    missing: { title: "Paint the hallway" },
    closed: { title: "Replace the door", status: "Closed", customFields: { estimate: 9 } },
  },
});

export const release = defineFixture({
  fields: { released_at: { label: "Release", dataType: "DATETIME" } },
  type: { name: "Release", fields: { released_at: {} } },
});

export const archive = defineFixture({
  fields: { candidate: { label: "Archive candidate", dataType: "STRING" } },
  type: { name: "Archive", fields: { candidate: {} } },
});

export const remarkType = defineFixture({
  fields: { remark: { label: "Remark", dataType: "STRING" } },
  type: { name: "Remark", fields: { remark: {} } },
});

/** One Field of each data type. All but the Boolean and the UUID have limits. */
export const everyDataType = defineFixture({
  fields: {
    text: { label: "Text", dataType: "STRING" },
    number: { label: "Number", dataType: "NUMBER" },
    flag: { label: "Flag", dataType: "BOOLEAN" },
    date: { label: "Date", dataType: "DATE" },
    time: { label: "Time", dataType: "DATETIME" },
    uuid: { label: "UUID", dataType: "UUID" },
    level: { label: "Level", dataType: "ENUM" },
  },
  type: {
    name: "Measurement",
    fields: {
      text: { constraints: { minLength: 0, maxLength: 3 } },
      number: { constraints: { minimum: 0, maximum: 10 } },
      flag: {},
      date: { constraints: { minimum: "2026-10-10", maximum: "2026-10-20" } },
      time: { constraints: { minimum: "2026-10-10T00:00:00Z", maximum: "2026-10-20T00:00:00Z" } },
      uuid: {},
      level: {
        constraints: {
          options: [
            { key: "LOW", labels: { en: "LOW" } },
            { key: "HIGH", labels: { en: "HIGH" } },
          ],
        },
      },
    },
  },
});

/** A saved zero and a saved No, and a note that nobody wrote. */
export const inspection = defineFixture({
  fields: {
    finding: { label: "Finding", dataType: "STRING" },
    score: { label: "Score", dataType: "NUMBER" },
    passed: { label: "Passed", dataType: "BOOLEAN" },
    note: { label: "Note", dataType: "STRING" },
  },
  type: { name: "Inspection", fields: { finding: { required: true }, score: {}, passed: {}, note: {} } },
  tickets: {
    kitchen: { title: "Inspect the kitchen", customFields: { finding: "Loose cable", score: 0, passed: false } },
  },
});

/** Scores from zero through ten, which a survey may leave out. */
const scores = {
  fields: { score: { label: "Score", dataType: "NUMBER" } },
  rules: { score: { constraints: { minimum: 0, maximum: 10 } } },
} as const;

export const surveyType = defineFixture({
  fields: scores.fields,
  type: { name: "Survey", fields: scores.rules },
});

/** The only Ticket of its Type. */
export const survey = defineFixture({
  fields: scores.fields,
  type: { name: "Kitchen survey", fields: scores.rules },
  tickets: { kitchen: { title: "Survey of the kitchen", customFields: { score: 5 } } },
});

/** The only Tickets of their Type. */
export const surveys = defineFixture({
  fields: scores.fields,
  type: { name: "Outdoor survey", fields: scores.rules },
  tickets: {
    lowest: { title: "Survey of the canteen", customFields: { score: 0 } },
    highest: { title: "Survey of the garden", customFields: { score: 10 } },
    unanswered: { title: "Survey of the garage", customFields: { score: null } },
  },
});

export const riskAssessment = defineFixture({
  fields: { risk: { label: "Risk score", dataType: "NUMBER" } },
  type: { name: "Risk assessment", fields: { risk: { required: true, constraints: { minimum: 0, maximum: 10 } } } },
  tickets: { warehouse: { title: "Assess the warehouse", customFields: { risk: 0 } } },
});
