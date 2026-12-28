import { getFirestore, doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';

// Estados en los que el cliente todavía tiene un pedido "vivo"
export const ESTADOS_PEDIDO_ACTIVO = [
  'pendiente_mozo', 'rechazado', 'pendiente', 'en preparacion',
  'listo', 'entregado', 'recibido', 'cuenta_pedida', 'pagando',
  'delivery_pendiente', 'en_camino'
];

export function limpiarSesionLocal(): void {
  ['usuarioActivoId', 'rolUsuario', 'clienteIdEnEspera', 'mesaEscaneada',
   'numeroMesaEscaneada', 'mesaVerificada', 'pedidoActivoIdParaEncuesta', 'filtroNotificaciones']
    .forEach(clave => localStorage.removeItem(clave));
}

// Decide a qué pantalla tiene que ir el usuario que ya tiene sesión en el dispositivo.
// Devuelve null si no hay sesión (se queda en la pantalla de inicio).
export async function rutaSegunSesion(): Promise<string | null> {
  const id = localStorage.getItem('usuarioActivoId');
  const rol = localStorage.getItem('rolUsuario');
  if (!id || !rol) return null;

  // Empleados, dueño y supervisor
  if (rol !== 'cliente' && rol !== 'anonimo') return '/ingreso-local';

  const db = getFirestore();
  const clienteSnap = await getDoc(doc(db, 'clientes', id));
  if (!clienteSnap.exists()) {
    limpiarSesionLocal();
    return null;
  }

  const cliente = clienteSnap.data();
  if (cliente['estadoMesa'] === 'en_espera') return '/sala-espera';

  if (cliente['estadoMesa'] === 'sentado' && cliente['mesaId']) {
    const pedidos = await getDocs(query(
      collection(db, 'pedidos'),
      where('clienteId', '==', id),
      where('estado', 'in', ESTADOS_PEDIDO_ACTIVO)
    ));
    // estado-pedido se encarga de derivar a la cuenta o a la espera de pago
    return pedidos.empty ? '/cliente-en-mesa' : '/estado-pedido';
  }

  // Pedido a domicilio en curso
  const pedidos = await getDocs(query(
    collection(db, 'pedidos'),
    where('clienteId', '==', id),
    where('estado', 'in', ESTADOS_PEDIDO_ACTIVO)
  ));
  if (pedidos.docs.some(d => d.data()['tipo'] === 'delivery')) return '/mi-delivery';

  return '/ingreso-local';
}
