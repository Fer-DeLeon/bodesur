import { Component, OnInit, ChangeDetectorRef } from '@angular/core'; // <-- Importado
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';
import { Firestore, collection, query, where, orderBy, limit, getDocs, startAfter, doc, updateDoc } from '@angular/fire/firestore';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { normalizarRuta } from '../../core/utils/push';
import { vibrarError } from '../../core/utils/vibracion';
import { EstadoVacioComponent } from '../../core/estado-vacio/estado-vacio';

@Component({
  selector: 'app-historial-notificaciones',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule],
  templateUrl: './historial-notificaciones.html',
  styleUrls: ['./historial-notificaciones.css']
})
export class HistorialNotificacionesComponent implements OnInit {
  notificaciones: any[] = [];
  ultimoDocumento: any = null;
  cargando = false;
  hayMas = true;
  paginaActual: number = 1;
  notificacionesPorPagina: number = 3;
  errorGeneral: string | null = null;
  soloPagos = localStorage.getItem('filtroNotificaciones') === 'pagos';

  // <-- Inyectado en el constructor
  constructor(
    private firestore: Firestore, 
    private router: Router,
    private cdr: ChangeDetectorRef,
    private location: Location,
    private spinner: SpinnerService
  ) {}

  ngOnInit() {
    this.cargarNotificaciones();
  }

  async cargarNotificaciones() {
    if (this.cargando || !this.hayMas) return;
    this.cargando = true;
    this.errorGeneral = null;
    this.cdr.detectChanges();
    const fin = this.spinner.mostrar();

    try {
      const ref = collection(this.firestore, 'notificaciones');
      const rol = localStorage.getItem('rolUsuario');
      let q;

      if (this.soloPagos) {
        // Pantalla "Notificaciones de pago" del dueño y del supervisor
        const snap = await getDocs(query(ref, orderBy('fecha', 'desc'), limit(60)));
        this.notificaciones = snap.docs
          .map(d => ({ id: d.id, ...d.data() } as any))
          .filter(n => n.destino === 'administracion_mozo' || /pago|cobrada/i.test(String(n.titulo ?? '')));
        this.hayMas = false;
        fin();
        this.cargando = false;
        this.cdr.detectChanges();
        return;
      }

      if (rol === 'dueno' || rol === 'dueño' || rol === 'supervisor') {
        // El dueño/supervisor ve TODAS las notificaciones
        if (this.ultimoDocumento) {
          q = query(ref, orderBy('fecha', 'desc'), startAfter(this.ultimoDocumento), limit(4));
        } else {
          q = query(ref, orderBy('fecha', 'desc'), limit(4));
        }
      } else {
        // El metre solo ve las suyas
        if (this.ultimoDocumento) {
          q = query(ref, where('destino', '==', 'metre'), orderBy('fecha', 'desc'), startAfter(this.ultimoDocumento), limit(4));
        } else {
          q = query(ref, where('destino', '==', 'metre'), orderBy('fecha', 'desc'), limit(4));
        }
      }

      const snapshot = await getDocs(q);
      
      if (snapshot.empty) {
        this.hayMas = false;
      } else {
        this.ultimoDocumento = snapshot.docs[snapshot.docs.length - 1];
        const nuevas = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        
        this.notificaciones = [...this.notificaciones, ...nuevas];
        
        if (snapshot.docs.length < 4) {
          this.hayMas = false;
        }
      }
    } catch (error) {
      console.error('Error cargando notificaciones', error);
      this.errorGeneral = 'No se pudieron cargar las notificaciones. Revisá tu conexión.';
      vibrarError();
    }

    fin();
    this.cargando = false;
    this.cdr.detectChanges();
  }

  volver() {
    this.location.back();
  }

  async tocarNotificacion(notif: any) {
    if (!notif.leido) {
      try {
        const docRef = doc(this.firestore, 'notificaciones', notif.id);
        await updateDoc(docRef, { leido: true });
        notif.leido = true;
        this.cdr.detectChanges(); // <-- Agregado por seguridad al tocar
      } catch (e) {
        console.error('Error actualizando estado', e);
      }
    }
    
    if (notif.ruta && normalizarRuta(notif.ruta) !== '/historial-notificaciones') {
      this.router.navigateByUrl(normalizarRuta(notif.ruta)).catch(e => console.error('Ruta inválida', e));
    }
  }

  get notificacionesPaginadas() {
    const inicio = (this.paginaActual - 1) * this.notificacionesPorPagina;
    const fin = inicio + this.notificacionesPorPagina;
    return this.notificaciones.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.notificaciones.length / this.notificacionesPorPagina);
  }

  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
    }
  }

}