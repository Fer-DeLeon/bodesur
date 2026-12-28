import { vibrarError } from '../../../core/utils/vibracion';
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MesaService } from '../../../core/services/mesa.service';

@Component({
  selector: 'app-lista-espera',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './lista-espera.html',
  styleUrl: './lista-espera.css'
})
export class ListaEsperaComponent implements OnInit, OnDestroy {
  clientesEnEspera: any[] = [];
  mesasLibres: any[] = [];
  mesaSeleccionada: { [clienteId: string]: string } = {};
  mensajeError = '';

  private unsubClientes?: () => void;
  private unsubMesas?: () => void;

  constructor(private mesaService: MesaService) {}

  ngOnInit(): void {
    this.unsubClientes = this.mesaService.escucharClientesPendientes((clientes) => {
      this.clientesEnEspera = clientes;
    });
    this.unsubMesas = this.mesaService.escucharMesasLibres((mesas) => {
      this.mesasLibres = mesas;
    });
  }

  ngOnDestroy(): void {
    this.unsubClientes?.();
    this.unsubMesas?.();
  }

  async asignar(clienteId: string) {
    const mesaId = this.mesaSeleccionada[clienteId];
    if (!mesaId) {
      this.mensajeError = 'Elegí una mesa primero.';
      vibrarError();
      return;
    }
    try {
      await this.mesaService.asignarMesa(clienteId, mesaId);
      this.mensajeError = '';
    } catch (error: any) {
      this.mensajeError = error.message; 
      vibrarError();
    }
  }

  async quitarDeLista(clienteId: string) {
    await this.mesaService.quitarDeListaEspera(clienteId);
  }
}