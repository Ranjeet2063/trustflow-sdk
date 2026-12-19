/**
 * Test for issue #808: Zod schema should reject amounts with leading/trailing whitespace
 * https://github.com/trustflow-protocol/trustflow-sdk/issues/808
 */

import { EscrowParamsSchema, XLMAmountSchema } from '../src/schemas';

describe('Issue #808: Whitespace in amount strings', () => {
  describe('XLMAmountSchema', () => {
    it('should accept valid amounts without whitespace', () => {
      const validAmounts = ['50', '50.1', '50.1234567', '0.0000001', '100.5'];
      
      validAmounts.forEach((amount) => {
        const result = XLMAmountSchema.safeParse(amount);
        expect(result.success).toBe(true);
        if (result.success) {
          // .trim() should return the same value since there's no whitespace
          expect(result.data).toBe(amount);
        }
      });
    });

    it('should reject amounts with leading whitespace', () => {
      const result = XLMAmountSchema.safeParse(' 50');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/Amount must be a positive number/);
      }
    });

    it('should reject amounts with trailing whitespace', () => {
      const result = XLMAmountSchema.safeParse('50 ');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/Amount must be a positive number/);
      }
    });

    it('should reject amounts with both leading and trailing whitespace', () => {
      const result = XLMAmountSchema.safeParse(' 50 ');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/Amount must be a positive number/);
      }
    });

    it('should reject amounts with tabs', () => {
      const result = XLMAmountSchema.safeParse('\t50\t');
      expect(result.success).toBe(false);
    });

    it('should reject amounts exceeding maximum', () => {
      const result = XLMAmountSchema.safeParse('500000001');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/not exceed 500,000,000/);
      }
    });

    it('should reject zero amounts', () => {
      const result = XLMAmountSchema.safeParse('0');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/must be positive/);
      }
    });

    it('should reject negative amounts', () => {
      const result = XLMAmountSchema.safeParse('-50');
      expect(result.success).toBe(false);
    });

    it('should reject amounts with too many decimal places', () => {
      const result = XLMAmountSchema.safeParse('50.12345678');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/up to 7 decimal places/);
      }
    });
  });

  describe('EscrowParamsSchema', () => {
    const validParams = {
      depositor: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
      beneficiary: 'GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
      amountXLM: '50',
    };

    it('should accept valid EscrowParams', () => {
      const result = EscrowParamsSchema.safeParse(validParams);
      expect(result.success).toBe(true);
    });

    it('should reject EscrowParams with whitespace-padded amount', () => {
      const params = { ...validParams, amountXLM: ' 50 ' };
      const result = EscrowParamsSchema.safeParse(params);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('amountXLM');
      }
    });

    it('should accept EscrowParams with optional fields', () => {
      const params = {
        ...validParams,
        tokenAddress: 'CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC',
        deadlineBlocks: 1000,
        arbitrator: 'GDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
      };
      const result = EscrowParamsSchema.safeParse(params);
      expect(result.success).toBe(true);
    });
  });
});
