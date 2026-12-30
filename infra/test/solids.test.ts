import { handler as createHandler } from '../lambda/eventsCreate/index';
import { handler as exposuresHandler } from '../lambda/exposuresGet/index';
import { ddb } from '../lambda/shared/ddb';
import { ALLERGENS, SolidsDetailsSchema } from '../lambda/shared/types';

const send = jest.spyOn(ddb, 'send') as unknown as jest.Mock;

function request(body?: unknown, caregiverName: string | undefined = 'Test') {
  return {
    requestContext: { authorizer: { lambda: { caregiverName } } },
    body: body === undefined ? undefined : JSON.stringify(body),
  } as never;
}

function solids(startTime: string, allergens: string[]) {
  return { startTime, details: { description: 'x', allergens } };
}

beforeEach(() => send.mockReset());

describe('solids details', () => {
  test('trims the description and drops duplicate allergens', () => {
    expect(SolidsDetailsSchema.parse({ description: ' Oatmeal ', allergens: ['MILK', 'MILK'] })).toEqual({
      description: 'Oatmeal',
      allergens: ['MILK'],
    });
  });

  test('accepts no allergens', () => {
    expect(SolidsDetailsSchema.safeParse({ description: 'Banana', allergens: [] }).success).toBe(true);
  });

  test.each([
    ['blank description', { description: '   ', allergens: [] }],
    ['overlong description', { description: 'a'.repeat(201), allergens: [] }],
    ['unknown allergen', { description: 'Kiwi', allergens: ['KIWI'] }],
    ['missing allergens', { description: 'Kiwi' }],
  ])('rejects %s', (_name, details) => {
    expect(SolidsDetailsSchema.safeParse(details).success).toBe(false);
  });
});

describe('POST /events with solids', () => {
  test('stores the event under the solids index key', async () => {
    send.mockResolvedValue({});
    const res = await createHandler(
      request({
        type: 'SOLIDS',
        startTime: '2026-12-30T12:00:00.000Z',
        details: { description: 'Scrambled eggs', allergens: ['EGGS', 'MILK'] },
      }),
    );
    expect(res.statusCode).toBe(201);
    expect(send.mock.calls[0][0].input.Item).toMatchObject({
      type: 'SOLIDS',
      GSI1PK: 'BABY#default#TYPE#SOLIDS',
      details: { description: 'Scrambled eggs', allergens: ['EGGS', 'MILK'] },
    });
  });

  test('rejects feeding details', async () => {
    const res = await createHandler(
      request({ type: 'SOLIDS', startTime: '2026-12-30T12:00:00.000Z', details: { amountMl: 90 } }),
    );
    expect(res.statusCode).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('GET /exposures', () => {
  test('counts across every page and lists allergens never eaten', async () => {
    send
      .mockResolvedValueOnce({
        Items: [solids('2026-01-05T12:00:00.000Z', ['EGGS']), solids('2026-03-01T08:00:00.000Z', ['EGGS', 'MILK'])],
        LastEvaluatedKey: { PK: 'next' },
      })
      .mockResolvedValueOnce({ Items: [solids('2026-12-30T12:00:00.000Z', ['EGGS']), solids('2026-12-30T13:00:00.000Z', [])] });

    const res = await exposuresHandler(request());
    const { exposures } = JSON.parse(res.body as string);

    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0].input.ExclusiveStartKey).toEqual({ PK: 'next' });
    expect(exposures).toHaveLength(ALLERGENS.length);
    expect(exposures).toContainEqual({
      allergen: 'EGGS',
      count: 3,
      firstAt: '2026-01-05T12:00:00.000Z',
      lastAt: '2026-12-30T12:00:00.000Z',
    });
    expect(exposures).toContainEqual({
      allergen: 'MILK',
      count: 1,
      firstAt: '2026-03-01T08:00:00.000Z',
      lastAt: '2026-03-01T08:00:00.000Z',
    });
    expect(exposures).toContainEqual({ allergen: 'PEANUTS', count: 0, firstAt: null, lastAt: null });
  });

  test('requires a caregiver', async () => {
    const res = await exposuresHandler(request(undefined, ''));
    expect(res.statusCode).toBe(401);
  });
});
