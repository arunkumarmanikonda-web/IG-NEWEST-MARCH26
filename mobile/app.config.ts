import type { ExpoConfig } from 'expo/config';
import versions from './versions.json';

// Both stores use the existing India Gully application identifier.
const config: ExpoConfig = {
  name: 'India Gully',
  slug: 'india-gully',
  version: versions.default,
  orientation: 'default',
  icon: './assets/icon.png',
  scheme: 'indiagully',
  userInterfaceStyle: 'light',
  ios: {
    bundleIdentifier: 'com.indiagully.app',
    version: versions.ios,
    buildNumber: '7',
    supportsTablet: true,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: 'com.indiagully.app',
    versionCode: 9,
    allowBackup: false,
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#292821' },
    // Public browsing does not need camera, microphone, contacts, location or storage access.
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.VIBRATE', 'android.permission.RECORD_AUDIO', 'android.permission.CAMERA', 'android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE', 'android.permission.READ_MEDIA_IMAGES', 'android.permission.READ_MEDIA_VIDEO'],
  },
  web: { favicon: './assets/icon.png', name: 'India Gully', shortName: 'India Gully', description: 'Explore India Gully properties, HORECA collections and Perspectives.' },
  plugins: [
    'expo-web-browser',
    ['expo-local-authentication', { faceIDPermission: 'Use Face ID to reopen a protected India Gully workspace on this device.' }],
  ],
  extra: { publicCatalogue: 'https://indiagully.com/api/mobile/catalogue' },
};
export default config;
