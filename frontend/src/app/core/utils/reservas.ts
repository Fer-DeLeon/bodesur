import { getFirestore, collection, query, where, getDocs, doc, updateDoc } from 'firebase/firestore';

// Tiempos de las reservas (en minutos)
export const BLOQUEO_ANTES_MIN = 60;   // la mesa se reserva desde una hora antes
export const ESPERA_MAXIMA_MIN = 45;   // pasados 45 minutos sin que llegue, se libera
export const LLEGADA_ANTES_MIN = 30;   // el cliente puede sentarse desde 30 minutos antes
export const DURACION_ESTADIA_MIN = 120; // dos reservas en la misma mesa deben estar a 2 horas

export interface Reserva {
  id: string;
  clienteId: string;
  clienteNombre: string;
  clienteEmail: string;
  fechaHora: number;          // milisegundos
  personas: number;
  tipoMesa: string;
  comentario?: string;
  estado: 'pendiente' | 'confirmada' | 'rechazada' | 'cumplida' | 'vencida' | 'cancelada';
  mesaId?: string | null;
  mesaNumero?: string | null;
  motivoRechazo?: string | null;
  creada: number;
}

const MIN = 60000;

export function textoFechaHora(ms: number): string {
  return new Date(ms).toLocaleString('es-AR', {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

export function textoEstadoReserva(estado: string): string {
  return ({
    pendiente: 'Pendiente de confirmación',
    confirmada: 'Confirmada',
    rechazada: 'Rechazada',
    cumplida: 'Cumplida',
    vencida: 'Vencida (no se presentó)',
    cancelada: 'Cancelada'
  } as Record<string, string>)[estado] ?? estado;
}

// Reservas confirmadas que siguen vigentes.
// Las que pasaron los 45 minutos de espera se marcan como vencidas (así la mesa se libera).
export async function reservasConfirmadasVigentes(): Promise<Reserva[]> {
  const db = getFirestore();
  const snap = await getDocs(query(collection(db, 'reservas'), where('estado', '==', 'confirmada')));
  const ahora = Date.now();
  const vigentes: Reserva[] = [];
  for (const d of snap.docs) {
    const r = { id: d.id, ...(d.data() as any) } as Reserva;
    if (ahora > r.fechaHora + ESPERA_MAXIMA_MIN * MIN) {
      try { await updateDoc(d.ref, { estado: 'vencida' }); } catch (e) { console.error(e); }
    } else {
      vigentes.push(r);
    }
  }
  return vigentes;
}

// ¿La mesa está reservada en este momento? (desde 1 hora antes hasta 45 minutos después)
export function mesaReservadaAhora(mesaId: string, reservas: Reserva[], ahora = Date.now()): Reserva | null {
  return reservas.find(r =>
    r.mesaId === mesaId &&
    ahora >= r.fechaHora - BLOQUEO_ANTES_MIN * MIN &&
    ahora <= r.fechaHora + ESPERA_MAXIMA_MIN * MIN
  ) ?? null;
}

// ¿La mesa ya tiene otra reserva confirmada cerca de ese horario?
export function mesaConConflicto(mesaId: string, fechaHora: number, reservas: Reserva[]): boolean {
  return reservas.some(r => r.mesaId === mesaId && Math.abs(r.fechaHora - fechaHora) < DURACION_ESTADIA_MIN * MIN);
}

// ¿El cliente puede sentarse ahora con esta reserva?
export function reservaEnHorarioDeLlegada(r: Reserva, ahora = Date.now()): boolean {
  return ahora >= r.fechaHora - LLEGADA_ANTES_MIN * MIN && ahora <= r.fechaHora + ESPERA_MAXIMA_MIN * MIN;
}
