const net = require('node:net');

function isPublicHttps(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return false;
    // Use a DNS name for deployed builds, avoiding accidental local/private IPs.
    return net.isIP(host.replace(/^\[|\]$/g, '')) === 0 && host.includes('.');
  } catch { return false; }
}

module.exports = ({ config }) => {
  const deployed = ['preview', 'production'].includes(process.env.APP_VARIANT);
  const url = process.env.EXPO_PUBLIC_API_URL?.trim();
  const androidPackage = process.env.APP_ANDROID_PACKAGE?.trim();
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
  const projectId = process.env.EXPO_PROJECT_ID?.trim() || config.extra?.eas?.projectId;
  if (deployed && !isPublicHttps(url)) throw new Error('EXPO_PUBLIC_API_URL deve ser uma URL HTTPS pública para esta build.');
  if (deployed && !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(androidPackage || '')) throw new Error('Configure APP_ANDROID_PACKAGE para a build Android.');
  if (deployed && !mapsKey) throw new Error('Configure GOOGLE_MAPS_ANDROID_API_KEY para a build Android.');
  if (deployed && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId || '')) throw new Error('Configure EXPO_PROJECT_ID com o identificador do projeto EAS.');
  return {
    ...config,
    name: deployed ? 'FriendsZone' : config.name,
    ...(projectId ? { extra: { ...config.extra, eas: { ...config.extra?.eas, projectId } } } : {}),
    android: {
      ...config.android,
      ...(androidPackage ? { package: androidPackage } : {}),
      ...(mapsKey ? { config: { ...config.android?.config, googleMaps: { apiKey: mapsKey } } } : {}),
      ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
    },
  };
};
