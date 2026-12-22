/**
 * How the e2e suite is split over the CI shards (#305). Playwright gives each shard a contiguous slice of the suite, in
 * `--list` order; PWTEST_SHARD_WEIGHTS sets how many tests each slice has. The weights only balance the time: whatever
 * they are, every test is in exactly one slice. Pure: the CLI (`shards-cli.ts`) reads the logs and lists the suite.
 */

export interface TimedTest {
  id: string;
  seconds: number;
}

const UNIT_SECONDS: Record<string, number> = { ms: 0.001, s: 1, m: 60 };

/** `file:line › title`, the same for a line of `--list` and for a line of a run's log. */
function testId(file: string, line: string, title: string): string {
  return `${file.replace(/^e2e\//, '')}:${line} › ${title.trim()}`;
}

/** The tests of `playwright test --list`, in the order the shards are cut from. */
export function parseList(output: string): string[] {
  return [...output.matchAll(/^\s+(\S+\.spec\.ts):(\d+):\d+ › (.*)$/gm)].map((m) => testId(m[1]!, m[2]!, m[3]!));
}

/** The passed tests of a run's `list` reporter log; a retry that passed counts once, a failed attempt not at all. */
export function parseLog(log: string): TimedTest[] {
  return [...log.matchAll(/✓\s+\d+ (\S+\.spec\.ts):(\d+):\d+ › (.*) \(([\d.]+)(ms|s|m)\)\s*$/gm)].map((m) => ({
    id: testId(m[1]!, m[2]!, m[3]!.replace(/ \(retry #\d+\)$/, '')),
    seconds: Number(m[4]) * UNIT_SECONDS[m[5]!]!,
  }));
}

export interface Coverage {
  missing: string[];
  duplicated: string[];
  unknown: string[];
}

/** Listed tests that did not pass, tests that passed more than once, and passed tests that are not in the list. */
export function coverage(listed: string[], ran: TimedTest[]): Coverage {
  const count = new Map<string, number>();
  for (const { id } of ran) count.set(id, (count.get(id) ?? 0) + 1);
  const known = new Set(listed);
  return {
    missing: listed.filter((id) => !count.has(id)),
    duplicated: [...count].filter(([, n]) => n > 1).map(([id]) => id),
    unknown: [...count.keys()].filter((id) => !known.has(id)),
  };
}

/** Wall time of the tests run in order, each on the first worker that is free. */
export function wallTime(seconds: number[], workers: number): number {
  const busy = Array.from({ length: workers }, () => 0);
  for (const s of seconds) busy[busy.indexOf(Math.min(...busy))]! += s;
  return Math.max(...busy);
}

/** Slice sizes when every shard takes as many tests as fit in `limit`; the last shards may stay empty. */
function fill(seconds: number[], shards: number, workers: number, limit: number): number[] | null {
  const sizes: number[] = [];
  let from = 0;
  for (let shard = 0; shard < shards; shard++) {
    let to = from;
    while (to < seconds.length && wallTime(seconds.slice(from, to + 1), workers) <= limit) to++;
    sizes.push(to - from);
    from = to;
  }
  return from === seconds.length ? sizes : null;
}

/** The slice sizes that make the slowest shard as fast as possible (within a second), given each test's time in order. */
export function shardWeights(seconds: number[], shards: number, workers: number): number[] {
  let low = 0;
  let high = Math.ceil(seconds.reduce((a, b) => a + b, 0)) + 1;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (fill(seconds, shards, workers, middle)) high = middle;
    else low = middle;
  }
  return fill(seconds, shards, workers, high)!;
}
