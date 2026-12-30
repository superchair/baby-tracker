import { handler as clearHandler } from '../lambda/milestonesClear/index';
import { handler as listHandler } from '../lambda/milestonesList/index';
import { handler as setHandler } from '../lambda/milestonesSet/index';
import { ddb } from '../lambda/shared/ddb';
import { s3 } from '../lambda/shared/photos';
import { MILESTONE_IDS } from '../lambda/shared/types';

const send = jest.spyOn(ddb, 'send') as unknown as jest.Mock;
// Photos are covered in photos.test.ts.
jest.spyOn(s3, 'send').mockImplementation(async () => ({}));

function request(id?: string, body?: unknown, caregiverName = 'Test') {
  return {
    requestContext: { authorizer: { lambda: { caregiverName } } },
    pathParameters: id === undefined ? undefined : { id },
    body: body === undefined ? undefined : JSON.stringify(body),
  } as never;
}

/** Answers the config read, then the existing-milestone read, then the write. */
function mockTable({ birthDate = null as string | null, existing = undefined as unknown } = {}) {
  send
    .mockResolvedValueOnce({ Item: { babyBirthDate: birthDate } })
    .mockResolvedValueOnce({ Item: existing })
    .mockResolvedValueOnce({});
}

const writes = () => send.mock.calls.map(([c]) => c).filter((c) => c.constructor.name === 'PutCommand');

beforeEach(() => {
  send.mockReset();
  jest.useFakeTimers({ now: new Date('2026-12-30T12:00:00.000Z') });
});
afterEach(() => jest.useRealTimers());

test('milestone ids are unique', () => {
  expect(new Set(MILESTONE_IDS).size).toBe(MILESTONE_IDS.length);
});

describe('PUT /milestones/{id}', () => {
  test('records a milestone under its own key', async () => {
    mockTable({ birthDate: '2026-06-01' });
    const res = await setHandler(request('FIRST_TOOTH', { date: '2026-12-29', description: ' Bottom left ' }));
    expect(res.statusCode).toBe(200);
    expect(writes()[0].input.Item).toEqual({
      PK: 'BABY#default',
      SK: 'MILESTONE#FIRST_TOOTH',
      id: 'FIRST_TOOTH',
      date: '2026-12-29',
      description: 'Bottom left',
      createdBy: 'Test',
      createdAt: '2026-12-30T12:00:00.000Z',
    });
  });

  test('an edit replaces date and description but keeps attribution', async () => {
    mockTable({
      existing: { date: '2026-12-01', description: 'old', createdBy: 'Other', createdAt: '2026-12-01T00:00:00.000Z' },
    });
    const res = await setHandler(request('COOS', { date: '2026-11-30', description: '' }));
    const body = JSON.parse(res.body as string);
    expect(body).toEqual({
      id: 'COOS',
      date: '2026-11-30',
      createdBy: 'Other',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
  });

  test('accepts the birth date itself, and today in the timezone furthest ahead', async () => {
    mockTable({ birthDate: '2026-06-01' });
    expect((await setHandler(request('FIRST_BATH', { date: '2026-06-01' }))).statusCode).toBe(200);
    mockTable();
    expect((await setHandler(request('FIRST_BATH', { date: '2026-12-31' }))).statusCode).toBe(200);
  });

  test.each([
    ['a future date', { date: '2027-01-01' }],
    ['a date before birth', { date: '2026-05-31' }],
    ['an impossible date', { date: '2026-02-30' }],
    ['a timestamp', { date: '2026-12-29T12:00:00.000Z' }],
    ['a missing date', {}],
    ['an overlong description', { date: '2026-12-29', description: 'a'.repeat(2001) }],
  ])('rejects %s', async (_name, body) => {
    mockTable({ birthDate: '2026-06-01' });
    expect((await setHandler(request('COOS', body))).statusCode).toBe(400);
    expect(writes()).toHaveLength(0);
  });

  test('rejects an unknown milestone', async () => {
    expect((await setHandler(request('FIRST_CAR', { date: '2026-12-29' }))).statusCode).toBe(404);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('GET /milestones', () => {
  test('returns reached milestones without table keys', async () => {
    const milestone = { id: 'COOS', date: '2026-12-01', createdBy: 'Test', createdAt: '2026-12-01T00:00:00.000Z' };
    send.mockResolvedValue({ Items: [{ PK: 'BABY#default', SK: 'MILESTONE#COOS', ...milestone }] });
    const res = await listHandler(request());
    expect(JSON.parse(res.body as string)).toEqual({ milestones: [milestone] });
  });
});

describe('DELETE /milestones/{id}', () => {
  test('deletes only that milestone', async () => {
    send.mockResolvedValue({});
    expect((await clearHandler(request('COOS'))).statusCode).toBe(204);
    expect(send.mock.calls[0][0].input.Key).toEqual({ PK: 'BABY#default', SK: 'MILESTONE#COOS' });
  });

  test('rejects an unknown milestone', async () => {
    expect((await clearHandler(request('FIRST_CAR'))).statusCode).toBe(404);
    expect(send).not.toHaveBeenCalled();
  });
});

test.each([
  ['list', listHandler],
  ['set', setHandler],
  ['clear', clearHandler],
])('%s requires a caregiver', async (_name, handler) => {
  expect((await handler(request('COOS', { date: '2026-12-29' }, ''))).statusCode).toBe(401);
});
