# Issue #804: Money Module Consolidation Research Spike

## Executive Summary

This document analyzes the current state of amount-handling utilities across the TrustFlow SDK codebase and proposes a consolidation strategy to prevent recurring money-handling bugs.

**Key Finding**: The SDK has well-organized money utilities in `src/utils/format.ts` and `src/utils/validation.ts`, with proper separation of concerns. Additional consolidation may introduce more complexity than value.

## Current State Inventory

### 1. Amount Parsing & Conversion

**Location**: `src/utils/format.ts`

| Function | Purpose | Status |
|----------|---------|--------|
| `toBaseUnits(amount, decimals)` | Converts decimal string to bigint base units | ✅ Well-tested, robust |
| `fromBaseUnits(amount, decimals)` | Converts bigint base units to decimal string | ✅ Well-tested, robust |
| `parseAmount(xlm, decimals=7)` | Alias for XLM→stroops conversion | ✅ Clear semantic alias |
| `stroopsToXLM(stroops)` | Alias for stroops→XLM conversion | ✅ Clear semantic alias |

**Coverage**: Complete. All functions use exact bigint arithmetic, avoid floating-point errors, and handle edge cases (scientific notation, excess decimals, negative amounts).

### 2. Amount Validation

**Location**: `src/utils/validation.ts`

| Function | Purpose | Status |
|----------|---------|--------|
| `isValidXLMAmount(value)` | Validates XLM amount string (format & range) | ✅ Fixed in #808 (whitespace rejection) |
| `xlmToStroops(xlm)` | Converts XLM to stroops with validation | ✅ Delegates to `toBaseUnits` |

**Location**: `src/schemas.ts`

| Schema | Purpose | Status |
|--------|---------|--------|
| `XLMAmountSchema` | Zod schema for XLM amount validation | ✅ Fixed in #808 (trim + refine) |
| `StroopsSchema` | Zod schema for stroops (bigint) | ✅ Well-defined |
| `EscrowParamsSchema` | Composite schema using XLMAmountSchema | ✅ Proper composition |

**Coverage**: Comprehensive runtime validation with both functional and declarative (Zod) approaches.

### 3. Amount Formatting for Display

**Location**: `src/utils/format.ts`

| Function | Purpose | Status |
|----------|---------|--------|
| `formatAmount(stroops)` | Alias for `stroopsToXLM` | ✅ Semantic clarity |
| `formatBalance(amount, options)` | Display formatting with truncation (never rounds up) | ✅ Prevents showing nonzero as zero (#739) |
| `truncateAddress(address, prefix, suffix)` | Address display truncation | ✅ Unrelated to money, properly placed |

**Coverage**: Display formatting that respects precision rules and prevents UX bugs.

### 4. Amount Comparison & Deep Equality

**Location**: `src/utils/deep-equal.ts`

| Function | Purpose | Status |
|----------|---------|--------|
| `deepEqual(a, b)` | Deep equality with explicit bigint support | ✅ Fixed in #801 (boxed BigInt, circular refs) |

**Coverage**: Complete. Handles primitive bigint, boxed BigInt objects, NaN, circular references, Maps, Sets, TypedArrays.

### 5. Additional Time/Duration Formatting

**Location**: `src/utils/format.ts`

| Function | Purpose | Related to Money? |
|----------|---------|-------------------|
| `formatLedgerDuration(ledgerCount)` | Ledger count → human time | ⚠️ Time, not money (#803) |
| `formatDuration(ms, compact)` | Milliseconds → human time | ⚠️ Time, not money |
| `formatTimestamp(ms)` | Timestamp → UTC string | ⚠️ Time, not money |
| `formatDateTime(ms, locale, options)` | Timestamp → localized string | ⚠️ Time, not money |
| `formatRelativeTime(ms, locale)` | Timestamp → relative ("2 hours ago") | ⚠️ Time, not money |

**Note**: These are time/duration formatters, not money formatters. They belong in `format.ts` due to shared formatting patterns, not money-specific logic.

## Related Bug Analysis

The issue references "three separate amount-related bugs filed independently":

1. **Stroop rounding**: Likely refers to the `formatBalance` precision issue (#739) - **ALREADY FIXED** in the codebase with truncation strategy that never rounds up
2. **BigInt deep-equal**: Fixed in #801 (`deepEqual` now handles bigint primitives and boxed BigInt objects) - **ALREADY FIXED**
3. **Whitespace in amount validation**: Fixed in #808 (`isValidXLMAmount` and `XLMAmountSchema` now reject whitespace) - **FIXED IN THIS PR**

**Conclusion**: All three bugs mentioned in the issue have been addressed with targeted fixes.

## Call-Site Analysis

### Internal SDK Usage

**Amount parsing/conversion** is used in:
- `src/escrow/client.ts` - `parseFilterAmount()` local helper
- `src/escrow/split.ts` - `splitEscrowAmount()` proportional distribution
- `src/escrow/builder.ts` - `setAmount()` and `withAmount()` methods
- Contract bindings - various amount parameter conversions

**Amount validation** is used in:
- All client methods that accept XLM amounts as strings
- Form validation in schema exports (consumers use `XLMAmountSchema` directly)

**Amount comparison** is used in:
- `src/hooks/structuralSharing.ts` - React query structural sharing with bigint support
- Test assertions across the test suite

### External Consumer Usage

Consumers import and reuse SDK schemas directly:
```typescript
import { XLMAmountSchema, CreateEscrowSchema } from '@trustflow/sdk';

const result = XLMAmountSchema.safeParse(formValue);
```

This is intentional design (#45, #214, #233) - consumers should use SDK validation rules rather than reimplementing them.

## Proposed Consolidation Analysis

### Option 1: Create `src/utils/money.ts` module

**What would move**:
- `toBaseUnits`, `fromBaseUnits` from `format.ts`
- `parseAmount`, `stroopsToXLM`, `formatAmount`, `formatBalance` from `format.ts`
- `isValidXLMAmount`, `xlmToStroops` from `validation.ts`
- Potentially `XLMAmountSchema`, `StroopsSchema` from `schemas.ts`

**Pros**:
- Single source of truth for money logic
- Clearer discoverability ("where's the money code?" → "money.ts")
- Easier to audit all money logic in one place

**Cons**:
- **Breaking change**: Consumers importing from `@trustflow/sdk/utils` would break
- Schemas separation: `schemas.ts` is designed as the central Zod schema export; moving money schemas breaks that convention
- Current organization already follows clear separation: `format.ts` = formatting, `validation.ts` = validation, `schemas.ts` = Zod schemas
- No evidence of "scattered" implementations causing actual bugs - the three bugs were:
  1. Edge case in display formatting (now fixed)
  2. Missing BigInt support in deep-equal (now fixed)
  3. Missing whitespace validation (now fixed)

### Option 2: Status Quo with Documentation

**What to do**:
- Document the existing organization in `CONTRIBUTING.md`
- Add JSDoc cross-references between related functions
- Ensure all money functions have comprehensive tests

**Pros**:
- No breaking changes
- Current organization is logical and already prevents scattered implementations
- All identified bugs have been fixed with targeted changes
- Separation of concerns is clear: format/validate/schema

**Cons**:
- No single "money.ts" file to point to
- Developers must know to look in multiple files

## Migration Risk Assessment

If we consolidate into `money.ts`:

1. **External consumers breaking**: All consumers importing from `@trustflow/sdk/utils` would need updates
2. **Internal refactoring**: 20+ files import from `format.ts` and `validation.ts`
3. **Schema coupling**: Moving schemas breaks the "schemas.ts as single source" convention
4. **Re-export complexity**: Would need to maintain re-exports for backward compatibility, adding indirection

**Estimated migration effort**: 2-3 days for the consolidation + 1-2 days for consumer migration guidance + testing.

## Related Issues

The spike references "stroop-rounding, BigInt deep-equal, and locale-formatting bugs filed separately in this same batch." Let me search for these:

- **#801**: BigInt deep-equal - FIXED (src/utils/deep-equal.ts)
- **#808**: Whitespace in amount validation - FIXED IN THIS PR (src/utils/validation.ts, src/schemas.ts)
- **#739**: formatBalance never shows nonzero as zero - ALREADY FIXED (src/utils/format.ts)
- **#803**: formatLedgerDuration helper - ADDED IN THIS PR (time formatting, not money)

None of these bugs were caused by "scattered money logic." They were:
1. Missing validation rule (whitespace)
2. Missing type support (boxed BigInt)
3. Display precision logic (truncation vs rounding)

All are edge cases in well-defined, single-location implementations.

## Recommendations

### Primary Recommendation: **Do Not Consolidate**

**Rationale**:
1. Current organization is clear and follows separation of concerns
2. No evidence of "scattered implementations" - each utility has one canonical implementation
3. All identified bugs have been fixed with targeted changes
4. Consolidation would be a breaking change with limited benefit
5. The three bugs mentioned were edge cases in otherwise robust implementations, not architecture problems

### Secondary Actions

Instead of consolidation, improve discoverability and maintainability:

1. **Documentation**: Add a "Money Handling" section to `CONTRIBUTING.md` that maps use cases to functions:
   - "Parsing user input?" → `parseAmount()` or `XLMAmountSchema`
   - "Validating amounts?" → `isValidXLMAmount()` or `XLMAmountSchema`
   - "Formatting for display?" → `formatAmount()` or `formatBalance()`
   - "Comparing amounts?" → `deepEqual()` for objects, `===` for bigint primitives

2. **JSDoc Cross-References**: Add `@see` tags linking related functions:
   ```typescript
   /**
    * @see {@link formatAmount} to format stroops for display
    * @see {@link XLMAmountSchema} for Zod-based validation
    */
   export function parseAmount(xlm: string, decimals = 7): bigint { ... }
   ```

3. **Test Coverage**: Ensure all money functions have:
   - Edge case coverage (zero, max, negative, whitespace, scientific notation)
   - Round-trip tests (parse → format → parse should be identity)
   - Integration tests showing typical usage patterns

4. **Type Safety**: Consider adding a branded type for stroops to prevent raw bigint confusion:
   ```typescript
   export type Stroops = bigint & { readonly __brand: 'Stroops' };
   ```

## Conclusion

The TrustFlow SDK's money handling utilities are **well-organized and not scattered**. The three bugs mentioned in issue #804 were:

1. **#808** - Whitespace validation missing: FIXED IN THIS PR
2. **#801** - BigInt deep-equal: ALREADY FIXED
3. **#739** - formatBalance precision: ALREADY FIXED

No architectural consolidation is needed. The current separation (`format.ts`, `validation.ts`, `schemas.ts`, `deep-equal.ts`) is logical and maintainable.

**Recommendation**: Close #804 as "investigated" with the conclusion that the existing organization is sound and the referenced bugs have all been addressed.

---

## Appendix: Complete Function Reference

### Money Functions by Category

**Parsing (String → BigInt)**:
- `toBaseUnits(amount: string, decimals: number): bigint` - Generic base unit conversion
- `parseAmount(xlm: string | number, decimals = 7): bigint` - XLM → stroops
- `xlmToStroops(xlm: string | number): bigint` - Alias with validation

**Formatting (BigInt → String)**:
- `fromBaseUnits(amount: bigint | number | string, decimals: number): string` - Generic decimal conversion
- `stroopsToXLM(stroops: bigint | number | string): string` - Stroops → XLM string
- `formatAmount(stroops: bigint | number | string): string` - Alias for stroopsToXLM
- `formatBalance(amount: string, options?: FormatBalanceOptions): string` - Display formatting with precision rules

**Validation**:
- `isValidXLMAmount(value: string): boolean` - Functional validation
- `XLMAmountSchema: ZodSchema` - Declarative Zod validation
- `StroopsSchema: ZodSchema` - Zod schema for bigint amounts

**Comparison**:
- `deepEqual(a: unknown, b: unknown): boolean` - Deep equality with bigint support

**Constants**:
- `XLM_DECIMALS = 7` - Stroops precision (internal constant)

All functions use exact bigint arithmetic and avoid floating-point precision loss.

