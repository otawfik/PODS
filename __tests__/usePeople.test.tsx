import { renderHook, waitFor } from '@testing-library/react-native';
import { usePeople } from '../src/hooks/usePeople';
import { getUserProfiles } from '../src/services/auth';

jest.mock('../src/services/auth', () => ({ getUserProfiles: jest.fn() }));
const load = getUserProfiles as jest.Mock;

beforeEach(() => load.mockReset());

it('only asks for people it has not seen', async () => {
  load.mockImplementation(async (ids: string[]) =>
    Object.fromEntries(ids.map((id) => [id, { uid: id }])),
  );
  const { result, rerender } = await renderHook(({ ids }: { ids: string[] }) => usePeople(ids), {
    initialProps: { ids: ['a', 'b', 'a'] },
  });
  await waitFor(() => expect(Object.keys(result.current)).toEqual(['a', 'b']));
  await rerender({ ids: ['a', 'b', 'c'] });
  await waitFor(() => expect(result.current.c).toBeTruthy());
  expect(load.mock.calls).toEqual([[['a', 'b']], [['c']]]);
});

it('does not keep asking for someone who is gone', async () => {
  load.mockResolvedValue({});
  const { rerender } = await renderHook(({ ids }: { ids: string[] }) => usePeople(ids), {
    initialProps: { ids: ['gone'] },
  });
  await rerender({ ids: ['gone', 'gone'] });
  expect(load).toHaveBeenCalledTimes(1);
});
