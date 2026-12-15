const base = require('./app.json');
module.exports = () => {
  const expo = { ...base.expo };
  const mapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '';
  expo.android = { ...expo.android, config: { ...(expo.android?.config || {}), googleMaps: { apiKey: mapsKey } } };
  expo.ios = { ...expo.ios, config: { ...(expo.ios?.config || {}), googleMapsApiKey: mapsKey } };
  if (process.env.EAS_PROJECT_ID) expo.extra = { ...(expo.extra || {}), eas: { projectId: process.env.EAS_PROJECT_ID } };
  if (process.env.EXPO_OWNER) expo.owner = process.env.EXPO_OWNER;
  return { expo };
};
