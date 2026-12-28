import { Component, AfterViewInit, ChangeDetectorRef, ViewChild, ElementRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';
import { ClienteService } from '../../core/services/cliente.service';
import { Firestore } from '@angular/fire/firestore';
import { vincularDispositivo } from '../../core/utils/onesignal';
import { enviarPush, registrarNotificacion, tokensDeEmpleados } from '../../core/utils/push';
import { SpinnerService } from '../../core/spinner/spinner.service';

// Validador personalizado para comparar contraseñas
const contrasenasIgualesValidator = (control: AbstractControl): ValidationErrors | null => {
  const pass = control.get('contrasena');
  const repPass = control.get('repetirContrasena');
  return pass && repPass && pass.value !== repPass.value ? { noCoinciden: true } : null;
};

@Component({
  selector: 'app-alta-cliente',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './alta-cliente.html',
  styleUrl: './alta-cliente.css'
})
export class AltaClienteComponente implements AfterViewInit, OnDestroy {

  @ViewChild('videoElement') videoElement!: ElementRef<HTMLVideoElement>;

  form: FormGroup;
  fotoResultado: { dataUrl?: string } | null = null;
  fotoTocada = false;
  guardando = false;
  errorGeneral: string | null = null;
  camaraActiva = false;
  private stream: MediaStream | null = null;

  constructor(
    private fb: FormBuilder,
    private clienteService: ClienteService,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private firestore: Firestore,
    private spinner: SpinnerService
  ) {
    this.form = this.fb.group({
      nombres: ['', [Validators.required, Validators.minLength(2), Validators.pattern(/^[a-zA-ZÀ-ÿñÑ\s]+$/)]],
      apellidos: ['', [Validators.required, Validators.minLength(2), Validators.pattern(/^[a-zA-ZÀ-ÿñÑ\s]+$/)]],
      dni: ['', [Validators.required, Validators.pattern(/^\d{7,8}$/)]],
      email: ['', [Validators.required, Validators.email]],
      contrasena: ['', [Validators.required, Validators.pattern(/^(?=.*[A-Z])(?=.*\d).{8,}$/)]],
      repetirContrasena: ['', [Validators.required]]
    }, { validators: contrasenasIgualesValidator }); // Aplicamos el validador al grupo
  }

  async ngAfterViewInit() {
    if (Capacitor.getPlatform() === 'android') {
      try {
        const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
        if (!available) {
          await BarcodeScanner.installGoogleBarcodeScannerModule();
        }
      } catch (e) {
        console.warn('No se pudo verificar el módulo', e);
      }
    }
  }

  private async vibrarError() {
    try {
      await Haptics.notification({ type: NotificationType.Error });
    } catch { }
  }

  errorCampo(nombre: string): string | null {
    const c = this.form.get(nombre);
    
    if (!c || !c.touched) return null;

    // Validación específica para la contraseña repetida
    if (nombre === 'repetirContrasena' && this.form.hasError('noCoinciden') && c.value) {
      return 'Las contraseñas no son iguales';
    }

    if (!c.errors) return null;

    if (c.errors['required']) return 'Este campo es obligatorio.';
    if (c.errors['minlength']) return 'Debe tener al menos 2 caracteres.';
    if (c.errors['email']) return 'Ingresá un correo válido.';
    if (c.errors['pattern']) {
      switch (nombre) {
        case 'nombres':
        case 'apellidos': return 'Solo se permiten letras y espacios.';
        case 'dni': return 'El DNI debe tener 7 u 8 números.';
        case 'contrasena': return 'Mínimo 8 caracteres, mayúscula y número.';
      }
    }
    return 'Dato inválido.';
  }

  volver() {
    const rol = localStorage.getItem('rolUsuario');
    if (rol === 'metre' || rol === 'supervisor' || rol === 'dueño' || rol === 'dueno') {
      this.router.navigate(['/menu-metre']);
    } else {
      this.router.navigate(['/inicio']);
    }
  }

  irSinRegistrarse() {
    this.router.navigate(['/cliente-noregistrado']);
  }

  async escanearDniParaAutocompletar() {
    if (Capacitor.getPlatform() === 'web') {
      const dniFalso = '002003004@Capparelli@Patricio@M@40123456@A@10/08/1997@15/12/2023';
      const datos = dniFalso.split('@');
      this.form.patchValue({ apellidos: datos[1], nombres: datos[2], dni: datos[4] });
      this.errorGeneral = null;
      this.cdr.detectChanges();
      return;
    }

    try {
      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.Pdf417] });
      if (barcodes.length === 0) return;

      const barcode = barcodes[0];
      const textoPuro = barcode.rawValue ?? (barcode.bytes ? new TextDecoder('iso-8859-1').decode(new Uint8Array(barcode.bytes)) : undefined);

      if (!textoPuro) {
        this.errorGeneral = 'No se pudo leer el código. Probá de nuevo.';
        await this.vibrarError();
        this.cdr.detectChanges();
        return;
      }

      const datos = textoPuro.split('@');
      if (datos.length >= 8) {
        this.form.patchValue({ apellidos: datos[1], nombres: datos[2], dni: datos[4] });
        this.errorGeneral = null;
        this.cdr.detectChanges();
      } else {
        this.errorGeneral = 'Error al leer el DNI. Asegurate de escanear el dorso.';
        await this.vibrarError();
        this.cdr.detectChanges();
      }
    } catch (error) {
      console.error('Error escaneando DNI:', error);
      this.errorGeneral = 'Hubo un error al abrir la cámara.';
      await this.vibrarError();
      this.cdr.detectChanges();
    }
  }


  async abrirCamara() {
    this.camaraActiva = true;
    this.errorGeneral = null;
    this.cdr.detectChanges();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      setTimeout(() => {
        if (this.videoElement && this.videoElement.nativeElement) {
          this.videoElement.nativeElement.srcObject = this.stream;
        }
      }, 50);
    } catch (error) {
      this.errorGeneral = 'No se pudo acceder a la cámara.';
      this.camaraActiva = false;
      await this.vibrarError();
      this.cdr.detectChanges();
    }
  }

  capturarFoto() {
    if (this.videoElement && this.videoElement.nativeElement) {
      const video = this.videoElement.nativeElement;
      const canvas = document.createElement('canvas');
      const tamanoMaximo = 500;
      const proporcion = Math.min(tamanoMaximo / video.videoWidth, tamanoMaximo / video.videoHeight);
      canvas.width = video.videoWidth * proporcion;
      canvas.height = video.videoHeight * proporcion;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        this.fotoResultado = { dataUrl: canvas.toDataURL('image/jpeg', 0.8) };
        this.fotoTocada = true;
      }
    }
    this.cerrarCamara();
  }

  cerrarCamara() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    this.camaraActiva = false;
    this.cdr.detectChanges();
  }

  ngOnDestroy() {
    this.cerrarCamara();
  }

  // Avisa a dueños y supervisores que hay un cliente para aprobar
  async enviarNotificacionADuenos(nombres: string, apellidos: string) {
    try {
      const mensaje = `La persona ${nombres} ${apellidos} quiere ser cliente de Bodesur.`;
      await registrarNotificacion({
        titulo: 'Nuevo cliente para aprobar',
        mensaje,
        ruta: '/clientes-aprobar',
        destino: 'administracion'
      });
      const tokens = await tokensDeEmpleados(['dueno', 'supervisor']);
      await enviarPush(tokens, 'Nuevo cliente para aprobar', mensaje, '/clientes-aprobar');
    } catch (error) {
      console.error('Error enviando la notificación:', error);
    }
  }

  async confirmarRegistro() {
    this.fotoTocada = true;
    this.form.markAllAsTouched();

    if (this.form.invalid || !this.fotoResultado?.dataUrl) {
      this.errorGeneral = 'Revisá los campos marcados y sacate una foto antes de continuar.';
      await this.vibrarError();
      this.cdr.detectChanges();
      return;
    }

    this.guardando = true;
    this.errorGeneral = null;
    this.cdr.detectChanges();
    const fin = this.spinner.mostrar();

    try {
      const v = this.form.value;
      // Excluimos "repetirContrasena" para no guardarla en la BD
      const datosCliente = {
        nombres: v.nombres.trim(),
        apellidos: v.apellidos.trim(),
        dni: v.dni,
        email: v.email.trim().toLowerCase(),
        contrasena: v.contrasena, 
        estadoAprobacion: 'pendiente'
      };

      const clienteId = await this.clienteService.crearClienteRegistrado(datosCliente, this.fotoResultado.dataUrl);
      
      // Si lo registra el metre desde su celular, ese dispositivo NO es el del cliente
      const rolActual = localStorage.getItem('rolUsuario');
      const loRegistraElPersonal = rolActual === 'metre' || rolActual === 'supervisor' || rolActual === 'dueno' || rolActual === 'dueño';
      if (!loRegistraElPersonal) {
        await vincularDispositivo('clientes', clienteId);
      }
      await this.enviarNotificacionADuenos(datosCliente.nombres, datosCliente.apellidos);

      localStorage.setItem('clienteIdEnEspera', clienteId);

      this.form.reset();
      this.fotoResultado = null;
      this.fotoTocada = false;
      this.guardando = false;
      fin();
      this.cdr.detectChanges();

      const rol = localStorage.getItem('rolUsuario');
      if (rol === 'metre' || rol === 'supervisor' || rol === 'dueno' || rol === 'dueño') {
        this.router.navigate(['/menu-metre']);
      } else {
        this.router.navigate(['/espera-confirmacion']);
      }

    } catch (error: any) {
      fin();
      this.errorGeneral = error?.message?.startsWith('Ya existe')
        ? error.message
        : 'No se pudo completar el registro. Revisá tu conexión e intentá de nuevo.';
      await this.vibrarError();
      this.guardando = false;
      this.cdr.detectChanges();
    }
  }
}
