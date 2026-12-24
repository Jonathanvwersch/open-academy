import { readFileSync } from 'node:fs';

export default readFileSync(new URL('./generated/smoke.html', import.meta.url), 'utf8');
