import { vibrarError } from '../core/utils/vibracion';
import { Component, OnInit, ViewChild, ElementRef, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Firestore, collection, addDoc, getDocs, query, where } from '@angular/fire/firestore';
import { Router } from '@angular/router';
import * as QRCode from 'qrcode';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { SpinnerComponent } from '../core/spinner/spinner';


@Component({
  selector: 'app-mesas',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, SpinnerComponent],
  templateUrl: './mesas.html',
  styleUrls: ['./mesas.css']
})
export class MesasComponent implements OnInit, OnDestroy {
  @ViewChild('videoElement') videoElement!: ElementRef<HTMLVideoElement>;

  mesaForm: FormGroup;
  cargando: boolean = false;
  registroExitoso: boolean = false;
  errorGeneral: string | null = null;

  // Variables de la cámara
  camaraActiva = false;
  private stream: MediaStream | null = null;
  fotoResultado: { dataUrl?: string } | null = null;

  // 1. Declaramos la colección sin inicializarla para evitar el error de TypeScript
  private coleccionMesas: any;

  constructor(
    private fb: FormBuilder, 
    private firestore: Firestore,
    private cdr: ChangeDetectorRef,
    private router: Router
  ) {
    // 2. Inicializamos la colección acá adentro, cuando firestore ya está listo
    this.coleccionMesas = collection(this.firestore, 'mesas');

    this.mesaForm = this.fb.group({
      numero: ['', [Validators.required, Validators.pattern('^[1-9][0-9]{0,2}$')]],   // del 1 al 999
      capacidad: ['', [Validators.required, Validators.pattern('^([1-9]|1[0-9]|20)$')]], // del 1 al 20
      tipo: ['', Validators.required]
    });
  }

  ngOnInit(): void {}

  ngOnDestroy() {
    this.cerrarCamara();
  }

  // --- LÓGICA DE LA CÁMARA HTML5 ---
  async abrirCamara() {
    this.camaraActiva = true;
    this.errorGeneral = null;
    this.cdr.detectChanges(); 
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setTimeout(() => {
        if (this.videoElement && this.videoElement.nativeElement) {
          this.videoElement.nativeElement.srcObject = this.stream;
        }
      }, 50);
    } catch (error) {
      console.error('Error al abrir la cámara:', error);
      this.errorGeneral = 'No se pudo acceder a la cámara.';
      vibrarError();
      this.camaraActiva = false;
      this.cdr.detectChanges();
    }
  }

  capturarFoto() {
    if (this.videoElement && this.videoElement.nativeElement) {
      const video = this.videoElement.nativeElement;
      const canvas = document.createElement('canvas');
      const tamanoMaximo = 600; 
      const proporcion = Math.min(tamanoMaximo / video.videoWidth, tamanoMaximo / video.videoHeight);
      
      canvas.width = video.videoWidth * proporcion;
      canvas.height = video.videoHeight * proporcion;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        this.fotoResultado = { dataUrl: canvas.toDataURL('image/jpeg', 0.8) };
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

  async guardarMesa() {
    if (this.mesaForm.invalid || !this.fotoResultado?.dataUrl) {
      this.errorGeneral = 'Por favor, completá todos los campos y tomá la foto de la mesa.';
      await Haptics.impact({ style: ImpactStyle.Heavy });
      this.mesaForm.markAllAsTouched();
      return;
    }
    
    this.errorGeneral = null;
    this.cargando = true;
    this.cdr.detectChanges();

    try {
      // No puede haber dos mesas con el mismo número (el QR sería el mismo)
      const numero = String(this.mesaForm.value.numero).trim();
      const repetidas = await getDocs(query(this.coleccionMesas, where('numero', '==', numero)));
      if (!repetidas.empty) {
        this.errorGeneral = `Ya existe la mesa número ${numero}.`;
        vibrarError();
        this.cargando = false;
        this.cdr.detectChanges();
        return;
      }

      const textoParaQR = `MESA-${numero}`;
      const imagenQRBase64 = await QRCode.toDataURL(textoParaQR);
      
      const nuevaMesa = {
        ...this.mesaForm.value,
        numero,
        disponibilidad: "vacia",
        foto: this.fotoResultado.dataUrl,
        qrBase64: imagenQRBase64 
      };

      await addDoc(this.coleccionMesas, nuevaMesa);
      
      this.cargando = false;
      this.mesaForm.reset();
      this.fotoResultado = null;
      this.registroExitoso = true;
      this.cdr.detectChanges();

      setTimeout(() => {
        this.registroExitoso = false;
        this.cdr.detectChanges();
      }, 4000);

    } catch (error: any) {
      this.errorGeneral = 'Hubo un error al guardar la mesa y generar el QR.';
      vibrarError();
      this.cargando = false;
      this.cdr.detectChanges();
    }
  }

  volver() {
    this.router.navigate(['/menu-dueno']);
  }
}