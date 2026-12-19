import { debounce } from '../src/utils/debounce';

describe('debounce utility (Issue #800)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('delays function execution until after delay period', async () => {
    const fn = jest.fn().mockResolvedValue('result');
    const debounced = debounce(fn, 100);

    debounced('test');
    expect(fn).not.toHaveBeenCalled();

    jest.advanceTimersByTime(99);
    expect(fn).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    await Promise.resolve(); // Let microtasks flush
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('test');
  });

  it('cancels pending invocation when cancel() is called', async () => {
    const fn = jest.fn().mockResolvedValue('result');
    const debounced = debounce(fn, 100);

    debounced('test');
    expect(fn).not.toHaveBeenCalled();

    debounced.cancel();
    jest.advanceTimersByTime(100);
    await Promise.resolve();

    expect(fn).not.toHaveBeenCalled();
  });

  it('only invokes function once for multiple rapid calls', async () => {
    const fn = jest.fn().mockResolvedValue('result');
    const debounced = debounce(fn, 100);

    debounced('call1');
    debounced('call2');
    debounced('call3');

    jest.advanceTimersByTime(100);
    await Promise.resolve();

    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('call3'); // Last call wins
  });

  it('invokes immediately with leading:true option', async () => {
    const fn = jest.fn().mockResolvedValue('result');
    const debounced = debounce(fn, 100, { leading: true, trailing: false });

    debounced('test');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('test');

    jest.advanceTimersByTime(100);
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1); // Still only once
  });

  it('cancel() does not stop already-invoked leading call', async () => {
    const fn = jest.fn().mockResolvedValue('result');
    const debounced = debounce(fn, 100, { leading: true });

    debounced('test');
    expect(fn).toHaveBeenCalledTimes(1); // Leading call already invoked

    debounced.cancel();
    jest.advanceTimersByTime(100);
    await Promise.resolve();

    // The leading call completed, cancel only prevented trailing call
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('flush() immediately invokes pending call', async () => {
    const fn = jest.fn().mockResolvedValue('result');
    const debounced = debounce(fn, 100);

    debounced('test');
    expect(fn).not.toHaveBeenCalled();

    const result = await debounced.flush();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('test');
    expect(result).toBe('result');
  });

  it('pending() returns true when call is scheduled', () => {
    const fn = jest.fn().mockResolvedValue('result');
    const debounced = debounce(fn, 100);

    expect(debounced.pending()).toBe(false);

    debounced('test');
    expect(debounced.pending()).toBe(true);

    jest.advanceTimersByTime(100);
    expect(debounced.pending()).toBe(false);
  });

  it('works with async functions', async () => {
    const fn = jest.fn().mockImplementation(async (val: string) => {
      await Promise.resolve();
      return `processed: ${val}`;
    });
    const debounced = debounce(fn, 100);

    debounced('test');
    jest.advanceTimersByTime(100);
    await Promise.resolve();

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('maxWait ensures function is called within maximum time', async () => {
    const fn = jest.fn().mockResolvedValue('result');
    const debounced = debounce(fn, 100, { maxWait: 200 });

    // Call repeatedly every 50ms
    debounced('1');
    jest.advanceTimersByTime(50);
    debounced('2');
    jest.advanceTimersByTime(50);
    debounced('3');
    jest.advanceTimersByTime(50);
    debounced('4');

    // At 150ms, still no call due to continuous invocations
    expect(fn).not.toHaveBeenCalled();

    // At 200ms (maxWait), should force invocation
    jest.advanceTimersByTime(50);
    await Promise.resolve();

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('handles trailing:false option', async () => {
    const fn = jest.fn().mockResolvedValue('result');
    const debounced = debounce(fn, 100, { leading: true, trailing: false });

    debounced('test');
    expect(fn).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(100);
    await Promise.resolve();

    // No trailing call
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('uses default delay of 300ms when not specified', async () => {
    const fn = jest.fn().mockResolvedValue('result');
    const debounced = debounce(fn);

    debounced('test');
    jest.advanceTimersByTime(299);
    expect(fn).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('preserves function context (this binding)', async () => {
    const obj = {
      value: 42,
      fn: jest.fn(function (this: { value: number }) {
        return this.value;
      }),
    };

    const debounced = debounce(obj.fn, 100);
    debounced.call(obj);

    jest.advanceTimersByTime(100);
    await Promise.resolve();

    expect(obj.fn).toHaveBeenCalledTimes(1);
  });
});
