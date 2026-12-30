// The handlers read these when they are imported. The credentials are dummies,
// so links can be signed and no test can reach a real account.
process.env.PHOTO_BUCKET = 'photo-bucket';
process.env.AWS_REGION = 'us-east-1';
process.env.AWS_ACCESS_KEY_ID = 'test';
process.env.AWS_SECRET_ACCESS_KEY = 'test';
delete process.env.AWS_PROFILE;
delete process.env.AWS_SESSION_TOKEN;
