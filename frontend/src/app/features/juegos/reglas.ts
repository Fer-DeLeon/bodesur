// ¿Ya jugó alguna partida (a cualquier juego) en esta visita?
// Punto 15: el descuento solo se puede ganar en la primera partida.
export function jugoAlguna(cliente: any): boolean {
  const j = cliente?.intentosJugados || {};
  return !!(j.ruleta || j.dado || j.moneda);
}
