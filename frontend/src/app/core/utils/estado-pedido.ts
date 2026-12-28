// Estado global del pedido a partir de los estados de cocina y barra
export function calcularEstadoGlobal(estadoCocina?: string, estadoBar?: string): string {
  const estados = [estadoCocina, estadoBar].filter((e): e is string => !!e);
  if (estados.every(e => e === 'listo')) return 'listo';
  if (estados.every(e => e === 'pendiente')) return 'pendiente';
  return 'en preparacion';
}