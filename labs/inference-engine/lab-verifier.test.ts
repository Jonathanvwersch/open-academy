import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { parse } from 'yaml';

test('inference reference produces uploadable evidence and detects an unfused chain', () => {
  const directory = mkdtempSync(join(tmpdir(), 'academy-inference-'));
  try {
    const root = resolve('labs/inference-engine');
    const reference = join(root, '_solution/engine.py');
    const eager = join(directory, 'eager.py');
    writeFileSync(
      eager,
      readFileSync(reference, 'utf8') +
        `
def compile_chain(ops):
    def execute(xs):
        for op, value in ops:
            xs = [x * value if op == "mul" else x + value for x in xs]
        return xs
    return execute
`,
    );
    const project = parse(readFileSync('content/projects/inference-engine.yaml', 'utf8'));
    for (const [implementation, failures] of [
      [reference, []],
      [eager, ['check_fusion']],
      [join(root, 'starter/engine.py'), project.tests.map((t: { id: string }) => t.id)],
    ] as const) {
      const output = join(directory, 'results.json');
      const verify = spawnSync(
        'python3',
        ['labs/verify.py', project.id, '--implementation', implementation, '--output', output],
        { encoding: 'utf8' },
      );
      expect(verify.status, verify.stderr + verify.stdout).toBe(failures.length ? 1 : 0);
      const report = JSON.parse(readFileSync(output, 'utf8'));
      expect(report.project).toBe(project.id);
      expect(
        report.tests.filter((t: { passed: boolean }) => !t.passed).map((t: { id: string }) => t.id),
      ).toEqual(failures);
      if (failures.length === 0) {
        expect(Object.keys(report.metrics).sort()).toEqual(
          project.metrics.map((m: { id: string }) => m.id).sort(),
        );
      }
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
