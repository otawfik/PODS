import { act, renderHook } from '@testing-library/react-native';
import { useSingleFlight } from '../src/hooks/useSingleFlight';

function controlled() {
  let finish: () => void = () => {};
  let fail: (e: Error) => void = () => {};
  const promise = new Promise<void>((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });
  return { promise, finish, fail };
}

describe('useSingleFlight', () => {
  it('ignores a second tap while the first request is still running', async () => {
    const first = controlled();
    const request = jest.fn(() => first.promise);
    const { result } = await renderHook(() => useSingleFlight(request));
    await act(async () => {
      void result.current();
      void result.current();
      first.finish();
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('runs again once the first request has finished', async () => {
    const request = jest.fn(() => Promise.resolve());
    const { result } = await renderHook(() => useSingleFlight(request));
    await act(async () => {
      await result.current();
    });
    await act(async () => {
      await result.current();
    });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('lets the student try again after a request fails', async () => {
    const first = controlled();
    const request = jest.fn().mockReturnValueOnce(first.promise).mockResolvedValue(undefined);
    const { result } = await renderHook(() => useSingleFlight(request));
    await act(async () => {
      const run = result.current();
      first.fail(new Error('offline'));
      await run.catch(() => {});
    });
    await act(async () => {
      await result.current();
    });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('passes arguments through to the request', async () => {
    const request = jest.fn((_code: string) => Promise.resolve());
    const { result } = await renderHook(() => useSingleFlight(request));
    await act(async () => {
      await result.current('123456');
    });
    expect(request).toHaveBeenCalledWith('123456');
  });
});
