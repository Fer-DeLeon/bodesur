import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.app',
  appName: 'Bodesur',
  webDir: 'dist/frontend/browser',
  plugins: {
    // Punto 23: ingreso con Google desde la cuenta del celular.
    // skipNativeAuth: el plugin solo trae el token y el ingreso a Firebase lo hace la aplicación.
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com']
    }
  }
};

export default config;
