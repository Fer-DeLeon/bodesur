import { Component, inject, signal } from '@angular/core';
import { RouterOutlet, Router } from '@angular/router';
import { initializeApp } from 'firebase/app';
import { environment } from '../environments/environment';
import { Capacitor } from '@capacitor/core';
import OneSignal from 'onesignal-cordova-plugin';
import { SpinnerComponent } from './core/spinner/spinner';
import { ConfirmacionComponent } from './core/confirmacion/confirmacion';
import { SpinnerService } from './core/spinner/spinner.service';
import { normalizarRuta } from './core/utils/push';
import { AjustePantallaService } from './core/ajuste-pantalla/ajuste-pantalla';
import { revincularSesionGuardada } from './core/utils/onesignal';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SpinnerComponent, ConfirmacionComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('frontend');
  protected readonly spinner = inject(SpinnerService);
  private readonly ajustePantalla = inject(AjustePantallaService);

  constructor(private router: Router) {
    initializeApp(environment.firebase);
    this.configurarOneSignal();
    // Si una pantalla no entra en el alto del celular, se achica en vez de cortarse
    this.ajustePantalla.iniciar();
  }

  configurarOneSignal() {
    if (Capacitor.isNativePlatform()) {
      // @ts-ignore
      OneSignal.initialize('a1a5b650-7f78-4808-b0d6-bab32d5de185');
      // Si ya había una sesión abierta, se vuelve a guardar el token de este celular
      setTimeout(() => revincularSesionGuardada(), 3000);
      
      // @ts-ignore
      OneSignal.Notifications.requestPermission(true).then((concedido) => {
        console.log('Permiso OneSignal:', concedido);
      });

      // @ts-ignore
      OneSignal.Notifications.addEventListener('click', (event) => {
        const datos: any = event.notification.additionalData;
        if (datos && datos.ruta) {
          const ruta = normalizarRuta(datos.ruta);
          // Si la app recién se abre (está en el splash), el splash la lleva ahí al terminar
          const url = this.router.url;
          if (url === '/' || url === '' || url.startsWith('/splash')) {
            localStorage.setItem('rutaNotificacion', ruta);
          }
          this.router.navigateByUrl(ruta).catch(e => console.error('Ruta de notificación inválida', e));
        }
      });
    } else {
      console.log('💻 Entorno web detectado: OneSignal no inicializado.');
    }
  }
}