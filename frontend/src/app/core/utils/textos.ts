// Texto para mostrar los estados guardados en la base (con tildes y sin guiones)
const ESTADOS: Record<string, string> = {
  'pendiente_mozo': 'Esperando al mozo',
  'pendiente': 'Pendiente',
  'en preparacion': 'En preparación',
  'listo': 'Listo',
  'entregado': 'Entregado',
  'recibido': 'Recibido',
  'rechazado': 'Rechazado',
  'cuenta_pedida': 'Cuenta pedida',
  'pagando': 'Pago enviado',
  'pagado': 'Pagado',
  'vacia': 'Vacía',
  'ocupada': 'Ocupada'
};

export function textoEstado(estado?: string | null): string {
  if (!estado) return '';
  return ESTADOS[estado] ?? estado;
}

// Número de mesa a partir de lo guardado en el pedido (id del documento o "MESA-3")
export function numeroDeMesa(mesa: string | undefined | null, mesasPorId: Map<string, string>, numeroGuardado?: string | number | null): string {
  if (numeroGuardado !== undefined && numeroGuardado !== null && numeroGuardado !== '') return String(numeroGuardado);
  if (!mesa || mesa === 'Sin asignar') return 'Sin asignar';
  const limpio = mesa.replace('MESA-', '');
  return mesasPorId.get(limpio) ?? limpio;
}
