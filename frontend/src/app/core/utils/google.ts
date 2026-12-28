import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { Auth, GoogleAuthProvider, signInWithCredential, signInWithPopup, User } from '@angular/fire/auth';

// Ingreso con Google.
// En el celular usa la cuenta de Google del dispositivo (plugin nativo); en la computadora, la ventana emergente.
export async function ingresarConGoogle(auth: Auth): Promise<User> {
  if (!Capacitor.isNativePlatform()) {
    const credenciales = await signInWithPopup(auth, new GoogleAuthProvider());
    return credenciales.user;
  }

  const resultado = await FirebaseAuthentication.signInWithGoogle();
  const idToken = resultado.credential?.idToken;
  if (!idToken) {
    throw new Error('Google no devolvió las credenciales.');
  }
  const credenciales = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  return credenciales.user;
}

// Cierra también la sesión nativa de Google, así la próxima vez deja elegir otra cuenta
export async function cerrarSesionGoogle(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await FirebaseAuthentication.signOut();
  } catch {
    // Si no se había ingresado con Google no hay nada que cerrar
  }
}
