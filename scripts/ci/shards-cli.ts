/**
 * Checks that the e2e shards of a CI run ran every test exactly once, and prints the weights that balance them:
 *   npx tsx scripts/ci/shards-cli.ts <shards> <log file>...
 * The logs are those of the `e2e shard` jobs (`gh api repos/{owner}/{repo}/actions/jobs/<id>/logs > shard-1.log`), of a
 * run on the commit checked out here. The weights go in PWTEST_SHARD_WEIGHTS (`.github/workflows/ci.yml`).
 * Exits 1 when a test is missing, ran twice or is not in the suite.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { coverage, parseList, parseLog, shardWeights, wallTime } from './shards';

/** Workers per shard: Playwright's default, half the cores of the 4-core runner. */
const WORKERS = 2;

const shards = Number(process.argv[2]);
const files = process.argv.slice(3);
if (!Number.isInteger(shards) || shards < 1 || files.length === 0) throw new Error('usage: shards-cli.ts <shards> <log file>...');

const listed = parseList(execFileSync('npx', ['playwright', 'test', '--list'], { encoding: 'utf8' }));
const ran = files.flatMap((file) => parseLog(readFileSync(file, 'utf8')));
const { missing, duplicated, unknown } = coverage(listed, ran);
console.log(`${listed.length} tests listed, ${ran.length} passed in the logs: ${missing.length} missing, ${duplicated.length} duplicated, ${unknown.length} unknown.`);
for (const [what, ids] of Object.entries({ missing, duplicated, unknown })) for (const id of ids) console.log(`  ${what}: ${id}`);
if (missing.length + duplicated.length + unknown.length > 0) process.exit(1);

const time = new Map(ran.map((t) => [t.id, t.seconds]));
const seconds = listed.map((id) => time.get(id)!);
const weights = shardWeights(seconds, shards, WORKERS);
console.log(`PWTEST_SHARD_WEIGHTS: '${weights.join(':')}'`);
let from = 0;
weights.forEach((size, i) => {
  console.log(`  shard ${i + 1}: ${size} tests, ${(wallTime(seconds.slice(from, from + size), WORKERS) / 60).toFixed(1)} min`);
  from += size;
});
