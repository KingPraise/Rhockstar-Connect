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
      backgroundColor: '#000b29',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#000b29',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
