import { isDeploymentApiUrl } from '../src/utils/apiEnvironment';

test('deployed API accepts an HTTPS hostname', () => {
  expect(isDeploymentApiUrl('https://api.example.test')).toBe(true);
});
test.each([undefined, '', 'http://api.example.test', 'https://localhost:5085', 'https://10.0.2.2:5085', 'https://192.168.1.10', 'https://user:pass@api.example.test', 'https://api.example.test?token=x'])('deployed API rejects unsafe or local value %s', (url) => {
  expect(isDeploymentApiUrl(url)).toBe(false);
});
