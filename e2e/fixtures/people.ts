import { defineFixture } from "#/sdk";

export const ana = defineFixture({ users: { ana: { firstName: "Ana", lastName: "Silva" } } });

export const colleagues = defineFixture({
  users: {
    colleague_ben: { firstName: "Ben", lastName: "Okoro" },
    colleague_clara: { firstName: "Clara", lastName: "Weiss" },
  },
});

export const leavers = defineFixture({
  users: {
    dan: { firstName: "Dan", lastName: "Moreau" },
    eva: { firstName: "Eva", lastName: "Lind" },
  },
});

export const groups = defineFixture({
  groups: {
    company: { displayName: "Company" },
    office: { displayName: "Office" },
  },
});

/** Administers a new Organization in every run, so do not expect this User to have no access. */
export const organizer = defineFixture({ users: { organizer: { firstName: "Nora", lastName: "Haddad" } } });

/** An administrator of an Organization, and a person who may do there only what the administrator allows. */
export const organizationPeople = defineFixture({
  users: {
    administrator: { firstName: "Olga", lastName: "Novak" },
    member: { firstName: "Milo", lastName: "Adler" },
  },
});

/** Two managers, each of a new Organization, and a person who has nothing anywhere. */
export const managedPeople = defineFixture({
  users: {
    first_manager: { firstName: "Priya", lastName: "Raman" },
    second_manager: { firstName: "Jonas", lastName: "Berg" },
    member: { firstName: "Milo", lastName: "Adler" },
  },
});
