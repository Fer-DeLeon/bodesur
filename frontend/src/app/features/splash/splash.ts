import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { rutaSegunSesion } from '../../core/utils/sesion';

@Component({
  selector: 'app-splash',
  standalone: true,
  imports: [],
  styleUrl: './splash.css',
  templateUrl: './splash.html',
})
export class Splash implements OnInit {

  constructor(private router: Router) {}

  ngOnInit() {
    // Pequeña demora para asegurar que el componente ya se ve
    setTimeout(() => {
      try {
        const audio = new Audio('assets/inicio.mp3');
        audio.load();
        audio.play().catch(err => {
          console.log('El navegador bloqueó el audio automático de inicio:', err);
        });
      } catch (e) {
        console.error('Error al reproducir audio de inicio', e);
      }
    }, 200);

    // A los 4 segundos: si ya había una sesión en el dispositivo se retoma donde quedó
    setTimeout(async () => {
      // Se abrió la app tocando una notificación (por ejemplo, "Tu factura está lista")
      const deNotificacion = localStorage.getItem('rutaNotificacion');
      localStorage.removeItem('rutaNotificacion');
      // Si la notificación ya llevó a otra pantalla, el splash no la pisa
      if (this.router.url !== '/' && this.router.url !== '') return;
      if (deNotificacion && localStorage.getItem('usuarioActivoId')) {
        this.router.navigateByUrl(deNotificacion);
        return;
      }

      let destino = '/inicio';
      try {
        destino = (await rutaSegunSesion()) ?? '/inicio';
      } catch (e) {
        console.error('No se pudo retomar la sesión', e);
      }
      this.router.navigate([destino]);
    }, 4000);
  }
}
