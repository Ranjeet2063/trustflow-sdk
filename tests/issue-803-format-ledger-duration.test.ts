/**
 * Test for issue #803: Add formatLedgerDuration() helper
 * https://github.com/trustflow-protocol/trustflow-sdk/issues/803
 */

import { formatLedgerDuration, AVERAGE_LEDGER_TIME_SECONDS } from '../src/utils/format';

describe('Issue #803: formatLedgerDuration helper', () => {
  describe('AVERAGE_LEDGER_TIME_SECONDS constant', () => {
    it('should be exported and equal to 5', () => {
      expect(AVERAGE_LEDGER_TIME_SECONDS).toBe(5);
    });
  });

  describe('formatLedgerDuration', () => {
    it('should format seconds correctly', () => {
      expect(formatLedgerDuration(1)).toBe('~1 second');  // 5 seconds
      expect(formatLedgerDuration(2)).toBe('~10 seconds'); // 10 seconds
      expect(formatLedgerDuration(10)).toBe('~50 seconds');
    });

    it('should format minutes correctly', () => {
      expect(formatLedgerDuration(12)).toBe('~1 minute');  // 60 seconds
      expect(formatLedgerDuration(24)).toBe('~2 minutes'); // 120 seconds
      expect(formatLedgerDuration(120)).toBe('~10 minutes');
    });

    it('should format hours correctly', () => {
      expect(formatLedgerDuration(720)).toBe('~1 hour');   // 3600 seconds
      expect(formatLedgerDuration(1440)).toBe('~2 hours'); // 7200 seconds
      expect(formatLedgerDuration(2160)).toBe('~3 hours');
    });

    it('should format days correctly', () => {
      expect(formatLedgerDuration(17280)).toBe('~1 day');  // 86400 seconds
      expect(formatLedgerDuration(34560)).toBe('~2 days');
      expect(formatLedgerDuration(86400)).toBe('~5 days');
    });

    it('should format weeks correctly', () => {
      expect(formatLedgerDuration(120960)).toBe('~1 week'); // 7 days
      expect(formatLedgerDuration(241920)).toBe('~2 weeks');
      expect(formatLedgerDuration(362880)).toBe('~3 weeks');
    });

    it('should format months correctly', () => {
      expect(formatLedgerDuration(518400)).toBe('~1 month'); // 30 days
      expect(formatLedgerDuration(1036800)).toBe('~2 months');
    });

    it('should handle zero ledgers', () => {
      expect(formatLedgerDuration(0)).toBe('~0 seconds');
    });

    it('should throw error for negative ledger counts', () => {
      expect(() => formatLedgerDuration(-1)).toThrow(/non-negative integer/);
    });

    it('should throw error for non-integer ledger counts', () => {
      expect(() => formatLedgerDuration(10.5)).toThrow(/non-negative integer/);
    });

    it('should handle very large durations', () => {
      // 1 million ledgers ≈ 57.8 days ≈ 1.9 months
      expect(formatLedgerDuration(1000000)).toMatch(/month/);
    });

    describe('Examples from issue', () => {
      it('should produce sensible output for representative inputs', () => {
        // Short durations (minutes to hours)
        expect(formatLedgerDuration(60)).toContain('minute');
        expect(formatLedgerDuration(360)).toContain('minute');
        expect(formatLedgerDuration(720)).toContain('hour');
        
        // Medium durations (hours to days)
        expect(formatLedgerDuration(2880)).toContain('hour');
        expect(formatLedgerDuration(17280)).toContain('day');
        
        // Long durations (days to weeks)
        expect(formatLedgerDuration(86400)).toContain('day');
        expect(formatLedgerDuration(120960)).toContain('week');
      });
    });
  });
});
