import { assertValidPublicKey } from '../src/utils/validation';
import { TrustFlowError } from '../src/errors';

describe('assertValidPublicKey - issue #802', () => {
  it('accepts valid plain account public keys (G...)', () => {
    const validKeys = [
      'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
      'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H',
      'GDV4BACD5EJXXV3RNGAO7OPF2TXWTFZTVJHZ5VQKGR6U7F4L2XBGZ7M2',
    ];

    for (const key of validKeys) {
      expect(() => assertValidPublicKey(key)).not.toThrow();
      expect(() => assertValidPublicKey(key, 'customField')).not.toThrow();
    }
  });

  it('rejects muxed account addresses (M...) with specific error message', () => {
    const muxedAccounts = [
      'MA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVAAAAAAAAAAAAAJLK',
      'MAAAAAAAAAAAAAB7BQ2L7E5NBWMXDUCMZSIPOBKRDSBYVLMXGSSKF6YNPIB7Y77ITKNOG',
    ];

    for (const muxed of muxedAccounts) {
      expect(() => assertValidPublicKey(muxed)).toThrow(TrustFlowError);
      expect(() => assertValidPublicKey(muxed)).toThrow(/muxed account/i);
      expect(() => assertValidPublicKey(muxed)).toThrow(/must be a plain account address/i);
    }
  });

  it('rejects contract addresses (C...) with specific error message', () => {
    const contractAddresses = [
      'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
      'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
      'CBGTG3BHGZXFU2X3D5OUP5ZXIYGVJXFVBVDSCWQGZK6QF5G2LLZYPXAF',
    ];

    for (const contract of contractAddresses) {
      expect(() => assertValidPublicKey(contract)).toThrow(TrustFlowError);
      expect(() => assertValidPublicKey(contract)).toThrow(/contract address/i);
      expect(() => assertValidPublicKey(contract)).toThrow(/must be a plain account address/i);
    }
  });

  it('rejects completely invalid strings with generic error message', () => {
    const invalidStrings = [
      '',
      'invalid',
      'not-a-key',
      '123456',
      'HABC...', // Wrong prefix
      'XABC...', // Wrong prefix
      'G', // Too short
      'G123', // Too short
      'G' + 'A'.repeat(100), // Too long
    ];

    for (const invalid of invalidStrings) {
      expect(() => assertValidPublicKey(invalid)).toThrow(TrustFlowError);
      expect(() => assertValidPublicKey(invalid)).toThrow(/Invalid plain account public key/i);
    }
  });

  it('uses custom field name in error messages', () => {
    const customField = 'sourceAccount';

    expect(() => assertValidPublicKey('MABC...', customField)).toThrow(
      new RegExp(customField + ' must be a plain account address'),
    );

    expect(() => assertValidPublicKey('CABC...', customField)).toThrow(
      new RegExp(customField + ' must be a plain account address'),
    );

    expect(() => assertValidPublicKey('invalid', customField)).toThrow(
      new RegExp(`Invalid plain account public key for "${customField}"`),
    );
  });

  it('defaults field name to "publicKey" when not provided', () => {
    expect(() => assertValidPublicKey('invalid')).toThrow(/publicKey/);
  });

  it('validates only the format, not whether the account exists on-chain', () => {
    // This is a syntactically valid G... address but may not exist on the network
    const syntacticallyValid = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';

    expect(() => assertValidPublicKey(syntacticallyValid)).not.toThrow();
  });

  it('is case-sensitive (lowercase g should fail)', () => {
    const lowercaseG = 'gaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaawhf';

    expect(() => assertValidPublicKey(lowercaseG)).toThrow(TrustFlowError);
  });

  it('requires exactly 56 characters for G... addresses', () => {
    const tooShort = 'GAAAAA';
    const tooLong = 'G' + 'A'.repeat(56);

    expect(() => assertValidPublicKey(tooShort)).toThrow();
    expect(() => assertValidPublicKey(tooLong)).toThrow();
  });

  it('only accepts base32 alphabet (A-Z, 2-7) after the G prefix', () => {
    const invalidChars = [
      'G0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF', // has 0
      'G1AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF', // has 1
      'G8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF', // has 8
      'G9AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF', // has 9
      'GaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF', // has lowercase a
    ];

    for (const invalid of invalidChars) {
      expect(() => assertValidPublicKey(invalid)).toThrow(TrustFlowError);
    }
  });
});
