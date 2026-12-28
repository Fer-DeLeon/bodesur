import { vibrarError } from '../core/utils/vibracion';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { SpinnerService } from '../core/spinner/spinner.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms'; 
import { Router } from '@angular/router';
import { Firestore, collection, addDoc, doc, updateDoc, getDoc } from '@angular/fire/firestore';
import { getAuth } from 'firebase/auth';
import { ClienteService } from '../core/services/cliente.service';

@Component({
  selector: 'app-encuestas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './encuestas.html',
  styleUrls: ['./encuestas.css']
})
export class EncuestaComponent implements OnInit {
  paso: number = 1;
  guardando: boolean = false;
  errorGeneral: string | null = null;
  
  // Guardamos el ID del pedido activo para vincularlo a la encuesta
  pedidoActivoId: string | null = null;

  respuestas = {
    comida: 3, 
    atencion: '', 
    demora: 0 
  };

  estrellas = [1, 2, 3, 4, 5];

  constructor(
    private router: Router, 
    private firestore: Firestore,
    private clienteService: ClienteService,
    private spinner: SpinnerService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    // Cuando carga la encuesta, recuperamos de LocalStorage el ID del pedido activo 
    // que setearemos en estado-pedido antes de enviarlo acá.
    this.pedidoActivoId = localStorage.getItem('pedidoActivoIdParaEncuesta');

    // Una sola encuesta por estadía: si ya la completó, no puede volver a entrar
    if (this.pedidoActivoId) {
      try {
        const snap = await this.spinner.envolver(getDoc(doc(this.firestore, 'pedidos', this.pedidoActivoId)));
        if (snap.exists() && snap.data()['encuestaCompletada'] === true) {
          this.router.navigate(['/resultados-encuestas']);
        }
      } catch (e) {
        console.error('No se pudo verificar la encuesta', e);
      }
    } else {
      this.router.navigate(['/estado-pedido']);
    }
  }

  siguientePaso() {
    if (this.paso === 2 && !this.respuestas.atencion) {
      this.errorGeneral = 'Por favor, seleccioná una opción.';
      vibrarError();
      return;
    }
    this.errorGeneral = null;
    this.paso++;
  }

  pasoAnterior() {
    this.errorGeneral = null;
    this.paso--;
  }

  calificarDemora(valor: number) {
    this.respuestas.demora = valor;
  }

  volver() {
    this.router.navigate(['/estado-pedido']);
  }

  async terminarEncuesta() {
    if (this.respuestas.demora === 0) {
      this.errorGeneral = 'Por favor, calificá con estrellas antes de terminar.';
      vibrarError();
      return;
    }

    this.guardando = true;
    this.errorGeneral = null;
    const fin = this.spinner.mostrar();

    try {
      // 1. Guardamos la encuesta
      const coleccionEncuestas = collection(this.firestore, 'encuestas');
      const datosParaGuardar = {
        ...this.respuestas,
        fecha: new Date().toISOString()
      };
      await addDoc(coleccionEncuestas, datosParaGuardar);
      
      // 2. Marcamos el pedido activo actual como "encuestaCompletada"
      if (this.pedidoActivoId) {
        await updateDoc(doc(this.firestore, 'pedidos', this.pedidoActivoId), {
          encuestaCompletada: true
        });
      }
      
      fin();
      this.guardando = false;
      this.router.navigate(['/estado-pedido']); 
      
    } catch (error) {
      console.error('Error al guardar la encuesta:', error);
      fin();
      this.errorGeneral = 'Hubo un error al guardar. Intentá de nuevo.';
      vibrarError();
      this.guardando = false;
      this.cdr.detectChanges();
    }
  }
}