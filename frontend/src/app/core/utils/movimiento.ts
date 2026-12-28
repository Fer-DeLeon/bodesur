import { Motion } from '@capacitor/motion';
import type { PluginListenerHandle } from '@capacitor/core';

export interface AccionesMovimiento {
  izquierda: () => void;   // inclinar a la izquierda
  derecha: () => void;     // inclinar a la derecha
  adelante: () => void;    // inclinar hacia adelante (la parte de arriba se aleja)
  atras: () => void;       // inclinar hacia atrás
  sacudir: () => void;     // mover a la derecha e izquierda varias veces seguidas
}

// Punto 31: lee el giroscopio (orientación) y el acelerómetro del celular.
// Cada gesto se dispara una sola vez: para repetirlo hay que volver el celular a la posición inicial.
export class DetectorMovimiento {
  private escuchas: PluginListenerHandle[] = [];
  private betaInicial: number | null = null;
  private armadoLateral = true;
  private armadoFrontal = true;
  private bloqueadoHasta = 0;
  private cambiosSacudida: number[] = [];
  private ultimoSigno = 0;

  // Umbrales en grados y en m/s²
  private readonly INCLINACION = 22;
  private readonly NEUTRO = 9;
  private readonly FUERZA_SACUDIDA = 11;

  constructor(private acciones: AccionesMovimiento) {}

  async iniciar(): Promise<void> {
    // En iPhone hay que pedir permiso para usar los sensores
    const DME: any = (window as any).DeviceMotionEvent;
    if (DME && typeof DME.requestPermission === 'function') {
      try { await DME.requestPermission(); } catch { /* sin permiso */ }
    }

    this.escuchas.push(await Motion.addListener('orientation', e => this.alGirar(e.beta ?? 0, e.gamma ?? 0)));
    this.escuchas.push(await Motion.addListener('accel', e => this.alAcelerar(e.acceleration?.x ?? 0)));
  }

  async detener(): Promise<void> {
    for (const e of this.escuchas) await e.remove();
    this.escuchas = [];
    this.betaInicial = null;
  }

  // Toma la posición actual como la de "reposo"
  recalibrar() {
    this.betaInicial = null;
  }

  private alGirar(beta: number, gamma: number) {
    const ahora = Date.now();
    if (this.betaInicial === null) this.betaInicial = beta;
    if (ahora < this.bloqueadoHasta) return;

    // Izquierda / derecha (gamma): fotos
    if (this.armadoLateral && gamma <= -this.INCLINACION) {
      this.armadoLateral = false;
      this.acciones.izquierda();
    } else if (this.armadoLateral && gamma >= this.INCLINACION) {
      this.armadoLateral = false;
      this.acciones.derecha();
    } else if (Math.abs(gamma) < this.NEUTRO) {
      this.armadoLateral = true;
    }

    // Adelante / atrás (beta, relativo a cómo se tenía el celular): productos
    const delta = beta - this.betaInicial;
    if (this.armadoFrontal && delta <= -this.INCLINACION) {
      this.armadoFrontal = false;
      this.acciones.adelante();
    } else if (this.armadoFrontal && delta >= this.INCLINACION) {
      this.armadoFrontal = false;
      this.acciones.atras();
    } else if (Math.abs(delta) < this.NEUTRO) {
      this.armadoFrontal = true;
    }
  }

  // Sacudida: al menos 4 cambios bruscos de dirección (derecha-izquierda) en 1,2 segundos
  private alAcelerar(x: number) {
    if (Math.abs(x) < this.FUERZA_SACUDIDA) return;
    const signo = Math.sign(x);
    if (signo === this.ultimoSigno) return;
    this.ultimoSigno = signo;

    const ahora = Date.now();
    this.cambiosSacudida = this.cambiosSacudida.filter(t => ahora - t < 1200);
    this.cambiosSacudida.push(ahora);

    if (this.cambiosSacudida.length >= 4) {
      this.cambiosSacudida = [];
      // Durante un segundo se ignoran las inclinaciones que produjo la misma sacudida
      this.bloqueadoHasta = ahora + 1000;
      this.armadoLateral = false;
      this.armadoFrontal = false;
      this.acciones.sacudir();
    }
  }
}
