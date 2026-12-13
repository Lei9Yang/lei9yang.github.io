// Optional maintenance command. The site itself only reads the local snapshot.
import { readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const snapshot = new URL('../src/data/pulls.json', import.meta.url);
const data = JSON.parse(await readFile(snapshot, 'utf8'));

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
  if (pr.number !== number || !['open', 'closed'].includes(pr.state) || typeof pr.merged !== 'boolean') {
    throw new Error(`Unexpected response for ${repo}#${number}`);
  }
  return pr.merged ? 'merged' : pr.state;
}

// Commit all statuses together, keeping the previous snapshot on any error.
for (const pull of data.pulls) pull.status = await getStatus(pull);
data.asOf = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
const temp = new URL(`pulls-${randomUUID()}.tmp`, snapshot);
try {
  await writeFile(temp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  await rename(temp, snapshot);
} catch (error) {
  await unlink(temp).catch(() => {});
  throw error;
}
console.log(`Updated ${data.pulls.length} PRs on ${data.asOf}.`);
