const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const env = {
  ...process.env,
  APP_VARIANT: 'preview',
  APP_ANDROID_PACKAGE: 'com.example.friendszone',
  EXPO_PUBLIC_API_URL: 'https://api.example.test',
  GOOGLE_MAPS_ANDROID_API_KEY: 'test-only-key',
  EXPO_PROJECT_ID: '12345678-1234-1234-1234-123456789abc',
};
const output = execFileSync(process.execPath, ['node_modules/expo/bin/cli', 'config', '--type', 'prebuild', '--json'], { encoding: 'utf8', env });
const config = JSON.parse(output);
assert.equal(config.android.package, env.APP_ANDROID_PACKAGE);
assert.equal(config.android.config.googleMaps.apiKey, env.GOOGLE_MAPS_ANDROID_API_KEY);
assert.equal(config.extra.eas.projectId, env.EXPO_PROJECT_ID);
console.log('Expo loaded the preview build configuration.');
