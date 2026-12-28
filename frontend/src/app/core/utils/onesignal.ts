import { Capacitor } from '@capacitor/core';
import {
  getFirestore, doc, setDoc, getDoc, updateDoc, collection, query, where, getDocs,
  arrayUnion, arrayRemove
} from 'firebase/firestore';

// @ts-ignore
import OneSignal from 'onesignal-cordova-plugin';

type Coleccion = 'clientes' | 'empleados';

// Token (id de suscripción) de ESTE celular, si ya lo tiene
function tokenDeEsteCelular(): string | null {
  try {
    // @ts-ignore
    return OneSignal.User.pushSubscription.id || null;
  } catch {
    return null;
  }
}

// Un celular recibe las notificaciones SOLO de la cuenta con la que se ingresó por última vez.
// Por eso, antes de asociarlo a un usuario, se le quita a cualquier otro usuario que lo tuviera.
async function quitarDeOtrosUsuarios(token: string, coleccion: Coleccion, usuarioId: string) {
  const db = getFirestore();
  for (const col of ['clientes', 'empleados'] as Coleccion[]) {
    try {
      const [conLista, conCampo] = await Promise.all([
        getDocs(query(collection(db, col), where('pushTokens', 'array-contains', token))),
        getDocs(query(collection(db, col), where('pushToken', '==', token)))
      ]);
      const ids = new Set([...conLista.docs, ...conCampo.docs].map(d => d.id));
      for (const id of ids) {
        if (col === coleccion && id === usuarioId) continue;
        const ref = doc(db, col, id);
        const datos = (await getDoc(ref)).data() ?? {};
        await updateDoc(ref, {
          pushTokens: arrayRemove(token),
          ...(datos['pushToken'] === token ? { pushToken: null } : {})
        });
      }
    } catch (e) {
      console.error('No se pudo limpiar el token de otros usuarios', e);
    }
  }
}

async function guardarToken(coleccion: Coleccion, usuarioId: string, token: string) {
  await quitarDeOtrosUsuarios(token, coleccion, usuarioId);
  // pushTokens: una misma cuenta puede estar abierta en varios celulares (por ejemplo, el mozo
  // de prueba en el dispositivo 1 y en el 4) y la notificación tiene que llegar a todos.
  await setDoc(doc(getFirestore(), coleccion, usuarioId), {
    pushToken: token,
    pushTokens: arrayUnion(token)
  }, { merge: true });
}

// Asocia este celular con el usuario y guarda su token para poder enviarle notificaciones.
export async function vincularDispositivo(coleccion: Coleccion, usuarioId: string): Promise<void> {
  if (!Capacitor.isNativePlatform() || !usuarioId) return;
  try {
    // @ts-ignore
    OneSignal.login(usuarioId);

    const tokenActual = tokenDeEsteCelular();
    if (tokenActual) {
      await guardarToken(coleccion, usuarioId, tokenActual);
    }
    // Si el token todavía no está, o si cambia (reinstalación, permisos), se guarda cuando llegue
    // @ts-ignore
    OneSignal.User.pushSubscription.addEventListener('change', async (evento: any) => {
      const nuevo = evento?.current?.id;
      const activo = localStorage.getItem('usuarioActivoId');
      if (nuevo && (!activo || activo === usuarioId)) {
        await guardarToken(coleccion, usuarioId, nuevo);
      }
    });
  } catch (error) {
    console.error('Error al vincular el dispositivo con OneSignal:', error);
  }
}

// Al cerrar sesión: este celular deja de recibir las notificaciones de ese usuario
// (los otros celulares con la misma cuenta siguen recibiéndolas).
export async function desvincularDispositivo(coleccion: Coleccion, usuarioId: string): Promise<void> {
  if (!Capacitor.isNativePlatform() || !usuarioId) return;
  const token = tokenDeEsteCelular();
  if (!token) return;
  try {
    const ref = doc(getFirestore(), coleccion, usuarioId);
    const datos = (await getDoc(ref)).data() ?? {};
    await updateDoc(ref, {
      pushTokens: arrayRemove(token),
      ...(datos['pushToken'] === token ? { pushToken: null } : {})
    });
    // @ts-ignore
    OneSignal.logout();
  } catch (error) {
    console.error('Error al desvincular el dispositivo:', error);
  }
}

// Al abrir la aplicación con una sesión ya iniciada se vuelve a guardar el token,
// por si cambió desde la última vez.
export async function revincularSesionGuardada(): Promise<void> {
  const id = localStorage.getItem('usuarioActivoId');
  const rol = localStorage.getItem('rolUsuario');
  if (!id || !rol) return;
  await vincularDispositivo(rol === 'cliente' || rol === 'anonimo' ? 'clientes' : 'empleados', id);
}
