// Fecha con hora y minutos, a partir de lo guardado en Firestore (Timestamp, número o texto)
export function formatearFecha(fecha: any): string {
  if (!fecha) return 'Sin fecha';
  const d: Date = fecha.toDate ? fecha.toDate() : new Date(fecha);
  if (isNaN(d.getTime())) return 'Sin fecha';
  return d.toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

export function milisegundos(fecha: any): number {
  if (!fecha) return 0;
  if (fecha.toMillis) return fecha.toMillis();
  const t = new Date(fecha).getTime();
  return isNaN(t) ? 0 : t;
}
