/**
 * Creates a debounced function that delays invoking `fn` until after `delayMs`
 * milliseconds have elapsed since the last time the debounced function was invoked.
 *
 * **Important**: `.cancel()` only prevents *future scheduled* invocations. If a
 * `leading: true` call is already in-flight (the async operation has started),
 * `.cancel()` will NOT stop that operation or prevent its side effects from
 * completing. It only clears the pending timer for trailing invocations.
 *
 * @param fn - The async function to debounce
 * @param delayMs - The delay in milliseconds (default: 300)
 * @param options - Debounce options
 * @param options.leading - Invoke on the leading edge (default: false)
 * @param options.trailing - Invoke on the trailing edge (default: true)
 * @param options.maxWait - Maximum time `fn` can be delayed before being invoked
 * @returns Debounced function with `.cancel()` and `.flush()` methods
 *
 * @example
 * ```ts
 * const saveData = debounce(async (data: string) => {
 *   await api.save(data);
 * }, 500);
 *
 * // Call multiple times rapidly
 * saveData('hello');
 * saveData('world'); // Only 'world' will be saved after 500ms
 *
 * // Cancel pending invocation
 * saveData.cancel();
 *
 * // Immediately invoke pending call
 * await saveData.flush();
 * ```
 */
export interface DebouncedFunction<T extends (...args: Parameters<T>) => ReturnType<T>> {
  (...args: Parameters<T>): Promise<Awaited<ReturnType<T>> | undefined>;
  /**
   * Cancels any pending invocation. Note: this only clears the scheduled timer.
   * If a `leading: true` call has already started its async operation, that
   * operation will continue and complete normally.
   */
  cancel(): void;
  /**
   * Immediately invokes any pending call and returns its result.
   * If no call is pending, returns undefined.
   */
  flush(): Promise<Awaited<ReturnType<T>> | undefined>;
  /**
   * Returns true if there is a call pending (timer active), false otherwise.
   */
  pending(): boolean;
}

export interface DebounceOptions {
  /**
   * Invoke on the leading edge of the timeout (default: false).
   * When true, the function is called immediately on the first invocation,
   * then subsequent calls within `delayMs` are ignored.
   */
  leading?: boolean;
  /**
   * Invoke on the trailing edge of the timeout (default: true).
   * When true, the function is called after `delayMs` has elapsed since
   * the last invocation.
   */
  trailing?: boolean;
  /**
   * Maximum time the function can be delayed before being invoked (in ms).
   * If specified, ensures the function is called at least once every `maxWait` ms
   * when invoked continuously.
   */
  maxWait?: number;
}

export function debounce<T extends (...args: Parameters<T>) => ReturnType<T>>(
  fn: T,
  delayMs = 300,
  options: DebounceOptions = {},
): DebouncedFunction<T> {
  const { leading = false, trailing = true, maxWait } = options;

  let timerId: ReturnType<typeof setTimeout> | undefined;
  let maxWaitTimerId: ReturnType<typeof setTimeout> | undefined;
  let lastCallTime: number | undefined;
  let lastInvokeTime = 0;
  let lastArgs: Parameters<T> | undefined;
  let lastThis: unknown;
  let result: Awaited<ReturnType<T>> | undefined;
  let pending = false;

  function invokeFunc(time: number): Awaited<ReturnType<T>> | undefined {
    const args = lastArgs;
    const thisArg = lastThis;

    lastArgs = undefined;
    lastThis = undefined;
    lastInvokeTime = time;
    pending = false;

    if (args) {
      result = fn.apply(thisArg as ThisParameterType<T>, args) as Awaited<ReturnType<T>>;
    }
    return result;
  }

  function startTimer(
    pendingFunc: () => void,
    wait: number,
  ): ReturnType<typeof setTimeout> | undefined {
    return setTimeout(pendingFunc, wait);
  }

  function cancelTimer(id: ReturnType<typeof setTimeout> | undefined): void {
    if (id !== undefined) {
      clearTimeout(id);
    }
  }

  function leadingEdge(time: number): Awaited<ReturnType<T>> | undefined {
    lastInvokeTime = time;
    timerId = startTimer(timerExpired, delayMs);
    return leading ? invokeFunc(time) : result;
  }

  function remainingWait(time: number): number {
    const timeSinceLastCall = time - (lastCallTime ?? 0);
    const timeSinceLastInvoke = time - lastInvokeTime;
    const timeWaiting = delayMs - timeSinceLastCall;

    return maxWait !== undefined
      ? Math.min(timeWaiting, maxWait - timeSinceLastInvoke)
      : timeWaiting;
  }

  function shouldInvoke(time: number): boolean {
    const timeSinceLastCall = time - (lastCallTime ?? 0);
    const timeSinceLastInvoke = time - lastInvokeTime;

    return (
      lastCallTime === undefined ||
      timeSinceLastCall >= delayMs ||
      timeSinceLastCall < 0 ||
      (maxWait !== undefined && timeSinceLastInvoke >= maxWait)
    );
  }

  function timerExpired(): void {
    const time = Date.now();
    if (shouldInvoke(time)) {
      trailingEdge(time);
      return;
    }
    timerId = startTimer(timerExpired, remainingWait(time));
  }

  function trailingEdge(time: number): Awaited<ReturnType<T>> | undefined {
    timerId = undefined;

    if (trailing && lastArgs) {
      return invokeFunc(time);
    }
    lastArgs = undefined;
    lastThis = undefined;
    return result;
  }

  function cancel(): void {
    if (timerId !== undefined) {
      cancelTimer(timerId);
    }
    if (maxWaitTimerId !== undefined) {
      cancelTimer(maxWaitTimerId);
    }
    lastInvokeTime = 0;
    lastArgs = undefined;
    lastCallTime = undefined;
    lastThis = undefined;
    timerId = undefined;
    maxWaitTimerId = undefined;
    pending = false;
  }

  function flush(): Promise<Awaited<ReturnType<T>> | undefined> {
    if (timerId === undefined) {
      return Promise.resolve(result);
    }
    const time = Date.now();
    const res = trailingEdge(time);
    return Promise.resolve(res);
  }

  function isPending(): boolean {
    return pending;
  }

  function debounced(
    this: ThisParameterType<T>,
    ...args: Parameters<T>
  ): Promise<Awaited<ReturnType<T>> | undefined> {
    const time = Date.now();
    const isInvoking = shouldInvoke(time);

    lastArgs = args;
    lastThis = this;
    lastCallTime = time;
    pending = true;

    if (isInvoking) {
      if (timerId === undefined) {
        const res = leadingEdge(lastCallTime);
        return Promise.resolve(res);
      }
      if (maxWait !== undefined) {
        timerId = startTimer(timerExpired, delayMs);
        const res = invokeFunc(lastCallTime);
        return Promise.resolve(res);
      }
    }
    if (timerId === undefined) {
      timerId = startTimer(timerExpired, delayMs);
    }
    return Promise.resolve(result);
  }

  debounced.cancel = cancel;
  debounced.flush = flush;
  debounced.pending = isPending;

  return debounced as DebouncedFunction<T>;
}
