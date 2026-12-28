// Utilidades del pedido a domicilio (puntos 27 a 30).
// Mapas: OpenStreetMap (Leaflet). Búsqueda de direcciones: Nominatim. Rutas: OSRM.
// Son servicios gratuitos y no necesitan clave.

export interface Punto { lat: number; lng: number; }

// Ubicación del restaurante (Av. Corrientes 1234, Buenos Aires)
export const RESTAURANTE: Punto & { direccion: string } = {
  lat: -34.6037,
  lng: -58.3830,
  direccion: 'Av. Corrientes 1234, Buenos Aires'
};

export interface DatosEntrega extends Punto {
  direccion: string;
  referencia: string;
}

const CLAVE_ENTREGA = 'deliveryEnCurso';

export function guardarEntrega(datos: DatosEntrega) {
  localStorage.setItem(CLAVE_ENTREGA, JSON.stringify(datos));
}

export function leerEntrega(): DatosEntrega | null {
  try {
    const t = localStorage.getItem(CLAVE_ENTREGA);
    return t ? JSON.parse(t) : null;
  } catch {
    return null;
  }
}

export function borrarEntrega() {
  localStorage.removeItem(CLAVE_ENTREGA);
}

// Estados del pedido a domicilio que todavía están "en curso"
export const ESTADOS_DELIVERY_ACTIVOS = [
  'delivery_pendiente', 'pendiente', 'en preparacion', 'listo', 'en_camino',
  'entregado', 'recibido', 'cuenta_pedida', 'pagando'
];

export function textoEstadoDelivery(estado: string): string {
  return ({
    delivery_pendiente: 'Esperando confirmación del local',
    delivery_rechazado: 'Rechazado',
    pendiente: 'Confirmado, en cocina',
    'en preparacion': 'En preparación',
    listo: 'Listo, esperando al repartidor',
    en_camino: 'En camino',
    entregado: 'Entregado',
    recibido: 'Recibido',
    cuenta_pedida: 'Pago pendiente',
    pagando: 'Pago enviado',
    pagado: 'Pagado'
  } as Record<string, string>)[estado] ?? estado;
}

// Texto -> coordenadas
export async function buscarDireccion(texto: string): Promise<DatosEntrega | null> {
  const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&accept-language=es&q='
    + encodeURIComponent(texto);
  const r = await fetch(url, { headers: { 'Accept': 'application/json' } });
  if (!r.ok) throw new Error('busqueda');
  const datos = await r.json();
  if (!Array.isArray(datos) || datos.length === 0) return null;
  return {
    lat: Number(datos[0].lat),
    lng: Number(datos[0].lon),
    direccion: acortarDireccion(datos[0].display_name),
    referencia: ''
  };
}

// Coordenadas -> texto
export async function direccionDe(p: Punto): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=es&lat=${p.lat}&lon=${p.lng}`;
    const r = await fetch(url, { headers: { 'Accept': 'application/json' } });
    const datos = await r.json();
    if (datos?.address) {
      const a = datos.address;
      const calle = [a.road, a.house_number].filter(Boolean).join(' ');
      const zona = a.suburb || a.neighbourhood || a.city_district || a.town || a.city || '';
      const texto = [calle, zona].filter(Boolean).join(', ');
      if (texto) return texto;
    }
    return datos?.display_name ? acortarDireccion(datos.display_name) : `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
  } catch {
    return `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
  }
}

function acortarDireccion(nombre: string): string {
  return String(nombre).split(',').slice(0, 3).join(',').trim();
}

// Distancia en línea recta (km)
export function distanciaKm(a: Punto, b: Punto): number {
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export interface Ruta {
  minutos: number;
  km: number;
  puntos: [number, number][]; // [lat, lng] para dibujar en el mapa
  aproximada: boolean;        // true si no se pudo calcular la ruta real
}

// Ruta en moto/auto desde el restaurante hasta el cliente
export async function calcularRuta(origen: Punto, destino: Punto): Promise<Ruta> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origen.lng},${origen.lat};${destino.lng},${destino.lat}?overview=full&geometries=geojson`;
    const r = await fetch(url);
    const datos = await r.json();
    const ruta = datos?.routes?.[0];
    if (!ruta) throw new Error('sin ruta');
    return {
      minutos: Math.max(1, Math.round(ruta.duration / 60)),
      km: Math.round(ruta.distance / 100) / 10,
      puntos: ruta.geometry.coordinates.map((c: number[]) => [c[1], c[0]] as [number, number]),
      aproximada: false
    };
  } catch {
    // Sin conexión con el servicio de rutas: estimamos a 25 km/h por la ciudad
    const km = distanciaKm(origen, destino) * 1.3;
    return {
      minutos: Math.max(5, Math.round(km / 25 * 60)),
      km: Math.round(km * 10) / 10,
      puntos: [[origen.lat, origen.lng], [destino.lat, destino.lng]],
      aproximada: true
    };
  }
}

export function enlaceGoogleMaps(destino: Punto): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${destino.lat},${destino.lng}&travelmode=driving`;
}
