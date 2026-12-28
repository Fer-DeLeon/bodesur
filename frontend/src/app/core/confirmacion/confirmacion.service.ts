import { Injectable, signal } from '@angular/core';

export interface PreguntaConfirmacion {
  titulo: string;
  mensaje: string;
  textoSi: string;
  textoNo: string;
}

// Modal "¿Está seguro?" con SÍ / NO para toda la aplicación (se muestra desde app.html).
// Uso:  if (!(await this.confirmacion.preguntar('¿Querés eliminar esta foto?'))) return;
@Injectable({ providedIn: 'root' })
export class ConfirmacionService {
  readonly pregunta = signal<PreguntaConfirmacion | null>(null);
  private resolver: ((respuesta: boolean) => void) | null = null;

  preguntar(mensaje: string, titulo = '¿Está seguro?', textoSi = 'SÍ', textoNo = 'NO'): Promise<boolean> {
    // Si había otra pregunta abierta, se toma como "no"
    this.resolver?.(false);
    this.pregunta.set({ titulo, mensaje, textoSi, textoNo });
    return new Promise<boolean>(resolve => (this.resolver = resolve));
  }

  responder(respuesta: boolean) {
    const r = this.resolver;
    this.resolver = null;
    this.pregunta.set(null);
    r?.(respuesta);
  }
}
