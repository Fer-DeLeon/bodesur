import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, NgZone, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatService } from '../../core/services/chat.service';
import { getFirestore, collection, getDocs, query, where, doc, getDoc } from 'firebase/firestore';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { enviarPush, tokensDeCliente, tokensDeEmpleados } from '../../core/utils/push';
import { vibrarError } from '../../core/utils/vibracion';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat.html',
  styleUrls: ['./chat.css']
})
export class Chat implements OnInit, OnDestroy {
  @Input() mesaId!: string;
  @Input() numeroMesa!: string | number;
  @Input() rol!: string;                        // 'cliente', 'mozo' o 'repartidor'
  // Delivery (punto 29): el cliente le escribe al repartidor en vez de a los mozos
  @Input() destino: 'mozo' | 'repartidor' = 'mozo';
  @Input() repartidorId: string = '';           // a quién avisar cuando escribe el cliente
  @Input() clienteDestinoId: string = '';       // a quién avisar cuando escribe el repartidor
  @Input() nombreUsuario: string = '';
  @Input() usuarioId: string = '';
  @Input() direccion: string = '';              // Punto 29: en el delivery se muestra la dirección del cliente              // ID de quien escribe (para saber qué mensajes son "míos")

  @Output() cerrar = new EventEmitter<void>();

  mensajes: any[] = [];
  // Páginas desde el final: la 1 son los mensajes más recientes
  paginaMensajes = 1;
  readonly MENSAJES_POR_PAGINA = 3;

  get mensajesVisibles(): any[] {
    const fin = this.mensajes.length - (this.paginaMensajes - 1) * this.MENSAJES_POR_PAGINA;
    return this.mensajes.slice(Math.max(0, fin - this.MENSAJES_POR_PAGINA), Math.max(0, fin));
  }

  get hayAnteriores(): boolean {
    return this.paginaMensajes * this.MENSAJES_POR_PAGINA < this.mensajes.length;
  }
  nuevoMensaje: string = '';
  cargando: boolean = true;
  enviando: boolean = false;
  errorGeneral: string | null = null;
  private unsubChat: (() => void) | null = null;
  private finCarga: (() => void) | null = null;
  private db = getFirestore();
  private spinner = inject(SpinnerService);

  constructor(
    private chatService: ChatService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  // Sin mesa asignada no hay sala de conversación
  get sinMesa(): boolean {
    return !this.mesaId || this.mesaId === 'SIN_MESA';
  }

  // Con quién se está hablando (lo que va en el título)
  get interlocutor(): string {
    if (this.rol === 'cliente') return this.destino === 'repartidor' ? 'Repartidor' : 'Mozos';
    return 'Cliente';
  }

  private get miId(): string {
    return this.usuarioId || localStorage.getItem('usuarioActivoId') || '';
  }

  private get miNombre(): string {
    return this.nombreUsuario?.trim() || (this.rol === 'cliente' ? 'Cliente' : this.rol === 'repartidor' ? 'Repartidor' : 'Mozo');
  }

  ngOnInit() {
    if (this.sinMesa) {
      this.cargando = false;
      return;
    }

    this.finCarga = this.spinner.mostrar();
    this.unsubChat = this.chatService.escucharMensajes(this.mesaId, (mensajesDb) => {
      this.ngZone.run(() => {
        this.mensajes = mensajesDb.map(m => ({
          ...m,
          fecha: m.fecha?.toDate ? m.fecha.toDate() : new Date(m.fecha)
        }));
        this.paginaMensajes = 1; // al llegar un mensaje se muestran los más recientes
        this.cargando = false;
        this.finCarga?.();
        this.cdr.detectChanges();
      });
    }, () => {
      this.ngZone.run(() => {
        this.cargando = false;
        this.finCarga?.();
        this.errorGeneral = 'No se pudo cargar la conversación.';
        vibrarError();
        this.cdr.detectChanges();
      });
    });
  }

  // Un mensaje es mío si lo escribió este usuario.
  // (Los mensajes viejos no tienen emisorId: para esos se compara el rol.)
  esMio(mensaje: any): boolean {
    if (mensaje.emisorId) return mensaje.emisorId === this.miId;
    return mensaje.emisor === this.rol;
  }

  get esDelivery(): boolean {
    return this.numeroMesa === 'Domicilio';
  }

  // Lo que se muestra arriba de mis mensajes
  etiquetaMia(): string {
    if (this.rol !== 'cliente') return 'Vos';
    if (this.esDelivery) return this.direccion ? `Vos - 📍 ${this.direccion}` : 'Vos';
    return `Vos - Mesa ${this.numeroMesa}`;
  }

  // Nombre que se muestra arriba de cada mensaje ajeno
  nombreDe(mensaje: any): string {
    if (mensaje.emisor === 'cliente') {
      const lugar = (mensaje.numeroMesa ?? this.numeroMesa) === 'Domicilio'
        ? `📍 ${mensaje.direccion || this.direccion || 'A domicilio'}`
        : `Mesa ${mensaje.numeroMesa ?? this.numeroMesa}`;
      return `${mensaje.nombre || 'Cliente'} - ${lugar}`;
    }
    if (mensaje.emisor === 'repartidor') return `${mensaje.nombre || 'Repartidor'} (repartidor)`;
    return `${mensaje.nombre || 'Mozo'} (mozo)`;
  }

  async enviar() {
    const textoAEnviar = this.nuevoMensaje.trim();
    if (!textoAEnviar || this.enviando || this.sinMesa) return;

    this.nuevoMensaje = '';
    this.enviando = true;
    this.errorGeneral = null;

    try {
      await this.chatService.enviarMensaje(
        this.mesaId, this.rol, textoAEnviar, this.miNombre, this.miId, String(this.numeroMesa ?? ''),
        this.esDelivery ? this.direccion : ''
      );
    } catch (error) {
      console.error('Error al enviar el mensaje:', error);
      this.nuevoMensaje = textoAEnviar;
      this.errorGeneral = 'No se pudo enviar el mensaje. Intentá de nuevo.';
      vibrarError();
      this.enviando = false;
      this.cdr.detectChanges();
      return;
    }

    this.enviando = false;
    this.cdr.detectChanges();

    // El mensaje ya quedó guardado: el aviso es aparte
    if (this.rol === 'cliente' && this.destino === 'repartidor') {
      await this.notificarRepartidor(textoAEnviar);
    } else if (this.rol === 'cliente') {
      await this.notificarMozos(textoAEnviar);
    } else if (this.clienteDestinoId) {
      await this.notificarClienteDirecto(textoAEnviar);
    } else {
      await this.notificarCliente(textoAEnviar);
    }
  }

  // El cliente escribe: les llega a TODOS los mozos
  async notificarMozos(texto: string) {
    try {
      const tokens = await tokensDeEmpleados(['mozo']);
      await enviarPush(tokens, `Consulta - Mesa ${this.numeroMesa}`, `${this.miNombre}: ${texto}`, '/menu-mozo');
    } catch (error) {
      console.error('Error notificando a los mozos:', error);
    }
  }

  // El mozo responde: le llega al cliente sentado en esa mesa
  async notificarCliente(texto: string) {
    try {
      const ids = [this.mesaId, this.mesaId.replace('MESA-', '')];
      const snap = await getDocs(query(collection(this.db, 'clientes'), where('mesaId', 'in', ids)));
      const tokens: string[] = [];
      snap.forEach(d => {
        const token = d.data()['pushToken'];
        if (token) tokens.push(token);
      });
      await enviarPush(tokens, `Respuesta de ${this.miNombre}`, texto, '/cliente-en-mesa');
    } catch (error) {
      console.error('Error notificando al cliente:', error);
    }
  }

  // Delivery: el cliente le escribe al repartidor que lleva el pedido
  async notificarRepartidor(texto: string) {
    try {
      let tokens: string[] = [];
      if (this.repartidorId) {
        const snap = await getDoc(doc(this.db, 'empleados', this.repartidorId));
        const t = snap.exists() ? snap.data()['pushToken'] : null;
        if (t) tokens = [t];
      }
      if (tokens.length === 0) tokens = await tokensDeEmpleados(['repartidor']);
      await enviarPush(tokens, 'Mensaje del cliente', `${this.miNombre}: ${texto}`, '/repartidor-pedidos');
    } catch (error) {
      console.error('Error notificando al repartidor:', error);
    }
  }

  // Delivery: el repartidor le escribe al cliente del pedido
  async notificarClienteDirecto(texto: string) {
    try {
      await enviarPush(await tokensDeCliente(this.clienteDestinoId), `Mensaje de ${this.miNombre}`, texto, '/mi-delivery');
    } catch (error) {
      console.error('Error notificando al cliente:', error);
    }
  }

  cerrarChat() {
    this.cerrar.emit();
  }

  ngOnDestroy() {
    this.finCarga?.();
    if (this.unsubChat) this.unsubChat();
  }
}
