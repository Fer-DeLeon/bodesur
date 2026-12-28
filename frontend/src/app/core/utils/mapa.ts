import * as L from 'leaflet';
import { Punto } from './delivery';

// Íconos propios (con HTML), así no dependemos de las imágenes de Leaflet
function icono(emoji: string, color: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="width:38px;height:38px;border-radius:50%;background:${color};border:3px solid #ffffff;
            display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 2px 6px rgba(0,0,0,.5)">${emoji}</div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19]
  });
}

export const ICONO_RESTAURANTE = icono('🍽️', '#59221d');
export const ICONO_CLIENTE = icono('🏠', '#c78b4f');

export function crearMapa(elemento: HTMLElement, centro: Punto, zoom = 14): L.Map {
  const mapa = L.map(elemento, { zoomControl: true, attributionControl: true }).setView([centro.lat, centro.lng], zoom);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap'
  }).addTo(mapa);
  // El contenedor a veces termina de medir después de crear el mapa
  setTimeout(() => mapa.invalidateSize(), 250);
  return mapa;
}

export { L };
