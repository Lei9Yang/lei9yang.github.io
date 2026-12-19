// Optional maintenance command. The site itself only reads the local snapshot.
import { readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const snapshot = new URL('../src/data/pulls.json', import.meta.url);
const data = JSON.parse(await readFile(snapshot, 'utf8'));
const localDay = date => new Date(date).toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });

async function getStatus({ repo, number }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !Number.isSafeInteger(number) || number < 1) {
    throw new Error(`Invalid PR reference: ${repo}#${number}`);
  }
  const url = `https://api.github.com/repos/${repo}/pulls/${number}`;
  const response = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'inference-notes' },
    signal: AbortSignal.timeout(15000),
    redirect: 'error'
  });
  if (!response.ok) throw new Error(`${repo}#${number}: HTTP ${response.status}`);
  const pr = await response.json();
  if (pr.number !== number || pr.user?.login !== 'Lei9Yang' || pr.base?.repo?.full_name !== repo ||
      !['open', 'closed'].includes(pr.state) || typeof pr.merged !== 'boolean') {
    throw new Error(`Unexpected response for ${repo}#${number}`);
  }
  const event = pr.merged_at || pr.closed_at || pr.created_at;
  if (!Number.isFinite(Date.parse(event))) throw new Error(`Missing event date for ${repo}#${number}`);
  return {status: pr.merged ? 'merged' : pr.state, date: localDay(event)};
}

// Commit all statuses together, keeping the previous snapshot on any error.
for (const pull of data.pulls) Object.assign(pull, await getStatus(pull));
data.pulls.sort((a,b)=>b.date.localeCompare(a.date));
data.asOf = localDay(Date.now());
const temp = new URL(`pulls-${randomUUID()}.tmp`, snapshot);
try {
  await writeFile(temp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  await rename(temp, snapshot);
} catch (error) {
  await unlink(temp).catch(() => {});
  throw error;
}
console.log(`Updated ${data.pulls.length} PRs on ${data.asOf}.`);
