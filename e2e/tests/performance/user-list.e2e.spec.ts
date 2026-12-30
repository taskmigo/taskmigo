import { accepted, defineFixture, expect, test } from "#/sdk";

const MAXIMUM_PAGE_SIZE = 100;
const SAMPLE_COUNT = 7;
const MAXIMUM_PAGE_SLOWDOWN_FACTOR = 10;
const MAXIMUM_PAGE_FIXED_OVERHEAD_MS = 20;

const listedUsers = defineFixture({
  users: Object.fromEntries(
    Array.from({ length: MAXIMUM_PAGE_SIZE + 2 }, (_, index) => [
      "listed" + index,
      { firstName: "Listed", lastName: "User " + index },
    ]),
  ),
});

const median = (values: number[]): number => {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

test.describe("User list performance", { tag: ["@feature/people", "@feature/search"] }, () => {
  // Other scenarios would distort the measurement.
  test("keeps maximum-page server execution time bounded", { lock: "-exclusive-" }, async ({ taskmigo }, testInfo) => {
    const { api, data } = taskmigo;
    const measure = async (pageSize: number) => {
      const answer = await api.send("GET", "users", { params: { pageSize } });
      accepted(answer);
      const { duration } = answer.body.meta.execution;
      expect(duration).toEqual(expect.any(Number));

      return duration;
    };
    await taskmigo.signIn();

    await test.step(`Load ${MAXIMUM_PAGE_SIZE + 2} users`, async () => data.load(listedUsers));

    await test.step("Warm up request shapes", async () => {
      await measure(1);
      await measure(MAXIMUM_PAGE_SIZE);
    });

    const singleItemDurations: number[] = [];
    const maximumPageDurations: number[] = [];
    await test.step("Collect server execution samples", async () => {
      for (let sample = 0; sample < SAMPLE_COUNT; sample += 1) {
        singleItemDurations.push(await measure(1));
        maximumPageDurations.push(await measure(MAXIMUM_PAGE_SIZE));
      }
    });

    const singleItemMedian = median(singleItemDurations);
    const maximumPageMedian = median(maximumPageDurations);
    await testInfo.attach("server-execution-timings.json", {
      body: JSON.stringify(
        {
          maximumPageSize: MAXIMUM_PAGE_SIZE,
          singleItemDurations,
          maximumPageDurations,
          singleItemMedian,
          maximumPageMedian,
        },
        null,
        2,
      ),
      contentType: "application/json",
    });

    expect(maximumPageMedian).toBeLessThanOrEqual(
      singleItemMedian * MAXIMUM_PAGE_SLOWDOWN_FACTOR + MAXIMUM_PAGE_FIXED_OVERHEAD_MS,
    );
  });
});
