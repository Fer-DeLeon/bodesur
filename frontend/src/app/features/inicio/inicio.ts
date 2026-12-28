import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { getAuth, signOut } from 'firebase/auth';
import { limpiarSesionLocal, rutaSegunSesion } from '../../core/utils/sesion';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { cerrarSesionGoogle } from '../../core/utils/google';

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './inicio.html',
  styleUrls: ['./inicio.css']
})
export class InicioComponent implements OnInit {

  constructor(private router: Router, private spinner: SpinnerService) {}

  // Si en este dispositivo ya hay una sesión abierta, se retoma donde quedó.
  // Así el cliente que tiene una mesa no la pierde por volver al inicio.
  async ngOnInit() {
    if (!localStorage.getItem('usuarioActivoId')) return;
    try {
      const destino = await this.spinner.envolver(rutaSegunSesion());
      if (destino) this.router.navigate([destino]);
    } catch (e) {
      console.error('No se pudo retomar la sesión', e);
    }
  }

  // Deja el dispositivo sin rastros del usuario anterior
  private async limpiarUsuarioAnterior() {
    limpiarSesionLocal();
    try {
      await cerrarSesionGoogle();
      await signOut(getAuth());
    } catch (e) {
      console.error('Error al cerrar la sesión anterior', e);
    }
  }

  iniciarSesion() {
    this.router.navigate(['/login']);
  }

  async registrarse() {
    await this.limpiarUsuarioAnterior();
    this.router.navigate(['/alta-cliente']);
  }

  async ingresarSinRegistro() {
    await this.limpiarUsuarioAnterior();
    this.router.navigate(['/cliente-noregistrado']);
  }
}
