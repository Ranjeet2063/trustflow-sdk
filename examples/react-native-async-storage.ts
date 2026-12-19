/**
 * Example: React Native AsyncStorage-backed StorageAdapter for @trustflow/sdk (#790).
 *
 * `StorageAdapter` exposes synchronous `get`/`set`/`remove` methods so session
 * lookups during request signing and account switching stay zero-overhead.
 * Because React Native's `AsyncStorage` is asynchronous, this wrapper keeps an
 * in-memory cache for synchronous reads and mirrors every write/removal to
 * `AsyncStorage` in the background. Call `await adapter.hydrate()` once during
 * app startup before constructing `TrustFlowClient`.
 */
import { TrustFlowClient, type StorageAdapter } from '../src';

/** Minimal subset of `@react-native-async-storage/async-storage` used by the adapter. */
export interface AsyncStorageLike {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys?(): Promise<readonly string[]>;
}

const DEFAULT_SESSION_PREFIX = 'trustflow_';

export interface AsyncStorageAdapter extends StorageAdapter {
  /** Loads previously persisted TrustFlow session keys into memory. */
  hydrate(): Promise<void>;
  /** Waits for any in-flight background writes/removals to flush to AsyncStorage. */
  flush(): Promise<void>;
}

export function createAsyncStorageAdapter(
  asyncStorage: AsyncStorageLike,
  keyPrefix = DEFAULT_SESSION_PREFIX,
): AsyncStorageAdapter {
  const cache = new Map<string, string>();
  const pendingWrites = new Set<Promise<void>>();

  const track = (op: Promise<void>) => {
    const wrapped = op.finally(() => {
      pendingWrites.delete(wrapped);
    });
    pendingWrites.add(wrapped);
  };

  return {
    isAvailable: () => true,

    get(key: string): string | null {
      return cache.get(key) ?? null;
    },

    set(key: string, value: string): void {
      cache.set(key, value);
      track(asyncStorage.setItem(key, value).catch(() => {}));
    },

    remove(key: string): void {
      cache.delete(key);
      track(asyncStorage.removeItem(key).catch(() => {}));
    },

    async hydrate(): Promise<void> {
      const keys = asyncStorage.getAllKeys
        ? (await asyncStorage.getAllKeys()).filter((k) => k.startsWith(keyPrefix))
        : ['trustflow_token', 'trustflow_address', 'trustflow_expires_at'];

      await Promise.all(
        keys.map(async (key) => {
          const val = await asyncStorage.getItem(key);
          if (val !== null) {
            cache.set(key, val);
          }
        }),
      );
    },

    async flush(): Promise<void> {
      await Promise.all([...pendingWrites]);
    },
  };
}

// Example usage in a React Native app:
export async function initTrustFlowForReactNative(asyncStorage: AsyncStorageLike) {
  const storageAdapter = createAsyncStorageAdapter(asyncStorage);
  await storageAdapter.hydrate();

  return new TrustFlowClient({
    contractId: process.env.TRUSTFLOW_CONTRACT_ID ?? 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
    network: 'TESTNET',
    storageAdapter,
  });
}
