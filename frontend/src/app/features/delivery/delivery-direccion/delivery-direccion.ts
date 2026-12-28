import { Component, AfterViewInit, OnDestroy, ElementRef, ViewChild, ChangeDetectorRef, inject, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { getFirestore, collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { SpinnerService } from '../../../core/spinner/spinner.service';
import { vibrarError } from '../../../core/utils/vibracion';
import { esClienteAnonimo } from '../../../core/utils/factura';
import { DatosEntrega, ESTADOS_DELIVERY_ACTIVOS, RESTAURANTE, buscarDireccion, direccionDe, distanciaKm, guardarEntrega } from '../../../core/utils/delivery';
import { ICONO_CLIENTE, ICONO_RESTAURANTE, L, crearMapa } from '../../../core/utils/mapa';

const RADIO_MAXIMO_KM = 15;

// Punto 27: el cliente registrado elige dónde recibir el pedido (escribiendo la dirección o marcándola en el mapa)
@Component({
  selector: 'app-delivery-direccion',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './delivery-direccion.html',
  styleUrls: ['../../../core/estilos/pantalla-base.css', './delivery-direccion.css']
})
export class DeliveryDireccionComponent implements AfterViewInit, OnDestroy {
  @ViewChild('mapa') mapaRef!: ElementRef<HTMLDivElement>;

  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private zone = inject(NgZone);
  private spinner = inject(SpinnerService);
  private db = getFirestore();
  private mapa: L.Map | null = null;
  private marcador: L.Marker | null = null;

  textoBusqueda = '';
  referencia = '';
  elegida: DatosEntrega | null = null;
  errorGeneral: string | null = null;
  esRegistrado = false;
  cargado = false;

  async ngAfterViewInit() {
    const fin = this.spinner.mostrar();
    try {
      const id = localStorage.getItem('usuarioActivoId') || '';
      if (id && localStorage.getItem('rolUsuario') === 'cliente') {
        const snap = await getDoc(doc(this.db, 'clientes', id));
        this.esRegistrado = snap.exists() && !esClienteAnonimo(snap.data());

        // Si ya tiene un pedido a domicilio en curso, va a verlo
        if (this.esRegistrado) {
          const activos = await getDocs(query(collection(this.db, 'pedidos'),
            where('clienteId', '==', id), where('estado', 'in', ESTADOS_DELIVERY_ACTIVOS)));
          if (activos.docs.some(d => d.data()['tipo'] === 'delivery')) {
            fin();
            this.router.navigate(['/mi-delivery']);
            return;
          }
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      fin();
      this.cargado = true;
      this.cdr.detectChanges();
    }

    if (this.esRegistrado) {
      setTimeout(() => this.iniciarMapa());
    }
  }

  private iniciarMapa() {
    if (!this.mapaRef) return;
    this.mapa = crearMapa(this.mapaRef.nativeElement, RESTAURANTE, 13);
    L.marker([RESTAURANTE.lat, RESTAURANTE.lng], { icon: ICONO_RESTAURANTE }).addTo(this.mapa).bindPopup('Bodesur');

    // Tocar el mapa marca la dirección
    this.mapa.on('click', (e: L.LeafletMouseEvent) => {
      this.zone.run(() => this.marcar(e.latlng.lat, e.latlng.lng));
    });
  }

  ngOnDestroy() {
    this.mapa?.remove();
  }

  private error(mensaje: string) {
    this.errorGeneral = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  private ponerMarcador(lat: number, lng: number) {
    if (!this.mapa) return;
    if (this.marcador) {
      this.marcador.setLatLng([lat, lng]);
    } else {
      this.marcador = L.marker([lat, lng], { icon: ICONO_CLIENTE, draggable: true }).addTo(this.mapa);
      this.marcador.on('dragend', () => {
        const p = this.marcador!.getLatLng();
        this.zone.run(() => this.marcar(p.lat, p.lng));
      });
    }
    this.mapa.setView([lat, lng], 16);
  }

  async marcar(lat: number, lng: number) {
    this.errorGeneral = null;
    this.ponerMarcador(lat, lng);
    const fin = this.spinner.mostrar();
    try {
      const direccion = await direccionDe({ lat, lng });
      this.elegida = { lat, lng, direccion, referencia: '' };
      this.textoBusqueda = direccion;
    } finally {
      fin();
      this.cdr.detectChanges();
    }
  }

  async buscar() {
    const texto = this.textoBusqueda.trim();
    if (texto.length < 5) {
      this.error('Escribí la calle y la altura (por ejemplo: Av. Corrientes 1500).');
      return;
    }
    this.errorGeneral = null;
    const fin = this.spinner.mostrar();
    try {
      const encontrada = await buscarDireccion(texto.toLowerCase().includes('buenos aires') ? texto : `${texto}, Buenos Aires`);
      if (!encontrada) {
        this.error('No encontramos esa dirección. Probá escribirla de otra forma o marcala en el mapa.');
        return;
      }
      this.elegida = encontrada;
      this.textoBusqueda = encontrada.direccion;
      this.ponerMarcador(encontrada.lat, encontrada.lng);
    } catch (e) {
      console.error(e);
      this.error('No se pudo buscar la dirección. Revisá tu conexión o marcala en el mapa.');
    } finally {
      fin();
      this.cdr.detectChanges();
    }
  }

  continuar() {
    if (!this.elegida) {
      this.error('Buscá tu dirección o marcala en el mapa.');
      return;
    }
    if (distanciaKm(RESTAURANTE, this.elegida) > RADIO_MAXIMO_KM) {
      this.error(`Solo hacemos envíos hasta ${RADIO_MAXIMO_KM} km del local.`);
      return;
    }
    if (this.referencia.length > 100) {
      this.error('Las indicaciones pueden tener hasta 100 caracteres.');
      return;
    }
    guardarEntrega({ ...this.elegida, referencia: this.referencia.trim() });
    this.router.navigate(['/menu']);
  }

  volver() {
    this.router.navigate(['/ingreso-local']);
  }
}
