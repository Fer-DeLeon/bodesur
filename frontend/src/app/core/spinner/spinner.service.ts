import { Injectable, computed, signal } from '@angular/core';

// Spinner único para toda la aplicación. Se muestra desde app.html.
// Uso:  const fin = this.spinner.mostrar();  ...  fin();
//  o:   await this.spinner.envolver(promesa);
@Injectable({ providedIn: 'root' })
export class SpinnerService {
  private pendientes = signal(0);
  readonly activo = computed(() => this.pendientes() > 0);

  // Devuelve la función que lo oculta (se puede llamar más de una vez sin problema)
  mostrar(): () => void {
    this.pendientes.update(n => n + 1);
    let cerrado = false;
    return () => {
      if (cerrado) return;
      cerrado = true;
      this.pendientes.update(n => Math.max(0, n - 1));
    };
  }

  async envolver<T>(tarea: Promise<T>): Promise<T> {
    const fin = this.mostrar();
    try {
      return await tarea;
    } finally {
      fin();
    }
  }
}
