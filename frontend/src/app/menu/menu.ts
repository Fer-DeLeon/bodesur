import { Component, OnInit, OnDestroy, signal, computed, inject, output, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Firestore } from '@angular/fire/firestore';
import { collection, getDocs, query, where } from '@angular/fire/firestore';
import { Router } from '@angular/router';
import { CarritoService } from '../carrito-service/carrito-service';
import { SpinnerService } from '../core/spinner/spinner.service';
import { vibrarError } from '../core/utils/vibracion';

export interface Producto {
  id?: string;
  nombre: string;
  descripcion: string;
  precio: number;
  tiempoElaboracion: number;
  fotosBase64?: string[];
  disponible?: boolean;
  sector?: string;
  // Agregamos cantidad opcional por si el carrito la devuelve
  cantidad?: number; 
}

import { leerEntrega } from '../core/utils/delivery';
import { DetectorMovimiento } from '../core/utils/movimiento';
import { DeslizarDirective } from '../core/deslizar/deslizar';
import { EstadoVacioComponent } from '../core/estado-vacio/estado-vacio';
@Component({
  imports: [EstadoVacioComponent, CommonModule, DeslizarDirective],
  selector: 'app-menu',
  styleUrl: './menu.css',
  templateUrl: './menu.html',
})
export class MenuComponent implements OnInit, OnDestroy {
  private firestore: Firestore = inject(Firestore);
  private router = inject(Router);
  private carritoService = inject(CarritoService);
  private spinner = inject(SpinnerService);
  private zone = inject(NgZone);
  private cdr = inject(ChangeDetectorRef);

  // --- PUNTO 31: MOVIMIENTOS DEL CELULAR ---
  private detector: DetectorMovimiento | null = null;
  movimientoActivo = signal(false);
  avisoMovimiento = signal<string | null>(null);
  private temporizadorAviso: any;

  platos = signal<Producto[]>([]);
  bebidas = signal<Producto[]>([]);
  postres = signal<Producto[]>([]);

  indiceFoto = signal<Record<string, number>>({});
  
  // Memoria local de los ítems agregados (key = producto.id, value = cantidad)
  cantidadesLocal = signal<Record<string, number>>({});
  
  cargando = signal<boolean>(true);
  categoriaActiva = signal<'platos' | 'bebidas' | 'postres'>('platos');
  alAgregarAlCarrito = output<Producto>();

  paginaActualPlatos = 0;
  paginaActualBebidas = 0;
  paginaActualPostres = 0;

  // --- SEÑALES COMPUTADAS PARA TOTALES EN TIEMPO REAL ---
  
  // 1. Calcula la cantidad total de artículos en el carrito para la burbuja
  cantidadTotalCarrito = computed(() => {
    return Object.values(this.cantidadesLocal()).reduce((acc, curr) => acc + curr, 0);
  });

  // 2. Importe acumulado y tiempo estimado: salen directamente del carrito
  importeTotal = computed(() => this.carritoService.precioTotal());
  tiempoEstimado = computed(() => {
    const items = this.carritoService.items();
    return items.length ? Math.max(...items.map(i => i.producto.tiempoElaboracion || 0)) : 0;
  });
  errorGeneral = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    const fin = this.spinner.mostrar();
    try {
      // 1. Recuperar el estado actual del carrito central para sincronizar la memoria local
      this.sincronizarCarritoLocal();

      // 2. Descargar los productos de Firestore
      const colPlatos = collection(this.firestore, 'productos');
      const snapPlatos = await getDocs(colPlatos);
      const platosData = snapPlatos.docs.map(doc => ({
        id: doc.id,
        sector: 'cocina',
        ...doc.data()
      })) as Producto[];
      this.platos.set(platosData);

      const colBebidas = collection(this.firestore, 'bebidas');
      const snapBebidas = await getDocs(colBebidas);
      const bebidasData = snapBebidas.docs.map(doc => ({
        id: doc.id,
        sector: 'bar',
        ...doc.data()
      })) as Producto[];
      this.bebidas.set(bebidasData);

      const colPostres = collection(this.firestore, 'postres');
      const snapPostres = await getDocs(colPostres);
      const postresData = snapPostres.docs.map(doc => ({
        id: doc.id,
        sector: 'cocina',
        ...doc.data()
      })) as Producto[];
      this.postres.set(postresData);

      // Punto 13: si el mozo rechazó el pedido, se parte de lo que había pedido
      await this.cargarPedidoRechazado();

    } catch (err) {
      console.error('Error al obtener el menú de Bodesur:', err);
      this.errorGeneral.set('No se pudo cargar el menú. Revisá tu conexión.');
      vibrarError();
    } finally {
      fin();
      this.cargando.set(false);
    }
  }

  private async cargarPedidoRechazado() {
    if (this.carritoService.items().length > 0 || leerEntrega()) return;
    const clienteId = localStorage.getItem('usuarioActivoId');
    if (!clienteId) return;
    const snap = await getDocs(query(
      collection(this.firestore, 'pedidos'),
      where('clienteId', '==', clienteId),
      where('estado', '==', 'rechazado')
    ));
    if (snap.empty) return;

    // Se usan los productos recién cargados (con sus fotos) y no la copia guardada en el pedido
    const todos = [...this.platos(), ...this.bebidas(), ...this.postres()];
    const items = (snap.docs[0].data()['items'] || [])
      .filter((it: any) => it?.producto)
      .map((it: any) => ({
        producto: todos.find(p => p.id === it.producto.id) ?? it.producto,
        cantidad: it.cantidad || 1
      }));
    if (items.length === 0) return;

    this.carritoService.cargarPedidoRechazado(items);
    this.sincronizarCarritoLocal();
    this.mostrarAviso('Cargamos tu pedido anterior: modificalo y volvé a enviarlo');
    clearTimeout(this.temporizadorAviso);
    this.temporizadorAviso = setTimeout(() => this.avisoMovimiento.set(null), 4000);
  }

  // Copia las cantidades del carrito a los contadores del menú.
  // Así el importe acumulado no se pierde al ir al carrito y volver.
  private sincronizarCarritoLocal() {
    const nuevoEstado: Record<string, number> = {};
    for (const item of this.carritoService.items()) {
      if (item.producto.id) nuevoEstado[item.producto.id] = item.cantidad;
    }
    this.cantidadesLocal.set(nuevoEstado);
  }

  ngOnDestroy(): void {
    this.detector?.detener();
    clearTimeout(this.temporizadorAviso);
  }

  async alternarMovimiento(): Promise<void> {
    if (this.movimientoActivo()) {
      await this.detector?.detener();
      this.detector = null;
      this.movimientoActivo.set(false);
      return;
    }
    const enZona = (accion: () => void, aviso: string) => () => this.zone.run(() => {
      accion();
      this.mostrarAviso(aviso);
      this.cdr.detectChanges();
    });
    this.detector = new DetectorMovimiento({
      izquierda: enZona(() => this.moverFoto(1), 'Foto siguiente'),
      derecha: enZona(() => this.moverFoto(-1), 'Foto anterior'),
      adelante: enZona(() => this.moverProducto(1), 'Producto siguiente'),
      atras: enZona(() => this.moverProducto(-1), 'Producto anterior'),
      sacudir: enZona(() => this.irAlPrimero(), 'Primer producto del menú')
    });
    try {
      await this.detector.iniciar();
      this.movimientoActivo.set(true);
      this.mostrarAviso('Movimiento activado');
    } catch (e) {
      console.error('No se pudieron leer los sensores', e);
      this.detector = null;
      this.errorGeneral.set('Este dispositivo no permite usar los sensores de movimiento.');
      vibrarError();
    }
  }

  private mostrarAviso(texto: string) {
    this.avisoMovimiento.set(texto);
    clearTimeout(this.temporizadorAviso);
    this.temporizadorAviso = setTimeout(() => this.avisoMovimiento.set(null), 1200);
  }

  // Fotos del producto que se está viendo
  moverFoto(direccion: number) {
    const producto = this.productosPaginados()[0];
    const fotos = producto?.fotosBase64?.length ?? 0;
    if (!producto || fotos < 2) return;
    const nuevo = (this.fotoActual(producto) + direccion + fotos) % fotos;
    this.indiceFoto.update(m => ({ ...m, [producto.id ?? '']: nuevo }));
    const pista = document.querySelector('.carrusel-pista') as HTMLElement | null;
    pista?.scrollTo({ left: nuevo * pista.clientWidth, behavior: 'smooth' });
  }

  // Recorre todo el menú: al terminar una categoría sigue con la próxima
  private moverProducto(direccion: number) {
    const categorias: ('platos' | 'bebidas' | 'postres')[] = ['platos', 'bebidas', 'postres'];
    const cantidad = (c: string) => c === 'platos' ? this.platos().length : c === 'bebidas' ? this.bebidas().length : this.postres().length;
    const actual = this.paginaActualCategoria() + direccion;

    if (actual >= 0 && actual < this.totalPaginasActual()) {
      this.cambiarPagina(direccion);
      return;
    }
    let indice = categorias.indexOf(this.categoriaActiva());
    for (let paso = 0; paso < categorias.length; paso++) {
      indice = (indice + direccion + categorias.length) % categorias.length;
      const cat = categorias[indice];
      if (cantidad(cat) > 0) {
        this.categoriaActiva.set(cat);
        const pagina = direccion > 0 ? 0 : cantidad(cat) - 1;
        if (cat === 'platos') this.paginaActualPlatos = pagina;
        else if (cat === 'bebidas') this.paginaActualBebidas = pagina;
        else this.paginaActualPostres = pagina;
        return;
      }
    }
  }

  private irAlPrimero() {
    this.paginaActualPlatos = 0;
    this.paginaActualBebidas = 0;
    this.paginaActualPostres = 0;
    this.categoriaActiva.set('platos');
    this.indiceFoto.set({});
    const pista = document.querySelector('.carrusel-pista') as HTMLElement | null;
    pista?.scrollTo({ left: 0 });
  }

  cambiarCategoria(categoria: 'platos' | 'bebidas' | 'postres'): void {
    this.categoriaActiva.set(categoria);
  }

  fotoActual(p: Producto): number {
    return this.indiceFoto()[p.id ?? ''] ?? 0;
  }

  onScrollFoto(p: Producto, event: Event): void {
    const el = event.target as HTMLElement;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== this.fotoActual(p)) {
      this.indiceFoto.update(m => ({ ...m, [p.id ?? '']: idx }));
    }
  }

  verCarrito(): void {
    this.router.navigate(['/carrito']);
  }

  volver(): void {
    // En un pedido a domicilio se vuelve a la elección de la dirección
    this.router.navigate([leerEntrega() ? '/delivery-direccion' : '/cliente-en-mesa']);
  }

  // --- LÓGICA DEL CONTADOR ( - 1 + ) ---
  obtenerCantidad(producto: Producto): number {
    return this.cantidadesLocal()[producto.id ?? ''] ?? 0;
  }

  agregarPrimero(producto: Producto): void {
    this.cantidadesLocal.update(c => ({ ...c, [producto.id ?? '']: 1 }));
    this.carritoService.agregarProducto(producto);
    this.alAgregarAlCarrito.emit(producto);
  }

  incrementar(producto: Producto): void {
    const actual = this.obtenerCantidad(producto);
    this.cantidadesLocal.update(c => ({ ...c, [producto.id ?? '']: actual + 1 }));
    this.carritoService.agregarProducto(producto);
  }

  decrementar(producto: Producto): void {
    const actual = this.obtenerCantidad(producto);
    if (actual > 0) {
      const nueva = actual - 1;
      this.cantidadesLocal.update(c => ({ ...c, [producto.id ?? '']: nueva }));
      
      if (producto.id) this.carritoService.removerProducto(producto.id);
    }
  }

  // --- LÓGICA DE PAGINACIÓN ---
  productosPaginados(): Producto[] {
    const cat = this.categoriaActiva();
    if (cat === 'platos') {
      return this.platos().length ? [this.platos()[this.paginaActualPlatos]] : [];
    } else if (cat === 'bebidas') {
      return this.bebidas().length ? [this.bebidas()[this.paginaActualBebidas]] : [];
    } else {
      return this.postres().length ? [this.postres()[this.paginaActualPostres]] : [];
    }
  }

  totalPaginasActual(): number {
    const cat = this.categoriaActiva();
    if (cat === 'platos') return this.platos().length;
    if (cat === 'bebidas') return this.bebidas().length;
    return this.postres().length;
  }

  paginaActualCategoria(): number {
    const cat = this.categoriaActiva();
    if (cat === 'platos') return this.paginaActualPlatos;
    if (cat === 'bebidas') return this.paginaActualBebidas;
    return this.paginaActualPostres;
  }

  cambiarPagina(direccion: number) {
    const cat = this.categoriaActiva();
    if (cat === 'platos') {
      const nueva = this.paginaActualPlatos + direccion;
      if (nueva >= 0 && nueva < this.platos().length) this.paginaActualPlatos = nueva;
    } else if (cat === 'bebidas') {
      const nueva = this.paginaActualBebidas + direccion;
      if (nueva >= 0 && nueva < this.bebidas().length) this.paginaActualBebidas = nueva;
    } else {
      const nueva = this.paginaActualPostres + direccion;
      if (nueva >= 0 && nueva < this.postres().length) this.paginaActualPostres = nueva;
    }
  }
}