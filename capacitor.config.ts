import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rhockstarconnect.app',
  appName: 'Rhockstar Connect',
  webDir: 'mobile-shell',
  server: {
    url: 'https://rhockstarconnect.com',
    cleartext: false,
    allowNavigation: [
      'rhockstarconnect.com',
      '*.rhockstarconnect.com',
      '*.firebaseapp.com',
      '*.googleapis.com',
      'accounts.google.com',
      'checkout.flutterwave.com',
      'res.cloudinary.com',
    ],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#0f172a',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0f172a',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
