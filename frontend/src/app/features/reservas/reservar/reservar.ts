import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { getFirestore, collection, query, where, addDoc, doc, getDoc, onSnapshot, updateDoc, Unsubscribe } from 'firebase/firestore';
import { SpinnerService } from '../../../core/spinner/spinner.service';
import { ConfirmacionService } from '../../../core/confirmacion/confirmacion.service';
import { vibrarError } from '../../../core/utils/vibracion';
import { esClienteAnonimo } from '../../../core/utils/factura';
import { enviarPush, registrarNotificacion, tokensDeEmpleados } from '../../../core/utils/push';
import { Reserva, textoEstadoReserva, textoFechaHora } from '../../../core/utils/reservas';

const MIN = 60000;

// Validación de la cantidad de personas: número entero de 1 a 12
function personasValidas(c: AbstractControl): ValidationErrors | null {
  const n = Number(c.value);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? null : { personas: true };
}

// Punto 24: reserva agendada (solo clientes registrados, siempre a futuro)
import { PaginadorComponent, paginar, totalPaginas } from '../../../core/paginador/paginador';
import { EstadoVacioComponent } from '../../../core/estado-vacio/estado-vacio';
@Component({
  selector: 'app-reservar',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, ReactiveFormsModule, PaginadorComponent],
  templateUrl: './reservar.html',
  styleUrls: ['../../../core/estilos/pantalla-base.css', './reservar.css']
})
export class ReservarComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private spinner = inject(SpinnerService);
  private confirmacion = inject(ConfirmacionService);
  private db = getFirestore();
  private unsub: Unsubscribe | null = null;

  clienteId = '';
  cliente: any = null;
  esRegistrado = false;
  cargado = false;
  guardando = false;
  errorGeneral: string | null = null;
  mensajeExito: string | null = null;
  misReservas: Reserva[] = [];
  pestania: 'nueva' | 'mis' = 'nueva';
  paginaReservas = 1;
  readonly RESERVAS_POR_PAGINA = 2;
  paginar = paginar;
  totalPaginas = totalPaginas;

  textoEstado = textoEstadoReserva;
  textoFecha = textoFechaHora;

  // Horarios: de 12:00 a 23:30, cada media hora
  horarios = Array.from({ length: 24 }, (_, i) => {
    const h = 12 + Math.floor(i / 2);
    return `${String(h).padStart(2, '0')}:${i % 2 ? '30' : '00'}`;
  });

  fechaMinima = this.aTextoFecha(new Date());
  fechaMaxima = this.aTextoFecha(new Date(Date.now() + 60 * 24 * 60 * MIN));

  form = this.fb.group({
    fecha: ['', Validators.required],
    hora: ['', Validators.required],
    personas: ['2', [Validators.required, personasValidas]],
    tipoMesa: ['estandar', Validators.required],
    comentario: ['', Validators.maxLength(150)]
  });

  private aTextoFecha(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async ngOnInit() {
    this.clienteId = localStorage.getItem('usuarioActivoId') || '';
    const fin = this.spinner.mostrar();
    try {
      if (this.clienteId && localStorage.getItem('rolUsuario') === 'cliente') {
        const snap = await getDoc(doc(this.db, 'clientes', this.clienteId));
        this.cliente = snap.exists() ? snap.data() : null;
        this.esRegistrado = !!this.cliente && !esClienteAnonimo(this.cliente);
      }
      if (this.esRegistrado) {
        this.unsub = onSnapshot(
          query(collection(this.db, 'reservas'), where('clienteId', '==', this.clienteId)),
          snap => {
            this.misReservas = snap.docs
              .map(d => ({ id: d.id, ...(d.data() as any) } as Reserva))
              .filter(r => r.fechaHora > Date.now() - 24 * 60 * MIN)
              .sort((a, b) => a.fechaHora - b.fechaHora);
            this.cdr.detectChanges();
          },
          err => console.error('Error leyendo reservas', err)
        );
      }
    } catch (e) {
      console.error(e);
      this.errorGeneral = 'No se pudieron cargar tus datos. Revisá tu conexión.';
      vibrarError();
    } finally {
      fin();
      this.cargado = true;
      this.cdr.detectChanges();
    }
  }

  ngOnDestroy() {
    this.unsub?.();
  }

  invalido(campo: string): boolean {
    const c = this.form.get(campo);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  private fechaHoraElegida(): number {
    const { fecha, hora } = this.form.value;
    const [a, m, d] = String(fecha).split('-').map(Number);
    const [hh, mm] = String(hora).split(':').map(Number);
    return new Date(a, m - 1, d, hh, mm).getTime();
  }

  private error(mensaje: string) {
    this.mensajeExito = null;
    this.errorGeneral = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  async reservar() {
    this.errorGeneral = null;
    this.mensajeExito = null;
    if (this.guardando) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error('Revisá los datos de la reserva.');
      return;
    }

    const fechaHora = this.fechaHoraElegida();
    if (fechaHora < Date.now() + 60 * MIN) {
      this.error('La reserva tiene que ser a futuro, con al menos una hora de anticipación.');
      return;
    }
    if (fechaHora > Date.now() + 60 * 24 * 60 * MIN) {
      this.error('Solo se puede reservar con hasta 60 días de anticipación.');
      return;
    }

    const mismoDia = new Date(fechaHora).toDateString();
    if (this.misReservas.some(r => (r.estado === 'pendiente' || r.estado === 'confirmada') && new Date(r.fechaHora).toDateString() === mismoDia)) {
      this.error('Ya tenés una reserva para ese día. Elegí otro día.');
      return;
    }

    if (!(await this.confirmacion.preguntar(`¿Confirmás la reserva para ${this.form.value.personas} personas el ${textoFechaHora(fechaHora)}?`, 'Confirmar reserva'))) return;

    this.guardando = true;
    const fin = this.spinner.mostrar();
    try {
      const nombre = `${this.cliente?.nombres ?? this.cliente?.nombre ?? ''} ${this.cliente?.apellidos ?? ''}`.trim() || 'Cliente';
      await addDoc(collection(this.db, 'reservas'), {
        clienteId: this.clienteId,
        clienteNombre: nombre,
        clienteEmail: this.cliente?.email ?? this.cliente?.correo ?? '',
        fechaHora,
        personas: Number(this.form.value.personas),
        tipoMesa: this.form.value.tipoMesa,
        comentario: String(this.form.value.comentario ?? '').trim(),
        estado: 'pendiente',
        mesaId: null,
        mesaNumero: null,
        motivoRechazo: null,
        creada: Date.now()
      });

      // Aviso al dueño y al supervisor
      try {
        const mensaje = `${nombre} pidió una reserva para ${this.form.value.personas} personas el ${textoFechaHora(fechaHora)}.`;
        await registrarNotificacion({ titulo: 'Nueva reserva', mensaje, ruta: '/gestion-reservas', destino: 'administracion' });
        await enviarPush(await tokensDeEmpleados(['dueno', 'supervisor']), 'Nueva reserva', mensaje, '/gestion-reservas');
      } catch (e) {
        console.error('No se pudo avisar la reserva', e);
      }

      this.form.reset({ fecha: '', hora: '', personas: '2', tipoMesa: 'estandar', comentario: '' });
      this.mensajeExito = 'Reserva enviada. Te avisaremos por correo cuando sea confirmada.';
      this.pestania = 'mis';
      this.paginaReservas = 1;
    } catch (e) {
      console.error(e);
      this.error('No se pudo enviar la reserva. Revisá tu conexión.');
    } finally {
      fin();
      this.guardando = false;
      this.cdr.detectChanges();
    }
  }

  async cancelar(r: Reserva) {
    if (!(await this.confirmacion.preguntar(`¿Querés cancelar la reserva del ${textoFechaHora(r.fechaHora)}?`))) return;
    try {
      await this.spinner.envolver(updateDoc(doc(this.db, 'reservas', r.id), { estado: 'cancelada' }));
    } catch (e) {
      console.error(e);
      this.error('No se pudo cancelar la reserva.');
    }
  }

  volver() {
    this.router.navigate(['/ingreso-local']);
  }
}
