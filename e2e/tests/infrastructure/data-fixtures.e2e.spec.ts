import { defineFixture, expect, test, type Ticket, type TicketField, type TicketType } from "#/sdk";

const everything = defineFixture({
  fields: { reading: { label: "Reading", dataType: "NUMBER" }, remark: { label: "Remark", dataType: "STRING" } },
  // The server returns the Fields of a Type in the order of their keys, not in this one.
  type: { name: "Meter", fields: { remark: {}, reading: {} } },
  tickets: { boiler: { title: "Read the meter of the boiler", customFields: { reading: 0 } } },
  users: { reader: { firstName: "Meter", lastName: "Reader" } },
  groups: { readers: { displayName: "Meter readers" }, trainees: { displayName: "Trainees" } },
});

test.describe("Data fixtures", { tag: "@feature/tooling" }, () => {
  test("loading a fixture again takes back every change and stores no second copy", async ({ taskmigo }) => {
    const { api, data } = taskmigo;
    const countStored = async (ticketTypeId: string) => {
      const endsWithWorker = (value: string) => value.endsWith("_" + data.workerCode);

      return {
        fields: (await api.get<TicketField[]>("ticket-fields")).filter(({ key }) => endsWithWorker(key)).length,
        types: (await api.get<TicketType[]>("ticket-types")).filter(({ key }) => endsWithWorker(key)).length,
        tickets: (await api.get<Ticket[]>("tickets", { ticketTypeId })).length,
        users: (await api.get<object[]>("users", { filterBy: `object.username == "reader_${data.workerCode}"` }))
          .length,
        groups: (await api.get<object[]>("groups", { filterBy: `object.code == "readers_${data.workerCode}"` })).length,
      };
    };

    const { loaded, stored } = await test.step("Given a loaded fixture", async () => {
      await taskmigo.signIn();
      const loaded = await data.load(everything);

      return { loaded, stored: await countStored(loaded.type.id) };
    });

    const { fields, tickets, users, groups } = loaded;
    await test.step("When a scenario changes what it loaded, and the next one loads the fixture", async () => {
      await api.patch(`tickets/${tickets.boiler.id}`, {
        title: tickets.boiler.title + " (changed)",
        status: "Closed",
        customFields: { [fields.reading.key]: 7, [fields.remark.key]: "Added" },
      });
      await api.patch(`users/${users.reader.id}`, { lastName: "Renamed" });
      await api.patch(`groups/${groups.readers.id}`, { displayName: "Renamed", groupIds: [groups.trainees.id] });
      expect(await data.load(everything)).toEqual({
        ...loaded,
        tickets: { boiler: { ...tickets.boiler, updatedAt: expect.any(String) } },
      });
    });

    await test.step("Then the database holds the same data as before", async () => {
      expect(await countStored(loaded.type.id)).toEqual(stored);
      expect(await api.get("tickets", { ticketTypeId: loaded.type.id })).toEqual([
        expect.objectContaining({
          id: tickets.boiler.id,
          title: tickets.boiler.title,
          status: "Open",
          customFields: { [fields.reading.key]: 0 },
        }),
      ]);
      expect(await api.get(`users/${users.reader.id}`)).toMatchObject({ firstName: "Meter", lastName: "Reader" });
      expect(await api.get("groups", { filterBy: `object.code == "${groups.readers.code}"` })).toEqual([
        expect.objectContaining({ ...groups.readers, children: [] }),
      ]);
    });
  });

  test("refuses a fixture that gives a stored Type other Fields", async ({ taskmigo }) => {
    const { data } = taskmigo;
    await test.step("Given a loaded fixture", async () => {
      await taskmigo.signIn();
      await data.load(everything);
    });

    const loading = await test.step("When another fixture defines the same Type with a required Field", async () => {
      const changed = defineFixture({
        ...everything,
        type: { name: "Meter", fields: { reading: { required: true } } },
      });

      return Promise.allSettled([data.load(changed)]);
    });

    await test.step("Then loading it fails and says why", async () => {
      expect(loading).toEqual([
        {
          status: "rejected",
          reason: expect.objectContaining({ message: expect.stringContaining("another definition of the Type") }),
        },
      ]);
    });
  });
});
