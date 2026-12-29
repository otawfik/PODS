import { countdown } from '../src/utils/dates';

const NOW = new Date('2027-01-21T17:00:00Z').getTime();
const inMinutes = (m: number) => new Date(NOW + m * 60_000).toISOString();

describe('countdown', () => {
  beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it.each([
    [35, '35m'],
    [130, '2h 10m'],
    [47 * 60 + 59, '47h 59m'],
    [48 * 60, '2 days'],
    [242 * 60 + 53, '10 days'],
  ])('%i minutes reads "%s"', (minutes, expected) => {
    expect(countdown(inMinutes(minutes))).toBe(expected);
  });

  it('says Expired once the time has passed', () => {
    expect(countdown(inMinutes(0))).toBe('Expired');
  });
});
