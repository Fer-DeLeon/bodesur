import { vibrarError } from '../../core/utils/vibracion';
import { Component, OnInit, ChangeDetectorRef, ViewChild, ElementRef, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import { Firestore, doc, setDoc, getDoc, collection, getDocs, query, where, runTransaction } from '@angular/fire/firestore';
import { reservaEnHorarioDeLlegada, reservasConfirmadasVigentes, textoFechaHora } from '../../core/utils/reservas';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { enviarPush, registrarNotificacion, tokensDeEmpleados } from '../../core/utils/push';
import { desvincularDispositivo } from '../../core/utils/onesignal';
import { limpiarSesionLocal } from '../../core/utils/sesion';
import { cerrarSesionGoogle } from '../../core/utils/google';
import { textoEstado } from '../../core/utils/textos';
import { Auth, signOut } from '@angular/fire/auth';
import jsQR from 'jsqr'; 

import { ConfirmacionService } from '../../core/confirmacion/confirmacion.service';
@Component({
  selector: 'app-ingreso-local',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ingreso-local.html',
  styleUrl: './ingreso-local.css'
})
export class IngresoLocalComponent implements OnInit, OnDestroy {
  private confirmacion = inject(ConfirmacionService);
  
  errorGeneral: string | null = null;
  rolUsuario: string = 'cliente'; 
  nombres: string = '';

  // Datos de la mesa escaneada (solo informativo)
  infoMesa: { numero: string; capacidad: string; tipo: string; disponibilidad: string } | null = null;
  textoEstado = textoEstado;

  // Variables Cámara Web
  camaraWebActiva = false;
  private streamWeb: MediaStream | null = null;
  @ViewChild('videoWeb', { static: false }) videoElement?: ElementRef<HTMLVideoElement>;
  @ViewChild('canvasWeb', { static: false }) canvasElement?: ElementRef<HTMLCanvasElement>;

  constructor(
    private router: Router,
    private firestore: Firestore,
    private cdr: ChangeDetectorRef,
    private auth: Auth,
    private spinner: SpinnerService
  ) {}

  ngOnInit() {
    this.rolUsuario = localStorage.getItem('rolUsuario') || 'cliente';
    this.cargarNombre();
  }

  get esCliente(): boolean {
    return this.rolUsuario === 'cliente' || this.rolUsuario === 'anonimo';
  }

  // Nombre para el saludo
  private async cargarNombre() {
    const id = localStorage.getItem('usuarioActivoId');
    if (!id) return;
    try {
      const snap = await getDoc(doc(this.firestore, this.esCliente ? 'clientes' : 'empleados', id));
      if (snap.exists()) {
        const d = snap.data();
        this.nombres = d['nombres'] || d['nombre'] || '';
        this.cdr.detectChanges();
      }
    } catch (error) {
      console.error('No se pudo leer el nombre:', error);
    }
  }

  // Si el cliente tiene una reserva confirmada para esta mesa y está en horario, ocupa la mesa.
  // Devuelve true si lo sentó (o si mostró por qué no puede).
  private async sentarConReserva(mesaId: string, mesa: any): Promise<boolean> {
    const clienteId = localStorage.getItem('usuarioActivoId');
    if (!clienteId) return false;

    const reservas = (await reservasConfirmadasVigentes()).filter(r => r.clienteId === clienteId);
    const reserva = reservas.find(r => r.mesaId === mesaId);
    if (!reserva) return false;

    if (!reservaEnHorarioDeLlegada(reserva)) {
      this.errorGeneral = `Tu reserva en esta mesa es para el ${textoFechaHora(reserva.fechaHora)}. Podés ocuparla desde 30 minutos antes.`;
      vibrarError();
      return true;
    }

    const db = this.firestore;
    await runTransaction(db, async tx => {
      const mesaRef = doc(db, 'mesas', mesaId);
      const mesaSnap = await tx.get(mesaRef);
      const datos = mesaSnap.data() ?? {};
      if (datos['disponibilidad'] !== 'vacia' && datos['clienteId'] !== clienteId) {
        throw new Error('La mesa reservada todavía está ocupada. Avisale al metre.');
      }
      tx.update(mesaRef, { disponibilidad: 'ocupada', clienteId });
      tx.update(doc(db, 'clientes', clienteId), { estadoMesa: 'sentado', mesaId });
      tx.update(doc(db, 'reservas', reserva.id), { estado: 'cumplida' });
    });

    localStorage.setItem('mesaEscaneada', mesaId);
    localStorage.setItem('numeroMesaEscaneada', String(mesa['numero']));
    this.router.navigate(['/menu']);
    return true;
  }

  // --- QUÉ HACER CON EL CÓDIGO LEÍDO ---
  private async procesarCodigo(codigo: string | undefined | null) {
    const c = (codigo ?? '').trim();
    this.infoMesa = null;

    if (c === 'INGRESO_LOCAL_TFI') {
      await this.procesarIngresoLocal();
    } else if (c.toUpperCase().startsWith('MESA-')) {
      await this.mostrarInfoMesa(c.substring(5));
    } else {
      this.errorGeneral = 'Código QR inválido. Escaneá el QR de ingreso al local.';
      vibrarError();
      this.cdr.detectChanges();
    }
  }

  // QR de una mesa: se muestran sus datos. Nadie ocupa una mesa desde acá:
  // el cliente primero tiene que estar en la lista de espera y el metre se la asigna.
  private async mostrarInfoMesa(numero: string) {
    const fin = this.spinner.mostrar();
    try {
      const snap = await getDocs(query(collection(this.firestore, 'mesas'), where('numero', '==', String(numero))));
      if (snap.empty) {
        this.errorGeneral = `La mesa ${numero} no existe.`;
        vibrarError();
        return;
      }
      const m = snap.docs[0].data();
      const mesaId = snap.docs[0].id;

      // Punto 26: el cliente con una reserva confirmada para esta mesa se sienta sin pasar por la lista de espera
      if (this.esCliente && await this.sentarConReserva(mesaId, m)) {
        return;
      }

      this.infoMesa = {
        numero: String(m['numero']),
        capacidad: String(m['capacidad'] ?? ''),
        tipo: String(m['tipo'] ?? ''),
        disponibilidad: String(m['disponibilidad'] ?? '')
      };

      if (this.esCliente) {
        this.errorGeneral = m['disponibilidad'] === 'vacia'
          ? 'Todavía no podés ocupar esta mesa. Primero escaneá el QR de ingreso para anotarte en la lista de espera; el metre te va a asignar una.'
          : 'Esta mesa está ocupada. Escaneá el QR de ingreso para anotarte en la lista de espera.';
        vibrarError();
      }
    } catch (error: any) {
      console.error('Error al consultar la mesa:', error);
      this.errorGeneral = String(error?.message ?? '').startsWith('La mesa reservada')
        ? error.message
        : 'No se pudo consultar la mesa. Revisá tu conexión.';
      vibrarError();
    } finally {
      fin();
      this.cdr.detectChanges();
    }
  }

  ngOnDestroy() {
    this.cerrarCamaraWeb();
  }

  // --- PUNTO DE ENTRADA HÍBRIDO ---
  async escanearQrIngreso() {
    this.errorGeneral = null;
    this.infoMesa = null;
    this.cdr.detectChanges(); 

    if (Capacitor.getPlatform() === 'web') {
      await this.escanearQrWeb();
    } else {
      await this.escanearQrNativo();
    }
  }

  // --- LÓGICA NATIVA (CELULAR / ANDROID STUDIO) ---
  private async escanearQrNativo() {
    try {
      const { camera } = await BarcodeScanner.requestPermissions();
      if (camera !== 'granted') {
        this.errorGeneral = 'Se necesitan permisos de cámara para escanear.';
        vibrarError();
        this.cdr.detectChanges();
        return;
      }

      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
      
      if (barcodes.length > 0) {
        await this.procesarCodigo(barcodes[0].rawValue);
      }
    } catch (error) {
      console.error('Error nativo:', error);
      this.errorGeneral = 'No se pudo abrir la cámara o se canceló el escaneo.';
      this.cdr.detectChanges();
      await Haptics.notification({ type: NotificationType.Error });
    }
  }

  // --- LÓGICA WEB (COMPUTADORA / LOCALHOST) ---
  private async escanearQrWeb() {
    this.camaraWebActiva = true;
    this.cdr.detectChanges();

    try {
      this.streamWeb = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setTimeout(() => {
        if (this.videoElement?.nativeElement) {
          this.videoElement.nativeElement.srcObject = this.streamWeb;
          this.videoElement.nativeElement.play();
          requestAnimationFrame(() => this.leerFrameWeb());
        }
      }, 100);
    } catch (error) {
      console.error('Error abriendo cámara web:', error);
      this.errorGeneral = 'No se pudo acceder a la webcam.';
      vibrarError();
      this.cerrarCamaraWeb();
    }
  }

  private leerFrameWeb() {
    if (!this.camaraWebActiva || !this.videoElement?.nativeElement || !this.canvasElement?.nativeElement) return;

    const video = this.videoElement.nativeElement;
    const canvas = this.canvasElement.nativeElement;
    const ctx = canvas.getContext('2d');

    if (video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
      canvas.height = video.videoHeight;
      canvas.width = video.videoWidth;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const codigo = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: "dontInvert" });

      if (codigo?.data) {
        this.cerrarCamaraWeb();
        this.procesarCodigo(codigo.data);
        return;
      }
    }
    requestAnimationFrame(() => this.leerFrameWeb());
  }

  cerrarCamaraWeb() {
    if (this.streamWeb) {
      this.streamWeb.getTracks().forEach(track => track.stop());
      this.streamWeb = null;
    }
    this.camaraWebActiva = false;
    this.cdr.detectChanges();
  }

  // --- PROCESAMIENTO (COMÚN) ---
  async procesarIngresoLocal() {
    const usuarioId = localStorage.getItem('usuarioActivoId');
    const rol = localStorage.getItem('rolUsuario');

    if (!usuarioId) {
      this.errorGeneral = 'No se encontraron tus datos. Iniciá sesión.';
      vibrarError();
      this.cdr.detectChanges(); 
      return;
    }

    const fin = this.spinner.mostrar();
    try {
      // Si ya tiene una mesa asignada no vuelve a la lista de espera: va a su mesa
      const actualSnap = await getDoc(doc(this.firestore, 'clientes', usuarioId));
      if (actualSnap.exists() && actualSnap.data()['estadoMesa'] === 'sentado' && actualSnap.data()['mesaId']) {
        fin();
        this.router.navigate(['/cliente-en-mesa']);
        return;
      }

      let datosParaEspera: any = { estadoMesa: 'en_espera' };

      if (rol !== 'cliente' && rol !== null) {
        const empleadoRef = doc(this.firestore, 'empleados', usuarioId);
        const empleadoSnap = await getDoc(empleadoRef);
        
        if (empleadoSnap.exists()) {
          const empleadoInfo = empleadoSnap.data();
          datosParaEspera['nombre'] = empleadoInfo['nombres'] || 'Empleado';
          datosParaEspera['apellidos'] = empleadoInfo['apellidos'] || '';
          datosParaEspera['fotoUrl'] = empleadoInfo['foto'] || '';
          datosParaEspera['correo'] = empleadoInfo['correo'] || empleadoInfo['email'] || '';
          datosParaEspera['esPersonal'] = true;
        }
      }

      const referenciaEspera = doc(this.firestore, 'clientes', usuarioId);
      const clienteSnap = await getDoc(referenciaEspera);
      let nombreNotif = 'Un cliente';
      if (clienteSnap.exists()) {
        const d = clienteSnap.data();
        nombreNotif = d['nombres'] || d['nombre'] || 'Un cliente';
      }

      await setDoc(referenciaEspera, datosParaEspera, { merge: true });
      localStorage.setItem('clienteIdEnEspera', usuarioId);
      
      await this.enviarNotificacionAMetre(nombreNotif, usuarioId);
      fin();
      this.router.navigate(['/sala-espera']);

    } catch (error) {
      fin();
      this.errorGeneral = 'Hubo un error. Intentá de nuevo.';
      vibrarError();
      this.cdr.detectChanges();
    }
  }

  // Cliente nuevo en la lista de espera: le llega al metre
  async enviarNotificacionAMetre(nombreCliente: string, clienteId: string) {
    try {
      await registrarNotificacion({
        titulo: 'Cliente en espera',
        mensaje: `${nombreCliente} está en la sala esperando una mesa.`,
        ruta: '/asignacion',
        destino: 'metre',
        clienteId
      });
      await enviarPush(await tokensDeEmpleados(['metre']), 'Cliente en espera', `${nombreCliente} espera una mesa.`, '/asignacion');
    } catch (error) {
      console.error('Error notificando al metre:', error);
    }
  }

  // Puntos 24 y 27: solo para clientes registrados
  irReservar() {
    this.router.navigate(['/reservar']);
  }

  irDelivery() {
    this.router.navigate(['/delivery-direccion']);
  }

  irModoEmpleado() {
    switch (this.rolUsuario) {
      case 'dueno':
      case 'dueño':
      case 'supervisor':
        this.router.navigate(['/seleccion-empleado']);
        break;
      case 'metre':
        this.router.navigate(['/menu-metre']);
        break;
      case 'mozo':
        this.router.navigate(['/menu-mozo']);
        break;
      case 'cocinero':
        this.router.navigate(['/menu-cocinero']);
        break;
      case 'cantinero':
        this.router.navigate(['/menu-cantinero']);
        break;
      case 'repartidor':
        this.router.navigate(['/menu-repartidor']);
        break;
      default:
        this.errorGeneral = 'Tu perfil no tiene permisos de empleado.';
        vibrarError();
        this.cdr.detectChanges();
        break;
    }
  }

  async cerrarSesion() {
    if (!(await this.confirmacion.preguntar('¿Querés cerrar la sesión?'))) return;
    const fin = this.spinner.mostrar();
    try {
      const usuarioId = localStorage.getItem('usuarioActivoId');
      const rol = localStorage.getItem('rolUsuario');

      // Limpiamos el token de notificaciones en Firestore antes de salir
      if (usuarioId) {
        let coleccion = 'clientes';
        // Si el usuario era un empleado (cualquier rol distinto a 'cliente'), actualizamos en la colección empleados
        if (rol && rol !== 'cliente' && rol !== 'anonimo') {
          coleccion = 'empleados';
        }
        
        // Este celular deja de recibir las notificaciones de esta cuenta
        await desvincularDispositivo(coleccion as 'clientes' | 'empleados', usuarioId);
      }

      const audio = new Audio('assets/cierre.mp3');
      audio.play().catch(err => console.log(err));
      
      await signOut(this.auth);
      
      await cerrarSesionGoogle();

      // Se borran todas las credenciales guardadas en el dispositivo
      limpiarSesionLocal();

      fin();
      this.router.navigate(['/inicio']);
    } catch (error) {
      fin();
      this.errorGeneral = 'Hubo un problema al cerrar la sesión.';
      vibrarError();
      this.cdr.detectChanges();
    }
  }
}