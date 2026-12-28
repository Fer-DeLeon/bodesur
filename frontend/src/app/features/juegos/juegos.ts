import { vibrarError } from '../../core/utils/vibracion';
import { Component, OnInit, inject, ChangeDetectorRef, isDevMode } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Cliente } from '../../core/models/estadia';
import { ClienteService } from '../../core/services/cliente.service';
import { getAuth } from 'firebase/auth';
import { RuletaComponent } from './ruleta/ruleta';
import { DadoComponent } from './dado/dado';
import { MonedaComponent } from './moneda/moneda';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { jugoAlguna } from './reglas';

@Component({
  selector: 'app-juegos-pantalla',
  standalone: true,
  imports: [CommonModule, RuletaComponent, DadoComponent, MonedaComponent],
  templateUrl: './juegos.html',
  styleUrl: './juegos.css'
})
export class JuegosComponent implements OnInit {
  cliente: Cliente | null = null;
  cargando = true;
  errorGeneral: string | null = null;

  // Modal informativo (reemplaza al alert)
  modalTitulo: string | null = null;
  modalMensaje: string | null = null;

  // Paginación de juegos: 0 = Moneda, 1 = Dado, 2 = Ruleta
  juegoActual = 0; 
  totalJuegos = 3;

  private clienteService = inject(ClienteService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private spinner = inject(SpinnerService);

  async ngOnInit() {
    this.cargando = true;
    const fin = this.spinner.mostrar();

    const auth = getAuth();
    await auth.authStateReady();
    const usuarioLogueado = auth.currentUser;
    const anonimoId = localStorage.getItem('usuarioActivoId');

    try {
      // Primero el ID guardado en el dispositivo (sirve para registrados y anónimos)
      if (anonimoId) {
        this.cliente = await this.clienteService.obtenerClientePorId(anonimoId) as Cliente;
      }
      if (!this.cliente && usuarioLogueado) {
        this.cliente = await this.clienteService.obtenerClientePorUid(usuarioLogueado.uid) as Cliente;
      }

      // El anónimo juega pero no gana descuentos
      const datos: any = this.cliente;
      if (datos && (localStorage.getItem('rolUsuario') === 'anonimo' || datos.tipo === 'anonimo' || datos.tipoCliente === 'anonimo')) {
        this.cliente!.tipoCliente = 'anonimo';
      }

      if (!this.cliente) {
        if (isDevMode()) {
          console.warn('⚠️ MODO DEV: Cargando pantalla sin login...');
          this.cliente = {
            id: 'mock-dev-id',
            nombres: 'Fabián',
            apellidos: 'Dev',
            estadoAprobacion: 'aprobado',
            estadoMesa: 'en_espera',
            fotoUrl: '',
            tipoCliente: 'registrado',
            intentosJugados: { ruleta: false, dado: false, moneda: false },
            descuentoAplicado: null
          };
        } else {
          this.errorGeneral = 'No se encontró tu perfil en la base de datos.';
          vibrarError();
        }
      }
    } catch (error) {
      this.errorGeneral = 'Error al conectar con la base de datos.';
      vibrarError();
    }

    fin();
    this.cargando = false;
    this.cdr.detectChanges();
  }

  get yaJugo(): boolean {
    return jugoAlguna(this.cliente);
  }

  cambiarJuego(direccion: number) {
    const nuevo = this.juegoActual + direccion;
    if (nuevo >= 0 && nuevo < this.totalJuegos) {
      this.juegoActual = nuevo;
    }
  }

  async procesarVictoria(nombreJuego: 'ruleta' | 'dado' | 'moneda', gano: boolean) {
    if (!this.cliente || !this.cliente.id) return;

    if (!this.cliente.intentosJugados) {
      this.cliente.intentosJugados = { ruleta: false, dado: false, moneda: false };
    }

    // Punto 15: el descuento sale solo de la PRIMERA partida, sea del juego que sea.
    // Después puede seguir jugando a todo lo que quiera, pero sin descuento.
    const esPrimerIntento = !jugoAlguna(this.cliente);
    const yaJugabaEste = !!this.cliente.intentosJugados[nombreJuego];

    if (esPrimerIntento || !yaJugabaEste) {
      this.cliente.intentosJugados[nombreJuego] = true;

      if (esPrimerIntento && gano && !this.cliente.descuentoAplicado) {
        if (this.cliente.tipoCliente === 'anonimo') {
          this.modalTitulo = '¡Ganaste!';
          this.modalMensaje = 'Los descuentos son solo para clientes registrados. Registrate la próxima vez y jugá por hasta un 20% de descuento.';
          this.cdr.detectChanges();
        } else {
          if (nombreJuego === 'ruleta') this.cliente.descuentoAplicado = 20;
          if (nombreJuego === 'dado') this.cliente.descuentoAplicado = 15;
          if (nombreJuego === 'moneda') this.cliente.descuentoAplicado = 10;
        }
      }

      if (this.cliente.id === 'mock-dev-id') return;

      try {
        await this.clienteService.actualizarCliente(this.cliente.id, {
          intentosJugados: this.cliente.intentosJugados,
          descuentoAplicado: this.cliente.descuentoAplicado || null
        });
      } catch (error) {
        console.error('Error al guardar el descuento:', error);
        this.modalTitulo = 'No se pudo guardar';
        this.modalMensaje = 'Hubo un problema al registrar tu jugada. Revisá tu conexión.';
        vibrarError();
        this.cdr.detectChanges();
      }
    }
  }

  cerrarModal() {
    this.modalTitulo = null;
    this.modalMensaje = null;
  }

  volver() {
    this.router.navigate(['/estado-pedido']);
  }
}
