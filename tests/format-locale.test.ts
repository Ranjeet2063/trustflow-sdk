import { formatAmount } from '../src/utils/format';

describe('formatAmount with locale support (Issue #799)', () => {
  it('formats amount with default US locale', () => {
    expect(formatAmount(10_000_000n)).toBe('1');
    expect(formatAmount(1_234_567_890n)).toBe('123.456789');
    expect(formatAmount(1_500_000n)).toBe('0.15');
  });

  it('formats amount with German locale (de-DE)', () => {
    const result = formatAmount(1_234_567_890n, { locale: 'de-DE' });
    // German uses comma for decimal and period/space for thousands
    expect(result).toContain(','); // Should have comma for decimal
    expect(parseFloat(result.replace(',', '.'))).toBeCloseTo(123.456789, 6);
  });

  it('formats amount with French locale (fr-FR)', () => {
    const result = formatAmount(1_500_000n, { locale: 'fr-FR' });
    // French uses comma for decimal
    expect(result).toContain(',');
    expect(parseFloat(result.replace(',', '.'))).toBeCloseTo(0.15, 2);
  });

  it('respects decimals option', () => {
    const amount = 1_234_567n; // 0.1234567 XLM
    
    expect(formatAmount(amount, { decimals: 2 })).toBe('0.12');
    expect(formatAmount(amount, { decimals: 4 })).toBe('0.1235');
    expect(formatAmount(amount, { decimals: 7 })).toBe('0.1234567');
  });

  it('combines locale and decimals options', () => {
    const amount = 12_345_678n; // 1.2345678 XLM
    
    const result = formatAmount(amount, { locale: 'de-DE', decimals: 2 });
    expect(result).toContain(',');
    expect(parseFloat(result.replace(',', '.'))).toBeCloseTo(1.23, 2);
  });

  it('handles zero amount', () => {
    expect(formatAmount(0n)).toBe('0');
    expect(formatAmount(0n, { locale: 'de-DE' })).toBe('0');
  });

  it('handles large amounts with grouping', () => {
    const largeAmount = 1_000_000_000_000n; // 100,000 XLM
    const result = formatAmount(largeAmount, { locale: 'en-US' });
    expect(result).toContain(','); // Should have thousand separators
    expect(parseFloat(result.replace(/,/g, ''))).toBe(100000);
  });

  it('handles negative amounts', () => {
    // Note: stroops can't actually be negative in Stellar, but test the formatter
    const result = formatAmount('-1500000', { locale: 'en-US' });
    expect(result).toContain('-');
    expect(result).toContain('0.15');
  });

  it('works with number input', () => {
    expect(formatAmount(10_000_000)).toBe('1');
    expect(formatAmount(10_000_000, { locale: 'de-DE' })).toContain('1');
  });

  it('works with string input', () => {
    expect(formatAmount('10000000')).toBe('1');
    expect(formatAmount('10000000', { locale: 'fr-FR' })).toContain('1');
  });
});
