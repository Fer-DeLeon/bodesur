import { vibrarError } from '../core/utils/vibracion';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Firestore, collection, addDoc } from '@angular/fire/firestore';
import { Component, OnInit, OnDestroy, ViewChild, ElementRef, ChangeDetectorRef } from '@angular/core';
import { SpinnerComponent } from '../core/spinner/spinner';

import { Auth, signOut } from '@angular/fire/auth';
import { vincularDispositivo } from '../core/utils/onesignal';

@Component({
  selector: 'app-cliente-noregistrado',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, SpinnerComponent],
  templateUrl: './clientes.html', 
  styleUrl: './clientes.css'      
})
export class ClienteNoRegistradoComponent implements OnDestroy {
  @ViewChild('videoElement') videoElement?: ElementRef<HTMLVideoElement>;

  formAnonimo: FormGroup;
  fotoResultado: { dataUrl?: string } | null = null; 
  guardando = false;
  errorGeneral: string | null = null;
  camaraActiva = false;
  private stream: MediaStream | null = null;

  constructor(
    private fb: FormBuilder,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private firestore: Firestore,
    private auth: Auth
  ) {
    this.formAnonimo = this.fb.group({
      nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(30), Validators.pattern(/^[a-zA-ZÀ-ÿñÑ\s]+$/)]]
    });
  }

  ngOnDestroy() {
    this.cerrarCamara();
  }

  volver() {
    this.router.navigate(['/inicio']);
  }

  // --- CÁMARA HTML5 (Igual que el cliente registrado) ---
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
      vibrarError();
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

  async confirmarIngreso() {
    this.formAnonimo.markAllAsTouched();
    
    if (this.formAnonimo.invalid || !this.fotoResultado?.dataUrl) {
      this.errorGeneral = 'Por favor ingresá tu nombre y sacate una foto.';
      vibrarError();
      this.cdr.detectChanges();
      return;
    }

    this.guardando = true;
    this.errorGeneral = null;
    this.cdr.detectChanges(); 

    try {
      // Si en este celular quedó abierta la sesión de otro usuario, la cerramos
      try { await signOut(this.auth); } catch { }

      const nombre = String(this.formAnonimo.value.nombre).trim();
      const datosCliente = {
        nombre,
        nombres: nombre,
        apellidos: '',
        foto: this.fotoResultado.dataUrl,
        fotoUrl: this.fotoResultado.dataUrl,
        tipo: 'anonimo',
        tipoCliente: 'anonimo',
        estadoMesa: 'sin_asignar',
        estadoAprobacion: 'aprobado' // Los anónimos no requieren aprobación
      };

      const refColeccion = collection(this.firestore, 'clientes');
      const docRef = await addDoc(refColeccion, datosCliente);

      localStorage.setItem('usuarioActivoId', docRef.id);
      localStorage.setItem('rolUsuario', 'anonimo');

      // Sin esto el cliente anónimo no recibe ninguna notificación
      await vincularDispositivo('clientes', docRef.id);
      
      this.formAnonimo.reset();
      this.fotoResultado = null;
      this.guardando = false;
      this.cdr.detectChanges();

      this.router.navigate(['/ingreso-local']);

    } catch (error: any) {
      this.errorGeneral = 'No se pudo completar el ingreso. Revisá tu conexión e intentá de nuevo.';
      vibrarError();
      this.guardando = false; 
      this.cdr.detectChanges();
    }
  }
}