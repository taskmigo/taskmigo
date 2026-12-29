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

export const riskAssessment = defineFixture({
  fields: { risk: { label: "Risk score", dataType: "NUMBER" } },
  type: { name: "Risk assessment", fields: { risk: { required: true, constraints: { minimum: 0, maximum: 10 } } } },
  tickets: { warehouse: { title: "Assess the warehouse", customFields: { risk: 0 } } },
});
