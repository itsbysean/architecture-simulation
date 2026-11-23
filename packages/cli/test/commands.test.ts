import { describe, expect, it, vi } from 'vitest';

vi.mock('@architecture-simulation/engine', () => ({ Simulation: class { constructor() { throw new Error('INTERNAL_DETAILS_MUST_NOT_LEAK'); } } }));
const { main } = await import('../src/commands');

describe('CLI internal error boundary', () => {
  it('returns code 1 without exposing an internal exception or stack', async () => {
    let stdout = ''; let stderr = '';
    const exit = await main(['run', '--input', 'fixtures/valid/http-fixed.json', '--json'], { stdout: text => { stdout += text; }, stderr: text => { stderr += text; } });
    expect(exit).toBe(1); expect(stderr).toBe('');
    expect(JSON.parse(stdout)).toMatchObject({ ok: false, diagnostics: [{ code: 'internal' }] });
    expect(stdout).not.toContain('INTERNAL_DETAILS_MUST_NOT_LEAK'); expect(stdout).not.toContain(' at ');
  });
});
