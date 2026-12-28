import { Service, signal, computed } from '@angular/core';
import { Producto } from '../menu/menu';

export interface ItemCarrito {
  producto: Producto;
  cantidad: number;
}

@Service()
export class CarritoService {
  private _items = signal<ItemCarrito[]>([]);

  public items = this._items.asReadonly();

  public cantidadTotal = computed(() => 
    this._items().reduce((acc, item) => acc + item.cantidad, 0)
  );

  public precioTotal = computed(() => 
    this._items().reduce((acc, item) => acc + (item.producto.precio * item.cantidad), 0)
  );

  agregarProducto(producto: Producto): void {
    this._items.update(actuales => {
      const index = actuales.findIndex(item => item.producto.id === producto.id);
      if (index >= 0) {
        const copia = [...actuales];
        copia[index] = { ...copia[index], cantidad: copia[index].cantidad + 1 };
        return copia;
      } else {
        return [...actuales, { producto, cantidad: 1 }];
      }
    });
  }

  removerProducto(productoId: string): void {
    this._items.update(actuales => {
      return actuales.map(item => {
        if (item.producto.id === productoId) {
          return { ...item, cantidad: item.cantidad - 1 };
        }
        return item;
      }).filter(item => item.cantidad > 0);
    });
  }

  vaciarCarrito(): void {
    this._items.set([]);
  }

  get tiempoTotalEstimado(): number {
    const itemsActuales = this.items(); // Ahora lo lee correctamente como Signal
    if (itemsActuales.length === 0) return 0;
    
    return Math.max(...itemsActuales.map((item: any) => {
      return item.producto.tiempoElaboracion || item.producto.tiempo_elaboracion || 0;
    }));
  }

  cargarPedidoRechazado(itemsRecuperados: ItemCarrito[]): void {
    // Inyecta el array completo de golpe, sobreescribiendo lo que haya
    this._items.set([...itemsRecuperados]);
  }
}
