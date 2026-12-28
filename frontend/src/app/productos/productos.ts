import { vibrarError } from '../core/utils/vibracion';
import { Component, OnInit, ViewChild, ElementRef, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Firestore, collection, addDoc } from '@angular/fire/firestore';
import { Router, ActivatedRoute } from '@angular/router';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { SpinnerComponent } from '../core/spinner/spinner';
import { comprimirImagen } from '../core/utils/imagen';

import { ConfirmacionService } from '../core/confirmacion/confirmacion.service';
@Component({
  selector: 'app-productos',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, SpinnerComponent],
  templateUrl: './productos.html',
  styleUrls: ['./productos.css']
})
export class ProductosComponent implements OnInit, OnDestroy {
  private confirmacion = inject(ConfirmacionService);
  @ViewChild('videoElement') videoElement!: ElementRef<HTMLVideoElement>;
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  productoForm: FormGroup;
  cargando: boolean = false;
  registroExitoso: boolean = false;
  errorGeneral: string | null = null;

  tipoArticulo: string = 'plato'; 
  tituloPantalla: string = 'AGREGAR PLATO';

  fotos: string[] = [];
  
  // Variables para la visualización ampliada de la foto
  fotoAmpliando: string | null = null;
  indiceFotoAmpliando: number | null = null;

  mostrarOpciones = false;
  camaraActiva = false;
  private stream: MediaStream | null = null;

  constructor(
    private fb: FormBuilder, 
    private firestore: Firestore, 
    private cdr: ChangeDetectorRef,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.productoForm = this.fb.group({
      nombre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(40)]],
      descripcion: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(150)]],
      categoria: ['plato', Validators.required], // Nuevo campo para diferenciar plato/postre
      tiempoElaboracion: ['', [Validators.required, Validators.pattern('^[1-9][0-9]{0,2}$')]], // de 1 a 999 minutos
      precio: ['', [Validators.required, Validators.pattern('^[1-9][0-9]{0,6}$')]]             // mayor a cero
    });
  }

  ngOnInit(): void {
    this.route.data.subscribe(data => {
      if (data['tipo'] === 'bebida') {
        this.tipoArticulo = 'bebida';
        this.tituloPantalla = 'AGREGAR BEBIDA';
        // Bebidas no necesitan elegir categoría
        this.productoForm.get('categoria')?.setValue('bebida');
      } else {
        this.tipoArticulo = 'plato';
        this.tituloPantalla = 'AGREGAR PLATO';
      }
    });
  }

  ngOnDestroy() {
    this.cerrarCamara();
  }

  volverAlMenu() {
    if (this.tipoArticulo === 'bebida') {
      this.router.navigate(['/menu-cantinero']);
    } else {
      this.router.navigate(['/menu-cocinero']);
    }
  }

  // --- CONTROL DE MENÚS Y CÁMARA ---
  abrirOpcionesFoto() {
    this.mostrarOpciones = true;
  }

  cerrarOpciones() {
    this.mostrarOpciones = false;
  }

  seleccionarGaleria() {
    this.cerrarOpciones();
    this.fileInput.nativeElement.click();
  }

  async cargarMultiplesFotos(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      const files = Array.from(input.files);
      
      for (let file of files) {
        if (!file.type.startsWith('image/')) {
          this.errorGeneral = 'Solo se pueden elegir imágenes.';
          vibrarError();
          this.cdr.detectChanges();
          continue;
        }

        if (this.fotos.length < 3) {
          const reader = new FileReader();
          // Convertimos onload a Promise para asegurar secuencia
          await new Promise<void>((resolve) => {
            reader.onload = async (e: any) => {
              try {
                // Se achica la imagen: tres fotos sin comprimir superan el límite de Firestore
                const comprimida = await comprimirImagen(e.target.result, 600, 0.75);
                if (this.fotos.length < 3) {
                  this.fotos.push(comprimida);
                  this.errorGeneral = null;
                }
              } catch {
                this.errorGeneral = 'No se pudo leer una de las imágenes.';
                vibrarError();
              }
              this.cdr.detectChanges();
              resolve();
            };
            reader.onerror = () => {
              this.errorGeneral = 'No se pudo leer una de las imágenes.';
              vibrarError();
              this.cdr.detectChanges();
              resolve();
            };
            reader.readAsDataURL(file);
          });
        }
      }
    }
    if (input) input.value = ''; 
  }

  abrirCamara() {
    this.cerrarOpciones();
    this.camaraActiva = true;
    this.cdr.detectChanges(); 
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .then(stream => {
        this.stream = stream;
        setTimeout(() => {
          if (this.videoElement && this.videoElement.nativeElement) {
            this.videoElement.nativeElement.srcObject = this.stream;
          }
        }, 50);
      })
      .catch(() => {
        this.errorGeneral = 'No se pudo acceder a la cámara.';
        vibrarError();
        this.camaraActiva = false;
        this.cdr.detectChanges();
      });
  }

  capturarFoto() {
    if (this.videoElement && this.videoElement.nativeElement && this.fotos.length < 3) {
      const video = this.videoElement.nativeElement;
      const canvas = document.createElement('canvas');
      const tamanoMaximo = 600;
      
      const ladoCorto = Math.min(video.videoWidth, video.videoHeight);
      const proporcion = tamanoMaximo / ladoCorto;
      
      canvas.width = ladoCorto * proporcion;
      canvas.height = ladoCorto * proporcion;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const xOffset = (video.videoWidth - ladoCorto) / 2;
        const yOffset = (video.videoHeight - ladoCorto) / 2;
        ctx.drawImage(video, xOffset, yOffset, ladoCorto, ladoCorto, 0, 0, canvas.width, canvas.height);
        this.fotos.push(canvas.toDataURL('image/jpeg', 0.8));
      }
    }
    
    // Si ya llegamos a 3 fotos, cerramos la cámara automáticamente
    if (this.fotos.length >= 3) {
      this.cerrarCamara();
    }
  }

  cerrarCamara() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop()); 
      this.stream = null;
    }
    this.camaraActiva = false;
    this.cdr.detectChanges();
  }

  // --- VISUALIZACIÓN DE FOTOS ---
  ampliarFoto(fotoUrl: string, index: number) {
    this.fotoAmpliando = fotoUrl;
    this.indiceFotoAmpliando = index;
  }

  cerrarFotoAmpliada() {
    this.fotoAmpliando = null;
    this.indiceFotoAmpliando = null;
  }

  async eliminarFotoAmpliada() {
    if (!(await this.confirmacion.preguntar('¿Querés eliminar esta foto?'))) return;
    if (this.indiceFotoAmpliando !== null) {
      this.fotos.splice(this.indiceFotoAmpliando, 1);
    }
    this.cerrarFotoAmpliada();
  }

  // --- GUARDADO ---
  async guardarProducto() {
    if (this.productoForm.invalid || this.fotos.length !== 3) {
      this.errorGeneral = 'Completá los campos y asegurate de adjuntar exactamente 3 imágenes.';
      await Haptics.impact({ style: ImpactStyle.Heavy });
      this.productoForm.markAllAsTouched();
      return;
    }
      
    this.errorGeneral = null;
    this.cargando = true;
    
    // Si el usuario eligió "postre" en el select, lo mandamos a la colección postres
    let nombreColeccion = 'productos';
    if (this.tipoArticulo === 'bebida') {
        nombreColeccion = 'bebidas';
    } else if (this.productoForm.value.categoria === 'postre') {
        nombreColeccion = 'postres';
    }
    
    const coleccionDestino = collection(this.firestore, nombreColeccion);
    
    const nuevoArticulo = {
      ...this.productoForm.value,
      precio: Number(this.productoForm.value.precio),
      tiempoElaboracion: Number(this.productoForm.value.tiempoElaboracion),
      fotosBase64: this.fotos,
      disponible: true
    };
    
    addDoc(coleccionDestino, nuevoArticulo)
      .then(() => {
        this.cargando = false;
        this.productoForm.reset();
        this.productoForm.get('categoria')?.setValue(this.tipoArticulo === 'bebida' ? 'bebida' : 'plato'); // Reset de categoría
        this.fotos = []; 
        
        this.registroExitoso = true;
        this.cdr.detectChanges();

        setTimeout(() => {
          this.registroExitoso = false;
          this.cdr.detectChanges();
        }, 4000);
      })
      .catch((error: any) => {
        this.errorGeneral = "Hubo un error de conexión. Intentá de nuevo.";
        vibrarError();
        this.cargando = false;
        this.cdr.detectChanges();
      });
  }
}