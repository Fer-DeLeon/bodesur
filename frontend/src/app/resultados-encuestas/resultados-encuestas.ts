import { Component, OnInit, ChangeDetectorRef, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Firestore, collection, getDocs } from '@angular/fire/firestore';
import Chart from 'chart.js/auto';
import { Location } from '@angular/common';
import { SpinnerService } from '../core/spinner/spinner.service';
import { vibrarError } from '../core/utils/vibracion';

@Component({
  selector: 'app-resultados-encuestas',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './resultados-encuestas.html',
  styleUrls: ['./resultados-encuestas.css']
})
export class ResultadosEncuestasComponent implements OnInit {
  cargando: boolean = true;
  paso: number = 1; 
  errorGeneral: string | null = null;
  
  chartBarras: any;
  chartTorta: any;
  chartAnillo: any;

  constructor(
    private firestore: Firestore, 
    private router: Router, 
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private location: Location,
    private spinner: SpinnerService
  ) {}

  ngOnInit() {
    this.cargarDatos();
  }

  async cargarDatos() {
    const fin = this.spinner.mostrar();
    try {
      const querySnapshot = await getDocs(collection(this.firestore, 'encuestas'));
      
      const conteoComida = [0, 0, 0, 0, 0];
      const conteoAtencion = { 'Excelente': 0, 'Muy buena': 1, 'Buena': 2, 'Regular': 3, 'Mala': 4 };
      const conteoAtencionArray = [0, 0, 0, 0, 0];
      const conteoDemora = [0, 0, 0, 0, 0];

      querySnapshot.forEach((doc) => {
        const datos = doc.data();

        if (datos['comida'] >= 1 && datos['comida'] <= 5) {
          conteoComida[datos['comida'] - 1]++;
        }

        const indiceAtencion = conteoAtencion[datos['atencion'] as keyof typeof conteoAtencion];
        if (indiceAtencion !== undefined) {
          conteoAtencionArray[indiceAtencion]++;
        }

        if (datos['demora'] >= 1 && datos['demora'] <= 5) {
          conteoDemora[datos['demora'] - 1]++;
        }
      });

      fin();
      this.ngZone.run(() => {
        this.cargando = false;
        this.cdr.detectChanges(); 
        
        setTimeout(() => {
          this.dibujarGraficos(conteoComida, conteoAtencionArray, conteoDemora);
        }, 50);
      });

    } catch (error) {
      console.error("Error al obtener las encuestas:", error);
      fin();
      this.ngZone.run(() => {
        this.errorGeneral = 'No se pudieron cargar los resultados de las encuestas.';
        vibrarError();
        this.cargando = false;
        this.cdr.detectChanges();
      });
    }
  }

  dibujarGraficos(comida: number[], atencion: number[], demora: number[]) {
    // GRÁFICO 1: BARRAS
    this.chartBarras = new Chart('canvasComida', {
      type: 'bar',
      data: {
        labels: [['1', '(Malo)'], '2', '3', '4', ['5', '(Excelente)']],
        datasets: [{ 
          data: comida, 
          label: 'Votos', 
          backgroundColor: '#c78b4f',
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 14 } } },
          x: { ticks: { maxRotation: 0, minRotation: 0, font: { size: 14 } } }
        }
      }
    });

    // GRÁFICO 2: TORTA
    this.chartTorta = new Chart('canvasAtencion', {
      type: 'pie',
      data: {
        labels: ['Excelente', 'Muy buena', 'Buena', 'Regular', 'Mala'],
        datasets: [{ data: atencion, backgroundColor: ['#2ecc71', '#3498db', '#f1c40f', '#e67e22', '#e74c3c'] }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { 
            position: 'right',
            labels: { 
              boxWidth: 20, 
              padding: 15, 
              font: { size: 15, weight: 'bold' } 
            }
          }
        }
      }
    });

    // GRÁFICO 3: ANILLO
    this.chartAnillo = new Chart('canvasDemora', {
      type: 'doughnut',
      data: {
        labels: ['1 Estrella', '2 Estrellas', '3 Estrellas', '4 Estrellas', '5 Estrellas'],
        datasets: [{ data: demora, backgroundColor: ['#e74c3c', '#e67e22', '#f1c40f', '#3498db', '#2ecc71'] }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { 
            position: 'right',
            labels: { 
              boxWidth: 20, 
              padding: 15, 
              font: { size: 15, weight: 'bold' } 
            }
          }
        }
      }
    });
  }

  siguientePaso() {
    if (this.paso < 3) this.paso++;
  }

  pasoAnterior() {
    if (this.paso > 1) this.paso--;
  }

  volver() {
    this.location.back();
  }
}