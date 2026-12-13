import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

type Experiment = 'cache' | 'serving';
const folder = (id: Experiment) => join(process.cwd(), 'public', 'experiments', id);

export function tables(id: Experiment): string[] {
  return readdirSync(folder(id)).filter(name => name.endsWith('.csv')).sort();
}

// The six figure sources have simple, unquoted fields. Fail at build time
// on a format change so a chart cannot silently read the wrong column.
export function rows(id: Experiment, table: string): Record<string, string>[] {
  const path = join(folder(id), table + '.csv');
  const raw = readFileSync(path, 'utf8').trim();
  if (raw.includes('"')) throw new Error('Unexpected quoted field in ' + path);
  const [header, ...data] = raw.split(/\r?\n/);
  const fields = header.split(',');
  return data.map((line, i) => {
    const values = line.split(',');
    if (values.length !== fields.length) throw new Error('Invalid row ' + (i+2) + ' in ' + path);
    return Object.fromEntries(fields.map((field, j) => [field, values[j]]));
  });
}
