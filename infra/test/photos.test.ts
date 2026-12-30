import * as cdk from 'aws-cdk-lib/core';
import { Template } from 'aws-cdk-lib/assertions';
import { handler as clearHandler } from '../lambda/milestonesClear/index';
import { handler as listHandler } from '../lambda/milestonesList/index';
import { handler as setHandler } from '../lambda/milestonesSet/index';
import { handler as uploadHandler } from '../lambda/photoUploadsCreate/index';
import { ddb } from '../lambda/shared/ddb';
import { s3 } from '../lambda/shared/photos';
import { createPhotoBucket } from '../lib/photos';

const ids = Array.from({ length: 7 }, (_, i) => `00000000-0000-4000-8000-00000000000${i}`);
const [A, B, C] = ids;

/** Every table and bucket call, in order. */
let calls: { name: string; input: any }[];
let milestone: Record<string, unknown> | undefined;
let failing: Record<string, Error>;
let s3Responses: Record<string, unknown>;

function record(command: any) {
  const name = command.constructor.name;
  calls.push({ name, input: command.input });
  if (failing[name]) throw failing[name];
}

beforeEach(() => {
  calls = [];
  failing = {};
  s3Responses = {};
  milestone = undefined;
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(ddb, 'send').mockImplementation(async (command: any) => {
    record(command);
    if (command.constructor.name === 'QueryCommand') return { Items: milestone ? [milestone] : [] };
    if (command.constructor.name !== 'GetCommand') return {};
    return { Item: command.input.Key.PK === 'CONFIG' ? { babyBirthDate: null } : milestone };
  });
  jest.spyOn(s3, 'send').mockImplementation(async (command: any) => {
    record(command);
    return s3Responses[command.constructor.name] ?? {};
  });
});
afterEach(() => jest.restoreAllMocks());

function reachedWith(...photoIds: string[]) {
  milestone = {
    PK: 'BABY#default',
    SK: 'MILESTONE#COOS',
    id: 'COOS',
    date: '2026-01-01',
    createdBy: 'Test',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...(photoIds.length > 0 && { photoIds }),
  };
}

function request(body?: unknown, caregiverName = 'Test') {
  return {
    requestContext: { authorizer: { lambda: { caregiverName } } },
    pathParameters: { id: 'COOS' },
    body: body === undefined ? undefined : JSON.stringify(body),
  } as never;
}

const save = (changes: object) => setHandler(request({ date: '2026-01-01', ...changes }));
const inputs = (name: string) => calls.filter((c) => c.name === name).map((c) => c.input);
const deletedKeys = () => inputs('DeleteObjectsCommand').flatMap((i) => i.Delete.Objects.map((o: any) => o.Key));
const files = (prefix: string, id: string) => [`${prefix}/${id}/photo.jpg`, `${prefix}/${id}/thumbnail.jpg`];

describe('saving photos', () => {
  test('attaches uploads in the order given, then drops the pending files', async () => {
    const res = await save({ addPhotoIds: [B, A] });
    expect(res.statusCode).toBe(200);
    expect(inputs('CopyObjectCommand').map((i) => [i.CopySource, i.Key])).toEqual([
      [`photo-bucket/pending/${B}/photo.jpg`, `milestones/COOS/${B}/photo.jpg`],
      [`photo-bucket/pending/${B}/thumbnail.jpg`, `milestones/COOS/${B}/thumbnail.jpg`],
      [`photo-bucket/pending/${A}/photo.jpg`, `milestones/COOS/${A}/photo.jpg`],
      [`photo-bucket/pending/${A}/thumbnail.jpg`, `milestones/COOS/${A}/thumbnail.jpg`],
    ]);
    expect(inputs('PutCommand')[0].Item.photoIds).toEqual([B, A]);
    expect(deletedKeys()).toEqual([...files('pending', B), ...files('pending', A)]);
    expect(JSON.parse(res.body as string).photos.map((p: any) => p.id)).toEqual([B, A]);
  });

  test('keeps existing photos when the request does not mention them', async () => {
    reachedWith(A, B);
    expect((await save({})).statusCode).toBe(200);
    expect(inputs('PutCommand')[0].Item.photoIds).toEqual([A, B]);
    expect(deletedKeys()).toEqual([]);
  });

  test('removes only the listed photos, after the milestone is saved', async () => {
    reachedWith(A, B);
    expect((await save({ addPhotoIds: [C], removePhotoIds: [A] })).statusCode).toBe(200);
    expect(inputs('PutCommand')[0].Item.photoIds).toEqual([B, C]);
    expect(deletedKeys()).toEqual([...files('milestones/COOS', A), ...files('pending', C)]);
    const names = calls.map((c) => c.name);
    expect(names.indexOf('PutCommand')).toBeLessThan(names.indexOf('DeleteObjectsCommand'));
  });

  test('retrying a save neither duplicates a photo nor skips its deletion', async () => {
    reachedWith(B);
    expect((await save({ addPhotoIds: [B], removePhotoIds: [A] })).statusCode).toBe(200);
    expect(inputs('CopyObjectCommand')).toEqual([]);
    expect(inputs('PutCommand')[0].Item.photoIds).toEqual([B]);
    expect(deletedKeys()).toEqual(files('milestones/COOS', A));
  });

  test('allows 6 photos, counting removals, but not 7', async () => {
    reachedWith(...ids.slice(0, 6));
    expect((await save({ addPhotoIds: [ids[6]] })).statusCode).toBe(400);
    expect(inputs('PutCommand')).toEqual([]);
    expect((await save({ addPhotoIds: [ids[6]], removePhotoIds: [A] })).statusCode).toBe(200);
  });

  test.each([['../../COOS'], ['not-a-uuid'], ['']])('rejects the photo id %p', async (id) => {
    expect((await save({ addPhotoIds: [id] })).statusCode).toBe(400);
    expect((await save({ removePhotoIds: [id] })).statusCode).toBe(400);
    expect(calls).toEqual([]);
  });

  test('explains an expired upload and saves nothing', async () => {
    failing.CopyObjectCommand = Object.assign(new Error(), { name: 'NoSuchKey' });
    const res = await save({ addPhotoIds: [A] });
    expect(res.statusCode).toBe(400);
    expect(res.body).toContain('expired');
    expect(inputs('PutCommand')).toEqual([]);
  });

  test('deletes nothing when someone else changed the milestone first', async () => {
    reachedWith(A);
    failing.PutCommand = Object.assign(new Error(), { name: 'ConditionalCheckFailedException' });
    expect((await save({ removePhotoIds: [A] })).statusCode).toBe(409);
    expect(deletedKeys()).toEqual([]);
  });

  test('guards the write with what it read', async () => {
    await save({});
    reachedWith();
    await save({});
    reachedWith(A);
    await save({});
    expect(inputs('PutCommand').map((i) => [i.ConditionExpression, i.ExpressionAttributeValues])).toEqual([
      ['attribute_not_exists(PK)', undefined],
      ['attribute_exists(PK) AND attribute_not_exists(photoIds)', undefined],
      ['photoIds = :photoIds', { ':photoIds': [A] }],
    ]);
  });

  test('reports a removal that S3 refused', async () => {
    reachedWith(A);
    s3Responses.DeleteObjectsCommand = { Errors: [{ Code: 'InternalError' }] };
    expect((await save({ removePhotoIds: [A] })).statusCode).toBe(500);
  });
});

describe('listing photos', () => {
  test('returns links that expire after an hour', async () => {
    reachedWith(A);
    const body = JSON.parse((await listHandler(request())).body as string);
    const [photo] = body.milestones[0].photos;
    expect(photo.id).toBe(A);
    expect(photo.url).toContain(`/milestones/COOS/${A}/photo.jpg?`);
    expect(photo.thumbnailUrl).toContain(`/milestones/COOS/${A}/thumbnail.jpg?`);
    expect(new URL(photo.url).searchParams.get('X-Amz-Expires')).toBe('3600');
    expect(body.milestones[0]).not.toHaveProperty('photoIds');
  });
});

describe('clearing a milestone', () => {
  test('deletes every file under it before the milestone', async () => {
    s3Responses.ListObjectsV2Command = { Contents: files('milestones/COOS', A).map((Key) => ({ Key })) };
    expect((await clearHandler(request())).statusCode).toBe(204);
    expect(inputs('ListObjectsV2Command')[0].Prefix).toBe('milestones/COOS/');
    expect(deletedKeys()).toEqual(files('milestones/COOS', A));
    expect(calls.at(-1)?.name).toBe('DeleteCommand');
  });

  test('keeps the milestone when its photos could not be deleted', async () => {
    s3Responses.ListObjectsV2Command = { Contents: [{ Key: 'milestones/COOS/x' }] };
    s3Responses.DeleteObjectsCommand = { Errors: [{ Code: 'InternalError' }] };
    expect((await clearHandler(request())).statusCode).toBe(500);
    expect(inputs('DeleteCommand')).toEqual([]);
  });
});

describe('POST /photo-uploads', () => {
  test('signs size-limited JPEG uploads to the pending area', async () => {
    const res = await uploadHandler(request());
    expect(res.statusCode).toBe(201);
    const { id, photo, thumbnail } = JSON.parse(res.body as string);
    expect([photo.fields.key, thumbnail.fields.key]).toEqual(files('pending', id));
    const { conditions } = JSON.parse(Buffer.from(photo.fields.Policy, 'base64').toString());
    expect(conditions).toContainEqual(['content-length-range', 1, 5 * 1024 * 1024]);
    expect(conditions).toContainEqual({ 'Content-Type': 'image/jpeg' });
  });

  test('requires a caregiver', async () => {
    expect((await uploadHandler(request(undefined, ''))).statusCode).toBe(401);
  });
});

test('the photo bucket is private, survives stack deletion and keeps no old versions', () => {
  const stack = new cdk.Stack();
  createPhotoBucket(stack, ['https://example.com']);
  const template = Template.fromStack(stack);
  template.hasResource('AWS::S3::Bucket', {
    DeletionPolicy: 'Retain',
    Properties: {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      LifecycleConfiguration: { Rules: [{ Prefix: 'pending/', ExpirationInDays: 1, Status: 'Enabled' }] },
    },
  });
  const [bucket] = Object.values(template.findResources('AWS::S3::Bucket'));
  expect(bucket.Properties).not.toHaveProperty('VersioningConfiguration');
});
