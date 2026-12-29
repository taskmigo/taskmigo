---
type: Evidence
title: "CI performance observations"
description: "Measured CI performance observations and limitations."
tags:
  - ci
  - performance
---

# CI performance observations

## Qodana

Measured reference (December 2026, PR #403): original native job 312 s; shared Gradle cache 213 s; temporary PR-scoped native analysis cache 148 s on a same-revision warm rerun and 181 s on a workflow-only revision. These warm runs used experimental cache keys, not a verified default-branch restore. The final tracked-input namespace was stable across workflow-only revisions; cold native samples were 227 s and 178 s. On the profiled native cold run, analysis averaged 96.2% CPU utilization across four vCPUs, with no swap and no analysis-stage I/O wait; engine-specific GC was not established. Do not tune heap or increase concurrency solely from these samples. The Docker comparison used the same linter build and reported zero findings but took 345 s versus 178 s for native, with 917 versus 58 Gradle download log entries; retain native mode. See [warm benchmark](https://github.com/taskmigo/taskmigo/actions/runs/48262039470/attempts/2), [native profiling](https://github.com/taskmigo/taskmigo/actions/runs/48272658789), and [Docker benchmark](https://github.com/taskmigo/taskmigo/actions/runs/48274236867). These are observed runner timings, not guaranteed production latency. Subsequent default-branch cache restore exposed a correctness problem: PR #428 repeatedly reported 3,570 findings and 1,817 unresolved library roots with the shared analysis cache. In [PR #430](https://github.com/taskmigo/taskmigo/pull/430), [run 48525353180](https://github.com/taskmigo/taskmigo/actions/runs/48525353180) retained the same Gradle dependency cache key, disabled only analysis caching, and passed with zero findings, one unresolved-root warning, successful SARIF upload and a 247 s Qodana job. The experiment supports stale analysis state as the failure trigger; the exact internal invalidation defect remains unconfirmed. Favor cold analysis correctness over the faster failing warm runs. Verify the repair after integration.

## Kubernetes integration

Observed CI evidence from December 2026 ([PR #405](https://github.com/taskmigo/taskmigo/pull/405)):

- The [historical baseline](https://github.com/taskmigo/taskmigo/actions/runs/48049954028) took 301 s. The [best pre-pnpm observation](https://github.com/taskmigo/taskmigo/actions/runs/48321638908) took 196 s (34.9% shorter).
- The [full pnpm migration run](https://github.com/taskmigo/taskmigo/actions/runs/48326671678) passed at 218 s for integration, with 3.3 s E2E package installation, 62.9 s E2E preparation and 104.5 s Docker building. Version tests passed 36/36.
- Browser binary caching was rejected: [cold](https://github.com/taskmigo/taskmigo/actions/runs/48328405971/attempts/1) took 236 s and [warm](https://github.com/taskmigo/taskmigo/actions/runs/48328405971/attempts/2) took 223 s. The 293 MiB warm cache reduced E2E preparation to 54.7 s but did not improve total job time against the 218 s reference.
- The [two-operation BuildKit trial](https://github.com/taskmigo/taskmigo/actions/runs/48331243914) took 239 s for integration; the separate Server job encountered Maven Central HTTP 429. A fixed solver limit did not demonstrate a total-duration improvement.
- The [Minikube 1.39.0 and Kubernetes 1.37.4 upgrade](https://github.com/taskmigo/taskmigo/actions/runs/48333130126) passed all CI, including 11 browser E2E tests, with a cold integration duration of 286 s. Docker building took 81.2 s, while E2E setup took 181 s, including 115 s downloading 33.6 MB from an Ubuntu APT mirror. The new cluster cache was saved successfully.

These observations are not controlled repeated benchmarks and do not establish a guaranteed speedup for the final configuration. Do not use a best historical sample as the final runtime. Keep the migration and cluster upgrade for reproducibility and verified compatibility. Remove the exploratory browser cache, solver limit and temporary resource sampler; retain the benchmark evidence in the linked historical runs. Do not delete remote caches manually. Additional optimization is outside this PR's final scope.

## Waiting time of a pull request (26–28 December 2026)

A sample of all 196 CI runs in 48 hours, before the slow jobs were divided. Runs older than two days are deleted, so the sample cannot be extended.

- A full pull request run took a median of 13 minutes. Of the successful ones, 10% took more than 15. Production E2E finished last in 37 of 44 successful full runs. Median job times: Production E2E 11.8 minutes, Sandbox E2E 9.0, UI Visual 8.5, Server 6.8, modern component tests 5.7. Jobs waited a median of 7 seconds for a runner.
- In 41 cases the next push followed a run whose only failures so far were formatting, YAML, Markdown, policy, version, changelog or similar quick checks. Of 18 YAML failures, 17 were a changelog fragment without a document start.
- At most 20 jobs of the repository's organization ran at once, counted from their start and end times, and jobs waited for minutes near that number. This looks like the limit of the GitHub plan. A full divided run starts almost 30 jobs, so runs that overlap wait for each other. The divided jobs also repeat their setup, which takes about 40% more runner time.
- Replaying the 73 full runs of the sample, failed ones included, with the divided jobs and this limit moves the median of a full run from 12.6 to 10.5 minutes, and the 90th percentile from 18.4 to 16.4. With a limit of 60 jobs the median would be 10.4. This is an estimate, which keeps the measured setup times.
- Two divided runs took 11.5 minutes each. The first built its container images almost without a cache: preparing a cluster took 240 to 286 seconds instead of the median of 129, as in an undivided run of the same hour. The second had a warm cache, but its end-to-end and capture jobs waited up to 205 seconds for a runner while a run on `next` was active. Without that wait, its longest path adds up to 9 minutes.

### Making the work itself smaller

Dividing a job does not make its tests cheaper. These changes to the tests and the selection were measured on 28 December, in CI unless a line says otherwise.

What helped:

- In the sample above, about 40% of the heavy jobs repeated a check on exactly the files with which it had already passed. A pull request now reuses that result.
- Pull requests saved their own copies of large caches. The Gradle dependencies of `next` were in the cache at 13:42 UTC and gone at 16:30, and BuildKit read a manifest whose layers no longer existed. GitHub removes caches above a quota of 10 GB, which is the likely reason. Without a cache, preparing a cluster took 212 to 296 seconds instead of about 115. Now only `next` saves the image stages and the Gradle dependencies.
- Sandbox repeats the scenarios of Production with one pod and standalone Redis, which takes about 13 minutes of runner time. Until 29 December a pull request ran it only when it changed what differs between them; `next` always runs it.
- The screenshots share one sign-in, are encoded once and do not wait for the minimum time of the `Connecting` screen. See [the capture measurements](visual-performance.md#waiting-less-within-a-capture-28-december-2026).

Four full runs of this work needed 8.0 to 12.2 minutes, measured to the last of these results. Sandbox, which an ordinary pull request did not run at that time, is left out.

| Run         | Preparing a cluster             | Production result | Server result         | UI Visual result |
| ----------- | ------------------------------- | ----------------- | --------------------- | ---------------- |
| 52337077360 | no cache                        | 10.2 min          | 10.5 min, not divided | 6.1 min          |
| 52339660083 | cache of the previous run       | 7.5 min           | 8.0 min, not divided  | 6.6 min          |
| 52341479022 | no cache, 84 s without a runner | 12.2 min          | 5.2 min               | 6.5 min          |
| 52344268842 | 183 to 209 s                    | 9.7 min           | 6.7 min               | 6.1 min          |

Replaying the 48 hours above with the times of the run with a cache and the selection of 28 December moves the median of a pull request run from 9.8 to 5.5 minutes, the 90th percentile from 14.2 to 7.5, and all waiting together from 24 to 14 hours. This is an estimate: it assumes a cache and free runners.

On 29 December, 20 end-to-end scenarios that needed no deployed system moved to the server and browser tests, and Production went from two shards of `scenarios` to one. In run 52435738126, before this change, the shards took 7.8 and 5.2 minutes, of which the tests took 3.4 and 1.7. The rest, 3.5 to 4.4 minutes to build, deploy and clean up, was done twice. In run 52450255888 the single shard took 8.6 minutes, of which the tests took 3.2.

Since then a pull request runs the scenarios in Sandbox alone, and Production runs on `next`. In run 52450255888 Sandbox took 10.7 minutes, of which the tests took 6.0, and the two jobs of Production 8.6 and 8.4. Instead of the two clusters and 17 minutes of runner time of Production, a pull request therefore needs one cluster and about 11 minutes, and waits about two minutes longer for this result.

What did not help, and is not used:

- Three JVMs for the tests of the web application: 206 seconds instead of 197 on a runner with four CPUs. Each JVM warmed up on its own, and the tests took 485 seconds in total.
- Skipping the minimum time of the `Connecting` screen in the end-to-end scenarios. Added up, the Production scenarios took 508, 566 and 661 seconds in runs 52337077360, 52339660083 and 52341479022, and 613 before. In Sandbox they took 535 and 534 seconds in the first and the last of these runs, and 516 before. Differences between runners are larger than any gain.

## Server performance evidence (December 2026)

[Issue #411](https://github.com/taskmigo/taskmigo/issues/411) records the experiments and exact revisions. The last experiment on [run 48493937862](https://github.com/taskmigo/taskmigo/actions/runs/48493937862) passed 708 ordinary tests, with 199 successful reset requests, nine capture-only operations and 190 replacements. Steady-state mean/P95 were 24.74/31.69 ms versus 66.91/85.31 ms on the earlier volume fixture ([run 48465286807](https://github.com/taskmigo/taskmigo/actions/runs/48465286807)); no steady-state reset reached 100 ms. The capture-only optimization eliminated nine redundant replacements. The controlled four-variant benchmark measured 38.52/27.81/29.37/21.20 ms mean reset for volume WAL_LOG, tmpfs WAL_LOG, tmpfs FILE_COPY and tmpfs FILE_CLONE respectively (40 measured samples each). Including first checkout/query, the two tmpfs WAL_LOG and FILE_CLONE means were 43.69 and 42.71 ms; the end-to-end difference was small. Full-suite class-end tmpfs usage reached approximately 73.3 MiB of the 512 MiB mount; highest observed individual container memory peak was approximately 143 MiB. These are sampled observations, not guarantees of peak storage or host memory. The ordinary workflow retains phase timings but no longer runs the opt-in benchmark or class-end container diagnostics. No production durability settings are changed.

The same run's Server job took 274 s, including a 28 s experimental benchmark. A history sample of 50 non-cancelled Server executions (9–10 December 2026, latest run attempt per workflow, excluding skipped Server jobs) contained 45 successes and five failures. The 19 successful pre-PR #412 jobs averaged 339.3 s; the 20 successful PR #412 jobs averaged 272.8 s (19.6% lower). Six successes on concurrent dependency-aware and synthetic review branches were excluded from that comparison. The latest five PR #412 jobs averaged 285.6 s, or 255.2 s after subtracting their recorded benchmark steps (24.8% below the historical average); this is an estimate, not a post-cleanup measurement. Different runner/cache conditions limit causal attribution. Retain the issue checkpoint and run links for provenance rather than treating historical timings as a CI acceptance threshold.
