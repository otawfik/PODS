import { sendPodMessage } from '../src/services/chat';
import { supabase } from '../src/services/supabase';

jest.mock('../src/services/supabase', () => ({ supabase: { from: jest.fn() }, check: jest.fn() }));

const insertReturning = (error: { message: string; code?: string } | null) => {
  const insert = jest.fn(() => Promise.resolve({ data: null, error }));
  jest.mocked(supabase.from).mockReturnValue({ insert } as unknown as ReturnType<typeof supabase.from>);
  return insert;
};

describe('sending a chat message', () => {
  it('uses the id the app chose, so a retry cannot post twice', async () => {
    const insert = insertReturning(null);
    await sendPodMessage('pod', 'me', 'Me', 'hi', 'id-1');
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ id: 'id-1', message: 'hi' }));
  });

  it('counts "already there" as sent: the first try got through', async () => {
    insertReturning({ message: 'duplicate key value', code: '23505' });
    await expect(sendPodMessage('pod', 'me', 'Me', 'hi', 'id-1')).resolves.toBeUndefined();
  });

  it('still fails on anything else', async () => {
    insertReturning({ message: 'blocked by filter' });
    await expect(sendPodMessage('pod', 'me', 'Me', 'hi', 'id-1')).rejects.toThrow('blocked by filter');
  });
});
