const makeConfig = require('../app.config.cjs') as (input: { config: Record<string, unknown> }) => Record<string, any>;
const originalEnv = process.env;

beforeEach(() => { process.env = { ...originalEnv }; });
afterAll(() => { process.env = originalEnv; });

test('local config does not require cloud credentials', () => {
  delete process.env.APP_VARIANT;
  delete process.env.APP_ANDROID_PACKAGE;
  expect(makeConfig({ config: { name: 'Local' } }).name).toBe('Local');
});

test.each(['http://example.com', 'https://localhost:5085', 'https://10.0.2.2:5085', 'https://192.168.1.5'])('beta rejects local or insecure API: %s', (url) => {
  process.env.APP_VARIANT = 'preview';
  process.env.EXPO_PUBLIC_API_URL = url;
  expect(() => makeConfig({ config: {} })).toThrow('HTTPS pública');
});

test('beta uses HTTPS, the Android package and its maps key', () => {
  process.env.APP_VARIANT = 'preview';
  process.env.EXPO_PUBLIC_API_URL = 'https://api.example.test';
  process.env.APP_ANDROID_PACKAGE = 'com.example.friendszone';
  process.env.GOOGLE_MAPS_ANDROID_API_KEY = 'fake-test-key';
  process.env.EXPO_PROJECT_ID = '12345678-1234-1234-1234-123456789abc';
  const config = makeConfig({ config: { android: { permissions: ['ACCESS_FINE_LOCATION'] } } });
  expect(config.android.package).toBe('com.example.friendszone');
  expect(config.android.config.googleMaps.apiKey).toBe('fake-test-key');
  expect(config.android.permissions).toEqual(['ACCESS_FINE_LOCATION']);
  expect(config.extra.eas.projectId).toBe(process.env.EXPO_PROJECT_ID);
});
