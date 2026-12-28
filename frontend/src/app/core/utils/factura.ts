import { COLORES, FUENTE_TEXTO, FUENTE_TITULOS, cajaDatos, escaparHtml } from './correo-plantilla';

export interface LineaFactura {
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  importe: number;
}

export interface DatosFactura {
  numero?: string;          // número de factura
  pedido?: string;          // número de pedido
  fecha: string;
  mesa: string;
  cliente: string;
  clienteEmail?: string;
  clienteDni?: string;
  direccion?: string;       // dirección de entrega (pedidos a domicilio)
  propinaTexto?: string;    // nivel de satisfacción elegido
  lineas: LineaFactura[];
  subtotal: number;
  descuentoPorc: number;
  descuento: number;
  propina: number;
  total: number;
}

// Datos fijos del restaurante que aparecen en la factura
export const RESTAURANTE = {
  nombre: 'BODESUR',
  razonSocial: 'Bodesur S.R.L.',
  direccion: 'Av. Corrientes 1234, C1043 CABA, Buenos Aires',
  telefono: '(011) 4321-5678',
  cuit: '30-71234567-8',
  iibb: '901-123456-7',
  inicioActividades: '01/03/2024',
  condicionIva: 'IVA Responsable Inscripto',
  puntoVenta: '0001'
};

export function armarFactura(pedido: any, cliente?: any): DatosFactura {
  const lineas: LineaFactura[] = (pedido.items || []).map((i: any) => ({
    nombre: i.producto?.nombre ?? '',
    cantidad: i.cantidad,
    precioUnitario: i.producto?.precio ?? 0,
    importe: (i.producto?.precio ?? 0) * i.cantidad
  }));
  const subtotal = lineas.reduce((acc, l) => acc + l.importe, 0);
  const descuentoPorc = pedido.descuento ?? 0;
  const descuento = Math.round(subtotal * descuentoPorc / 100);
  const propina = pedido.montoPropina ?? pedido.propina ?? 0;
  const ahora = new Date();
  const idPedido = String(pedido.id ?? '').substring(0, 8).toUpperCase();
  const fechaNumero = `${ahora.getFullYear()}${String(ahora.getMonth() + 1).padStart(2, '0')}${String(ahora.getDate()).padStart(2, '0')}`;
  void fechaNumero;
  return {
    // Punto de venta - número de comprobante (8 dígitos)
    numero: `${RESTAURANTE.puntoVenta}-${String(ahora.getTime()).slice(-8)}`,
    pedido: idPedido,
    fecha: ahora.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    mesa: String(pedido.numeroMesa ?? pedido.mesa ?? ''),
    cliente: cliente ? (`${cliente.nombres ?? cliente.nombre ?? ''} ${cliente.apellidos ?? ''}`.trim() || 'Consumidor final') : 'Consumidor final',
    clienteEmail: cliente?.email ?? cliente?.correo ?? '',
    clienteDni: String(cliente?.dni ?? cliente?.DNI ?? ''),
    direccion: pedido.direccion ?? '',
    propinaTexto: pedido.propinaElegida ?? '',
    lineas, subtotal, descuentoPorc, descuento, propina,
    total: subtotal - descuento + propina
  };
}

const $ = (n: number) => '$' + n.toLocaleString('es-AR');

// Bloque de la factura que va dentro del correo (la cabecera con logo la pone plantillaBodesur)
export function facturaHtml(f: DatosFactura): string {
  const celda = 'padding:9px 8px;border-bottom:1px solid #E6D6C2;font-size:14px';
  const filas = f.lineas.map((l, i) => `
    <tr style="background:${i % 2 ? '#FBF4EA' : '#FFFFFF'}">
      <td style="${celda}">${escaparHtml(l.nombre)}</td>
      <td style="${celda};text-align:center">${l.cantidad}</td>
      <td style="${celda};text-align:right">${$(l.precioUnitario)}</td>
      <td style="${celda};text-align:right;font-weight:bold">${$(l.importe)}</td>
    </tr>`).join('');
  const linea = (texto: string, valor: string, color = COLORES.texto) =>
    `<tr><td style="padding:3px 8px;font-size:14px;color:${COLORES.gris}">${texto}</td><td style="padding:3px 8px;font-size:15px;text-align:right;color:${color}">${valor}</td></tr>`;

  // Formato de factura real: emisor | letra | comprobante, y después el receptor
  const [pv, nro] = (f.numero ?? '').includes('-') ? (f.numero as string).split('-') : [RESTAURANTE.puntoVenta, f.numero ?? '-'];
  const chico = 'font-size:12px;line-height:1.5;color:#333';
  const esDelivery = f.mesa === 'Domicilio';
  const receptor: [string, string][] = [
    ['Cliente', f.cliente || 'Consumidor final'],
    ['Condición IVA', 'Consumidor final'],
    ...(f.clienteDni ? [['DNI', f.clienteDni] as [string, string]] : []),
    ['Pedido N°', f.pedido ?? '-'],
    esDelivery ? ['Entrega a domicilio', f.direccion || '-'] : ['Consumo en el salón', `Mesa ${f.mesa}`]
  ];
  return `
  <table style="width:100%;border-collapse:collapse;border:2px solid #222;font-family:Helvetica,Arial,sans-serif;background:#fff">
    <tr>
      <td style="width:46%;padding:10px 12px;vertical-align:top;border-right:1px solid #222">
        <div style="font-size:20px;font-weight:bold;letter-spacing:3px;color:#2B1D16">${RESTAURANTE.nombre}</div>
        <div style="${chico}">${RESTAURANTE.razonSocial}<br>${RESTAURANTE.direccion}<br>Tel.: ${RESTAURANTE.telefono}<br>${RESTAURANTE.condicionIva}</div>
      </td>
      <td style="width:8%;padding:0;vertical-align:top;text-align:center;border-right:1px solid #222">
        <div style="border-bottom:1px solid #222;padding:4px 0;font-size:26px;font-weight:bold">B</div>
        <div style="font-size:9px;padding:2px">COD. 006</div>
      </td>
      <td style="width:46%;padding:10px 12px;vertical-align:top">
        <div style="font-size:18px;font-weight:bold">FACTURA</div>
        <div style="${chico}">
          <strong>Punto de venta:</strong> ${escaparHtml(pv)} &nbsp; <strong>Comp. Nro:</strong> ${escaparHtml(nro)}<br>
          <strong>Fecha de emisión:</strong> ${escaparHtml(f.fecha)}<br>
          CUIT: ${RESTAURANTE.cuit}<br>Ingresos Brutos: ${RESTAURANTE.iibb}<br>Inicio de actividades: ${RESTAURANTE.inicioActividades}
        </div>
      </td>
    </tr>
  </table>
  <table style="width:100%;border-collapse:collapse;border:2px solid #222;border-top:none;font-family:Helvetica,Arial,sans-serif;background:#fff">
    ${receptor.map(([k, v]) => `<tr><td style="padding:4px 12px;font-size:13px;width:40%"><strong>${k}:</strong></td><td style="padding:4px 12px;font-size:13px">${escaparHtml(String(v))}</td></tr>`).join('')}
  </table>
  <table style="width:100%;border-collapse:collapse;font-family:${FUENTE_TEXTO};margin-top:6px">
    <tr style="background:${COLORES.oscuro};color:${COLORES.dorado}">
      <th style="padding:9px 8px;text-align:left;font-size:12px;letter-spacing:1px">PRODUCTO</th>
      <th style="padding:9px 8px;font-size:12px;letter-spacing:1px">CANT.</th>
      <th style="padding:9px 8px;text-align:right;font-size:12px;letter-spacing:1px">P. UNIT.</th>
      <th style="padding:9px 8px;text-align:right;font-size:12px;letter-spacing:1px">IMPORTE</th>
    </tr>${filas}
  </table>
  <table style="width:100%;border-collapse:collapse;margin-top:10px">
    ${linea('Subtotal', $(f.subtotal))}
    ${f.descuento > 0 ? linea(`Descuento por juegos (${f.descuentoPorc}%)`, '-' + $(f.descuento), COLORES.exito) : ''}
    ${f.propina > 0 ? linea('Propina', $(f.propina)) : ''}
  </table>
  <div style="margin-top:10px;background:${COLORES.oscuro};color:#ffffff;border-radius:8px;padding:12px 16px;text-align:right">
    <span style="font-size:13px;letter-spacing:2px;color:#CDBBA6">TOTAL</span>
    <span style="font-family:${FUENTE_TITULOS};font-size:28px;font-weight:bold;color:${COLORES.dorado};margin-left:12px">${$(f.total)}</span>
  </div>`;
}

// El cliente anónimo descarga la factura en PDF; el registrado la recibe por correo
export function esClienteAnonimo(cliente: any): boolean {
  if (!cliente) return false;
  return cliente.tipo === 'anonimo' || cliente.tipoCliente === 'anonimo';
}
