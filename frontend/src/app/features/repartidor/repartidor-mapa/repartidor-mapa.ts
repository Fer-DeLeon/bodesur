import { Component, AfterViewInit, OnDestroy, ElementRef, ViewChild, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { SpinnerService } from '../../../core/spinner/spinner.service';
import { vibrarError } from '../../../core/utils/vibracion';
import { RESTAURANTE, Ruta, calcularRuta, enlaceGoogleMaps } from '../../../core/utils/delivery';
import { ICONO_CLIENTE, ICONO_RESTAURANTE, L, crearMapa } from '../../../core/utils/mapa';

// Punto 29: mapa con la ruta desde el restaurante hasta el domicilio del cliente
@Component({
  selector: 'app-repartidor-mapa',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './repartidor-mapa.html',
  styleUrls: ['../../../core/estilos/pantalla-base.css']
})
export class RepartidorMapaComponent implements AfterViewInit, OnDestroy {
  @ViewChild('mapa') mapaRef!: ElementRef<HTMLDivElement>;

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private spinner = inject(SpinnerService);
  private mapa: L.Map | null = null;

  pedido: any = null;
  ruta: Ruta | null = null;
  errorGeneral: string | null = null;

  async ngAfterViewInit() {
    const id = this.route.snapshot.queryParamMap.get('id');
    const fin = this.spinner.mostrar();
    try {
      const snap = id ? await getDoc(doc(getFirestore(), 'pedidos', id)) : null;
      if (!snap?.exists()) {
        this.error('No se encontró el pedido.');
        return;
      }
      this.pedido = { id: snap.id, ...(snap.data() as any) };
      this.cdr.detectChanges();

      const destino = { lat: this.pedido.lat, lng: this.pedido.lng };
      this.mapa = crearMapa(this.mapaRef.nativeElement, RESTAURANTE, 14);
      L.marker([RESTAURANTE.lat, RESTAURANTE.lng], { icon: ICONO_RESTAURANTE }).addTo(this.mapa).bindPopup('Bodesur');
      L.marker([destino.lat, destino.lng], { icon: ICONO_CLIENTE }).addTo(this.mapa).bindPopup(this.pedido.direccion);

      this.ruta = await calcularRuta(RESTAURANTE, destino);
      const linea = L.polyline(this.ruta.puntos, { color: '#c78b4f', weight: 6, opacity: 0.9 }).addTo(this.mapa);
      this.mapa.fitBounds(linea.getBounds(), { padding: [40, 40] });
    } catch (e) {
      console.error(e);
      this.error('No se pudo cargar el mapa. Revisá tu conexión.');
    } finally {
      fin();
      this.cdr.detectChanges();
    }
  }

  ngOnDestroy() {
    this.mapa?.remove();
  }

  private error(mensaje: string) {
    this.errorGeneral = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  abrirNavegacion() {
    if (!this.pedido) return;
    window.open(enlaceGoogleMaps({ lat: this.pedido.lat, lng: this.pedido.lng }), '_system');
  }

  volver() {
    this.router.navigate(['/repartidor-pedidos']);
  }
}
