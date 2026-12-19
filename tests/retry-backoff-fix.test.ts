import { cappedExponentialBackoff } from '../src/utils/retry';

describe('cappedExponentialBackoff - issue #798 fix', () => {
  it('handles attempt < 1 gracefully with Math.max safeguard', () => {
    const schedule = cappedExponentialBackoff(100, 10_000);
    
    // These should not cause negative exponents or near-zero delays
    expect(schedule(0)).toBe(100); // Math.max(1, 0) = 1 -> 100 * 2^0 = 100
    expect(schedule(-1)).toBe(100); // Math.max(1, -1) = 1 -> 100 * 2^0 = 100
    expect(schedule(-5)).toBe(100); // Math.max(1, -5) = 1 -> 100 * 2^0 = 100
  });

  it('maintains correct exponential backoff for positive attempts', () => {
    const schedule = cappedExponentialBackoff(100, 10_000);
    
    // Normal operation should be unaffected
    expect(schedule(1)).toBe(100);  // 100 * 2^(1-1) = 100 * 2^0 = 100
    expect(schedule(2)).toBe(200);  // 100 * 2^(2-1) = 100 * 2^1 = 200
    expect(schedule(3)).toBe(400);  // 100 * 2^(3-1) = 100 * 2^2 = 400
    expect(schedule(4)).toBe(800);  // 100 * 2^(4-1) = 100 * 2^3 = 800
  });

  it('never produces sub-baseDelay values due to invalid attempt numbers', () => {
    const baseDelay = 100;
    const schedule = cappedExponentialBackoff(baseDelay, 10_000);
    
    // Test edge cases that could previously cause issues
    const edgeCases = [-100, -10, -1, 0, 0.5, 0.9];
    
    for (const attempt of edgeCases) {
      const delay = schedule(attempt);
      // With the Math.max(1, attempt) safeguard, minimum delay should be baseDelay
      expect(delay).toBeGreaterThanOrEqual(baseDelay);
    }
  });

  it('respects the maxDelayMs cap even with safeguarded attempts', () => {
    const schedule = cappedExponentialBackoff(100, 250);
    
    // Safeguarded negative attempts should still respect the cap
    expect(schedule(-1)).toBe(100);
    expect(schedule(0)).toBe(100);
    
    // And normal attempts should cap correctly
    expect(schedule(1)).toBe(100);
    expect(schedule(2)).toBe(200);
    expect(schedule(3)).toBe(250); // Capped
    expect(schedule(10)).toBe(250); // Still capped
  });

  it('handles fractional attempts by treating them as at least 1', () => {
    const schedule = cappedExponentialBackoff(100, 10_000);
    
    // Fractional attempts should be treated as 1 (or the Math.max ensures minimum of 1)
    expect(schedule(0.1)).toBe(100);
    expect(schedule(0.5)).toBe(100);
    expect(schedule(0.99)).toBe(100);
  });
});
