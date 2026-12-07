import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { prepareData } from './data.mjs';

export async function loadSnapshot() {
  try {
    const location = process.env.USAGE_DATA_PATH || path.join(process.cwd(), 'service-usage.json');
    return prepareData(JSON.parse(await readFile(location, 'utf8')));
  } catch (cause) {
    throw new Error('Usage data could not be read. Check that the source file is a JSON array of daily observations.', { cause });
  }
}
