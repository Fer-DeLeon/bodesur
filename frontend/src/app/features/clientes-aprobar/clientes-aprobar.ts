import { Component, OnInit, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Firestore, collection, query, where, onSnapshot, doc, updateDoc } from '@angular/fire/firestore';
import { Router } from '@angular/router';
import { CorreoService } from '../../core/services/correo.service';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { vibrarError } from '../../core/utils/vibracion';
import { EstadoVacioComponent } from '../../core/estado-vacio/estado-vacio';

@Component({
  selector: 'app-clientes-aprobar',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule],
  templateUrl: './clientes-aprobar.html',
  styleUrls: ['./clientes-aprobar.css']
})
export class ClientesAprobarComponent implements OnInit, OnDestroy {
  clientesPendientes: any[] = [];
  
  // Variables del modal de confirmación
  clienteSeleccionado: any = null;
  accionSeleccionada: 'aprobado' | 'rechazado' | null = null;
  mostrarModalConfirmacion = false;
  errorGeneral: string | null = null;
  mensajeExito: string | null = null;
  
  // Configuración de Paginación
  paginaActual: number = 1;
  itemsPorPagina: number = 2; 

  private unsuscribe: any; 

  constructor(
    private firestore: Firestore,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private spinner: SpinnerService,
    private correo: CorreoService
  ) {}

  ngOnInit(): void {
    this.escucharClientes();
  }

  ngOnDestroy(): void {
    if (this.unsuscribe) {
      this.unsuscribe(); 
    }
  }

  escucharClientes() {
    const q = query(collection(this.firestore, 'clientes'), where('estadoAprobacion', '==', 'pendiente'));
    
    const finCarga = this.spinner.mostrar();
    this.unsuscribe = onSnapshot(q, (snapshot) => {
      finCarga();
      this.clientesPendientes = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      if (this.paginaActual > this.totalPaginas && this.totalPaginas > 0) {
        this.paginaActual = this.totalPaginas;
      }
      
      this.cdr.detectChanges();
    });
  }

  // --- LÓGICA DEL MODAL ---
  abrirModalConfirmacion(cliente: any, accion: 'aprobado' | 'rechazado') {
    this.clienteSeleccionado = cliente;
    this.accionSeleccionada = accion;
    this.mostrarModalConfirmacion = true;
  }

  cerrarModalConfirmacion() {
    this.mostrarModalConfirmacion = false;
    this.clienteSeleccionado = null;
    this.accionSeleccionada = null;
  }

  async ejecutarAccionConfirmada() {
    if (!this.clienteSeleccionado || !this.accionSeleccionada) return;

    const clienteTemporal = this.clienteSeleccionado;
    const accionTemporal = this.accionSeleccionada;
    
    this.cerrarModalConfirmacion();
    this.errorGeneral = null;
    this.mensajeExito = null;
    const fin = this.spinner.mostrar();

    try {
      const clienteRef = doc(this.firestore, 'clientes', clienteTemporal.id);
      // Aprobar NO lo pone en la lista de espera: para eso el cliente
      // tiene que escanear el QR de ingreso al local.
      const datosAActualizar: any = { estadoAprobacion: accionTemporal };

      await updateDoc(clienteRef, datosAActualizar);

      if (clienteTemporal.email || clienteTemporal.correo) {
        const emailDestino = clienteTemporal.email || clienteTemporal.correo;
        const nombreDestino = clienteTemporal.nombres || clienteTemporal.nombre || 'Cliente';

        if (accionTemporal === 'aprobado') {
          await this.correo.enviar(emailDestino, nombreDestino, '¡Bienvenido a Bodesur!',
            `<p>Bienvenido a <strong>BODESUR</strong>. Se ha <strong style="color:#2E7D32">confirmado</strong> tu solicitud para registrarte.</p>
             <p>Esperamos que puedas disfrutar de nuestras instalaciones, servicios y comidas para tener una velada increíble.</p>`,
            'exito', undefined, 'bienvenida');
        } else {
          await this.correo.enviar(emailDestino, nombreDestino, 'Solicitud rechazada',
            `<p>Lamentamos comunicarte que tu solicitud para unirte a nuestra comunidad fue <strong style="color:#B23A3A">rechazada</strong>.</p>
             <p>Agradecemos tu interés por ser parte de nosotros.</p>`,
            'rechazo', 'Saludos cordiales.', 'formal');
        }
      }

      const nombre = clienteTemporal.nombres || clienteTemporal.nombre || 'El cliente';
      this.mensajeExito = accionTemporal === 'aprobado'
        ? `${nombre} fue aprobado. Se le envió un correo electrónico.`
        : `${nombre} fue rechazado. Se le envió un correo electrónico.`;

    } catch (error) {
      console.error('Error al actualizar o enviar correo:', error);
      this.errorGeneral = 'No se pudo completar la operación o enviar el correo. Intentá de nuevo.';
      vibrarError();
    } finally {
      fin();
      this.cdr.detectChanges();
    }
  }

  get clientesPaginados() {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    return this.clientesPendientes.slice(inicio, fin);
  }

  get totalPaginas() {
    return Math.ceil(this.clientesPendientes.length / this.itemsPorPagina);
  }

  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
    }
  }

  volverAlMenu() {
    this.router.navigate(['/menu-dueno']);
  }
}