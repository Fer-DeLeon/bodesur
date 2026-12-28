import { vibrarError } from '../core/utils/vibracion';
import { Component, OnInit, ViewChild, ElementRef, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Firestore, doc, setDoc } from '@angular/fire/firestore';
import { Auth } from '@angular/fire/auth';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { SpinnerComponent } from '../core/spinner/spinner';

const contrasenasIgualesValidator = (control: AbstractControl): ValidationErrors | null => {
  const pass = control.get('contrasena');
  const repPass = control.get('repetirContrasena');
  return pass && repPass && pass.value !== repPass.value ? { noCoinciden: true } : null;
};

@Component({
  selector: 'app-alta-empleados',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, SpinnerComponent],
  templateUrl: './alta-empleados.html',
  styleUrls: ['./alta-empleados.css'],
})
export class AltaEmpleadosComponent implements OnInit, OnDestroy {
  @ViewChild('videoElement') videoElement?: ElementRef<HTMLVideoElement>;

  empleadoForm: FormGroup;
  cargando = false;
  registroExitoso = false;
  errorGeneral: string | null = null;

  camaraActiva = false;
  private stream: MediaStream | null = null;
  fotoResultado: { dataUrl?: string } | null = null;

  constructor(
    private fb: FormBuilder,
    private firestore: Firestore,
    private auth: Auth,
    private cdr: ChangeDetectorRef,
    private router: Router
  ) {
    this.empleadoForm = this.fb.group({
      nombres: ['', [Validators.required, Validators.minLength(2), Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/)]],
      apellidos: ['', [Validators.required, Validators.minLength(2), Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/)]],
      dni: ['', [Validators.required, Validators.pattern('^[0-9]{7,8}$')]],
      cuil: ['', [Validators.required, Validators.pattern('^[0-9]{11}$')]],
      correo: ['', [Validators.required, Validators.email]],
      contrasena: ['', [Validators.required, Validators.minLength(6)]],
      repetirContrasena: ['', Validators.required],
      perfil: ['', Validators.required]
    }, { validators: contrasenasIgualesValidator });
  }

  ngOnInit(): void {}

  ngOnDestroy() {
    this.cerrarCamara();
  }

  // --- ESCANEO DE DNI ---
  async escanearDNI() {
    if (!Capacitor.isNativePlatform()) {
      this.errorGeneral = 'El escaneo de DNI solo funciona en la app del celular.';
      vibrarError();
      this.cdr.detectChanges();
      return;
    }

    try {
      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.Pdf417] });

      if (barcodes.length > 0) {
        const textoPuro = barcodes[0].rawValue;
        if (!textoPuro) return;

        const datosDni = textoPuro.split('@');

        if (datosDni.length >= 8) {
          this.empleadoForm.patchValue({
            apellidos: datosDni[1],
            nombres: datosDni[2],
            dni: datosDni[4]
          });
          this.errorGeneral = null;
        } else {
          this.errorGeneral = 'Formato de DNI no reconocido. Intentá de nuevo.';
          vibrarError();
        }
        this.cdr.detectChanges();
      }
    } catch (error) {
      this.errorGeneral = 'No se pudo acceder a la cámara o se canceló el escaneo.';
      vibrarError();
      this.cdr.detectChanges();
    }
  }

  // --- CÁMARA HTML5 ---
  async abrirCamara() {
    this.errorGeneral = null;

    if (!navigator.mediaDevices?.getUserMedia) {
      this.errorGeneral = 'La cámara requiere HTTPS o localhost. Probá desde la app instalada.';
      vibrarError();
      this.cdr.detectChanges();
      return;
    }

    this.camaraActiva = true;
    this.cdr.detectChanges();

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false
      });

      const video = this.videoElement?.nativeElement;
      if (video) {
        video.srcObject = this.stream;
        await video.play();
      }
    } catch (error: any) {
      console.error('Error al abrir la cámara:', error?.name, error?.message);

      const mensajes: Record<string, string> = {
        NotAllowedError: 'Permiso de cámara denegado. Habilitalo en la configuración del sitio.',
        NotFoundError: 'No se encontró ninguna cámara en este dispositivo.',
        NotReadableError: 'La cámara está siendo usada por otra aplicación.'
      };

      this.errorGeneral = mensajes[error?.name] ?? 'No se pudo acceder a la cámara.';
      vibrarError();
      this.cerrarCamara();
    }
  }

  capturarFoto() {
    const video = this.videoElement?.nativeElement;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    const tamanoMaximo = 500;
    const proporcion = Math.min(tamanoMaximo / video.videoWidth, tamanoMaximo / video.videoHeight);

    canvas.width = video.videoWidth * proporcion;
    canvas.height = video.videoHeight * proporcion;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      this.fotoResultado = { dataUrl: canvas.toDataURL('image/jpeg', 0.8) };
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

  // --- GUARDADO ---
  async guardarEmpleado() {
    if (this.empleadoForm.invalid || !this.fotoResultado?.dataUrl) {
      this.errorGeneral = 'Por favor, completá todos los campos correctamente y tomá la foto.';
      await Haptics.impact({ style: ImpactStyle.Heavy });
      this.empleadoForm.markAllAsTouched();
      return;
    }

    this.errorGeneral = null;
    this.cargando = true;
    this.cdr.detectChanges();

    const { repetirContrasena, ...datosParaGuardar } = this.empleadoForm.value;
    
    const datosEmpleado = {
      ...datosParaGuardar,
      foto: this.fotoResultado.dataUrl
    };

    try {
      const apiKey = this.auth.app.options['apiKey'];
      const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`;

      const respuestaApi = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: String(datosEmpleado.correo).trim().toLowerCase(),
          password: datosEmpleado.contrasena,
          returnSecureToken: false
        })
      });

      const data = await respuestaApi.json();

      if (!respuestaApi.ok) {
        throw new Error(data.error?.message || 'Error al crear credenciales');
      }

      // La contraseña queda solo en Firebase Authentication, no en la base de datos
      const { contrasena, ...datosSinClave } = datosEmpleado;
      const referenciaEmpleado = doc(this.firestore, 'empleados', data.localId);
      await setDoc(referenciaEmpleado, {
        ...datosSinClave,
        correo: String(datosEmpleado.correo).trim().toLowerCase()
      });

      this.cargando = false;
      this.empleadoForm.reset();
      this.fotoResultado = null;
      this.registroExitoso = true;
      this.cdr.detectChanges();

      setTimeout(() => {
        this.registroExitoso = false;
        this.cdr.detectChanges();
      }, 4000);

    } catch (error: any) {
      this.cargando = false;
      if (error.message?.includes('EMAIL_EXISTS')) {
        this.errorGeneral = 'Este correo ya está registrado en el sistema.';
        vibrarError();
      } else {
        this.errorGeneral = 'Hubo un error de conexión. Intentá de nuevo.';
        vibrarError();
      }
      this.cdr.detectChanges();
    }
  }

  agregarOtro() {
    this.registroExitoso = false;
    this.errorGeneral = null;
  }

  volver() {
    this.router.navigate(['/menu-dueno']);
  }
}