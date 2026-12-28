import { getFirestore, collection, getDocs, getDoc, doc, addDoc } from 'firebase/firestore';

// Único lugar donde vive la configuración de OneSignal
const ONESIGNAL_APP_ID = 'a1a5b650-7f78-4808-b0d6-bab32d5de185';
// La REST API Key de OneSignal no se publica. En producción, el envío debería hacerse desde un backend.
const ONESIGNAL_REST_KEY = 'TU_ONESIGNAL_REST_API_KEY';

// 'dueño' y 'dueno' son el mismo perfil
export function normalizarRol(rol: unknown): string {
  const r = String(rol ?? '').trim().toLowerCase();
  return r === 'dueño' ? 'dueno' : r;
}

// Tokens de todos los empleados que tengan alguno de los perfiles pedidos
export async function tokensDeEmpleados(roles: string[]): Promise<string[]> {
  const buscados = roles.map(normalizarRol);
  const snap = await getDocs(collection(getFirestore(), 'empleados'));
  const tokens: string[] = [];
  snap.forEach(d => {
    const datos = d.data();
    const rol = normalizarRol(datos['perfil'] || datos['rol']);
    if (buscados.includes(rol)) tokens.push(...tokensDe(datos));
  });
  return [...new Set(tokens)];
}

export async function tokensDeCliente(clienteId?: string | null): Promise<string[]> {
  if (!clienteId) return [];
  const snap = await getDoc(doc(getFirestore(), 'clientes', clienteId));
  return snap.exists() ? [...new Set(tokensDe(snap.data()))] : [];
}

// Un usuario puede tener la sesión abierta en más de un celular
function tokensDe(datos: any): string[] {
  const lista: string[] = Array.isArray(datos?.['pushTokens']) ? datos['pushTokens'] : [];
  return [...lista, datos?.['pushToken']].filter((t): t is string => typeof t === 'string' && t.length > 0);
}

// Envía la notificación push. "ruta" es la pantalla que se abre al tocarla.
export async function enviarPush(tokens: string[], titulo: string, mensaje: string, ruta?: string): Promise<void> {
  if (tokens.length === 0) return;
  const cuerpo: any = {
    app_id: ONESIGNAL_APP_ID,
    include_subscription_ids: tokens,
    headings: { en: titulo, es: titulo },
    contents: { en: mensaje, es: mensaje },
    priority: 10,
    android_sound: 'notification',
    android_visibility: 1
  };
  if (ruta) cuerpo.data = { ruta };

  const respuesta = await fetch('https://onesignal.com/api/v1/notifications', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Basic ' + ONESIGNAL_REST_KEY
    },
    body: JSON.stringify(cuerpo)
  });
  if (!respuesta.ok) {
    console.error('OneSignal rechazó el envío:', respuesta.status, await respuesta.text());
  }
}

// Guarda la notificación para el historial (la campana)
export async function registrarNotificacion(datos: {
  titulo: string; mensaje: string; ruta: string; destino: string; clienteId?: string;
}): Promise<void> {
  // Si falla el historial, NO tiene que impedir que salga la notificación push
  try {
    await addDoc(collection(getFirestore(), 'notificaciones'), {
      ...datos,
      leido: false,
      fecha: Date.now()
    });
  } catch (e) {
    console.error('No se pudo guardar la notificación en el historial', e);
  }
}

// Rutas que quedaron guardadas en notificaciones viejas y que no existen en la aplicación
const RUTAS_VIEJAS: Record<string, string> = {
  '/pedidos-pendientes': '/recibir-pedidos',
  '/cobrar-mesa': '/pagos',
  '/entregar-pedidos': '/pedidos-mozo',
  '/': '/historial-notificaciones'
};

export function normalizarRuta(ruta: string): string {
  return RUTAS_VIEJAS[ruta] ?? ruta;
}
