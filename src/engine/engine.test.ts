import test from 'node:test';
import assert from 'node:assert/strict';
import { VERIFICATION_CASES } from './verification';

for (const tc of VERIFICATION_CASES) {
  test(`[${tc.suite}] ${tc.name}`, () => {
    const outcome = tc.run();
    assert.equal(
      outcome.passed,
      true,
      `Expected "${tc.expected}", got "${outcome.actual}"`
    );
  });
}
