import { writeFile } from 'node:fs/promises';
import { serialize } from 'node:v8';
import { loadContent } from '../src/content/load.js';

const destination = process.env.ACADEMY_CI_AUTHORED_FIXTURE;
if (!destination) throw new Error('ACADEMY_CI_AUTHORED_FIXTURE is required.');
await writeFile(destination, serialize(await loadContent('content')));
