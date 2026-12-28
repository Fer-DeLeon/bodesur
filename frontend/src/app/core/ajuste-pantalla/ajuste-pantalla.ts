import { Injectable, NgZone, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

/**
 * Ajuste automático al alto del celular.
 *
 * La app no tiene scroll. Si en un celular más bajo (o con la letra del sistema más grande)
 * una pantalla no entra, en vez de cortarse se achica toda un poco, lo justo para que entre.
 * En los celulares donde ya entra no cambia nada.
 */
@Injectable({ providedIn: 'root' })
export class AjustePantallaService {
  private router = inject(Router);
  private zona = inject(NgZone);

  private static readonly MINIMO = 0.7;  // nunca achica a menos del 70 %
  private static readonly PASO = 0.03;
  // Zonas que recortan a propósito (logos redondos, fotos, mapas)
  private static readonly IGNORAR = /circulo-logo|contenedor-logo|logo|carrusel|item-foto|leaflet|mapa/;

  private pendiente: any = null;
  private raizActual: HTMLElement | null = null;

  iniciar() {
    this.zona.runOutsideAngular(() => {
      this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.programar(50));
      window.addEventListener('resize', () => this.programar(100));
      new MutationObserver(() => this.programar(120))
        .observe(document.body, { childList: true, subtree: true, characterData: true });
    });
  }

  private programar(ms: number) {
    clearTimeout(this.pendiente);
    this.pendiente = setTimeout(() => this.ajustar(), ms);
  }

  /** Contenedor principal de la pantalla que está a la vista */
  private buscarRaiz(): HTMLElement | null {
    const salida = document.querySelector('app-root router-outlet');
    const host = salida?.nextElementSibling as HTMLElement | null;
    if (!host) return null;
    const alto = window.innerHeight;
    const hijos = Array.from(host.children) as HTMLElement[];
    // El que ocupa la pantalla (si el componente tiene modales u otros elementos sueltos)
    const principal = hijos.find(h => {
      const r = h.getBoundingClientRect();
      return r.height >= alto * 0.6 || h.scrollHeight >= alto * 0.6;
    });
    return principal ?? null;
  }

  private desborda(raiz: HTMLElement): boolean {
    const doc = document.scrollingElement as HTMLElement;
    if (doc.scrollHeight > window.innerHeight + 2) return true;
    const elementos = [raiz, ...Array.from(raiz.querySelectorAll<HTMLElement>('*'))];
    for (const e of elementos) {
      if (e.clientHeight < 40 || e.scrollHeight <= e.clientHeight + 2) continue;
      if (/^(IMG|INPUT|TEXTAREA|SELECT|SVG|CANVAS|VIDEO)$/i.test(e.tagName)) continue;
      if (AjustePantallaService.IGNORAR.test(String(e.className))) continue;
      const s = getComputedStyle(e);
      if (s.position === 'fixed') continue;
      if (/hidden|auto|scroll|clip/.test(s.overflowY) || e === raiz) return true;
    }
    return false;
  }

  private aplicar(raiz: HTMLElement, z: number) {
    // El contenedor de afuera recorta, así el tamaño "armado" no agranda la página
    const host = raiz.parentElement;
    if (host) {
      if (z >= 0.999) {
        host.style.removeProperty('display');
        host.style.removeProperty('height');
        host.style.removeProperty('overflow');
      } else {
        host.style.display = 'block';
        host.style.height = '100dvh';
        host.style.overflow = 'hidden';
      }
    }
    if (z >= 0.999) {
      raiz.style.removeProperty('transform');
      raiz.style.removeProperty('transform-origin');
      raiz.style.removeProperty('width');
      raiz.style.removeProperty('height');
      raiz.style.removeProperty('min-height');
      raiz.style.removeProperty('max-height');
      delete raiz.dataset['ajuste'];
      return;
    }
    // Se arma la pantalla como si el celular fuera más grande y después se la achica entera
    raiz.style.transformOrigin = 'top left';
    raiz.style.transform = `scale(${z})`;
    raiz.style.width = `${100 / z}vw`;
    raiz.style.height = `${100 / z}dvh`;
    raiz.style.minHeight = `${100 / z}dvh`;
    raiz.style.maxHeight = `${100 / z}dvh`;
    raiz.dataset['ajuste'] = String(z);
  }

  private ajustar() {
    const raiz = this.buscarRaiz();
    if (!raiz) return;
    if (this.raizActual && this.raizActual !== raiz) this.aplicar(this.raizActual, 1);
    this.raizActual = raiz;

    let z = Number(raiz.dataset['ajuste'] ?? 1);
    const { MINIMO, PASO } = AjustePantallaService;

    if (this.desborda(raiz)) {
      // No entra: achicar de a poco hasta que entre
      while (z > MINIMO && this.desborda(raiz)) {
        z = Math.max(MINIMO, +(z - PASO).toFixed(3));
        this.aplicar(raiz, z);
      }
    } else {
      // Entra: ver si se puede volver a agrandar (por ejemplo, si desapareció un mensaje)
      while (z < 1) {
        const prueba = Math.min(1, +(z + PASO).toFixed(3));
        this.aplicar(raiz, prueba);
        if (this.desborda(raiz)) { this.aplicar(raiz, z); break; }
        z = prueba;
      }
    }
  }
}
