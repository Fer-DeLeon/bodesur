import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { DatosFactura, RESTAURANTE } from './factura';

const pesos = (n: number) => '$ ' + Number(n ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Colores de la marca (RGB)
const MARRON: [number, number, number] = [43, 29, 22];
const DORADO: [number, number, number] = [199, 139, 79];
const GRIS: [number, number, number] = [110, 100, 92];

// El logo original pesa ~250 KB: se achica a una imagen chica para que el PDF sea liviano
// (así entra como adjunto en el correo).
async function logoChico(): Promise<string | null> {
  try {
    const img = new Image();
    img.src = 'assets/Logo4.png';
    await img.decode();
    const lado = 160;
    const canvas = document.createElement('canvas');
    canvas.width = lado;
    canvas.height = lado;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, lado, lado);
    ctx.drawImage(img, 0, 0, lado, lado);
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    return null;
  }
}

// Arma el PDF de la factura (formato de factura real: emisor, tipo de comprobante, receptor, detalle y totales)
export async function crearPdfFactura(f: DatosFactura, pedidoId: string): Promise<jsPDF> {
  const pdf = new jsPDF({ compress: true });
  const ancho = pdf.internal.pageSize.getWidth();
  const margen = 12;
  const numero = f.numero ?? `${RESTAURANTE.puntoVenta}-${pedidoId.substring(0, 8).toUpperCase()}`;
  const [puntoVenta, comprobante] = numero.includes('-') ? numero.split('-') : [RESTAURANTE.puntoVenta, numero];
  const esDelivery = f.mesa === 'Domicilio';

  // ---------- Encabezado: emisor | letra | datos del comprobante ----------
  const altoEncabezado = 46;
  pdf.setDrawColor(...MARRON);
  pdf.setLineWidth(0.5);
  pdf.rect(margen, 10, ancho - margen * 2, altoEncabezado);
  pdf.line(ancho / 2, 10 + 14, ancho / 2, 10 + altoEncabezado);

  // Recuadro con la letra del comprobante
  pdf.setFillColor(255, 255, 255);
  pdf.rect(ancho / 2 - 9, 10, 18, 14, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(20);
  pdf.setTextColor(...MARRON);
  pdf.text('B', ancho / 2, 18.5, { align: 'center' });
  pdf.setFontSize(5.5);
  pdf.text('COD. 006', ancho / 2, 22.6, { align: 'center' });

  // Emisor (izquierda)
  const logo = await logoChico();
  if (logo) pdf.addImage(logo, 'JPEG', margen + 3, 13, 20, 20);
  pdf.setFontSize(18);
  pdf.text(RESTAURANTE.nombre, margen + 26, 21);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(...GRIS);
  pdf.text('Bodegón del Sur', margen + 26, 26);
  pdf.setTextColor(0, 0, 0);
  pdf.text(RESTAURANTE.razonSocial, margen + 3, 39);
  pdf.text(RESTAURANTE.direccion, margen + 3, 43.5);
  pdf.text(`Tel.: ${RESTAURANTE.telefono}`, margen + 3, 48);
  pdf.text(RESTAURANTE.condicionIva, margen + 3, 52.5);

  // Comprobante (derecha)
  const xDer = ancho / 2 + 6;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('FACTURA', xDer + 8, 19);
  pdf.setFontSize(9);
  pdf.text(`Punto de venta: ${puntoVenta}    Comp. Nro: ${comprobante}`, xDer, 30);
  pdf.text(`Fecha de emisión: ${f.fecha}`, xDer, 35.5);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.text(`CUIT: ${RESTAURANTE.cuit}`, xDer, 42);
  pdf.text(`Ingresos Brutos: ${RESTAURANTE.iibb}`, xDer, 46.5);
  pdf.text(`Inicio de actividades: ${RESTAURANTE.inicioActividades}`, xDer, 51);

  // ---------- Receptor ----------
  let y = 10 + altoEncabezado + 4;
  const filasCliente: [string, string][] = [
    ['Cliente', f.cliente || 'Consumidor final'],
    ['Condición frente al IVA', 'Consumidor final'],
  ];
  if (f.clienteDni) filasCliente.push(['DNI', f.clienteDni]);
  if (f.clienteEmail) filasCliente.push(['Correo', f.clienteEmail]);
  filasCliente.push(['Pedido número', f.pedido ?? pedidoId.substring(0, 8).toUpperCase()]);
  filasCliente.push(esDelivery
    ? ['Entrega a domicilio', f.direccion || '-']
    : ['Consumo en el salón', `Mesa ${f.mesa}`]);

  const altoCliente = 6 + Math.ceil(filasCliente.length / 2) * 6;
  pdf.rect(margen, y, ancho - margen * 2, altoCliente);
  pdf.setFontSize(8.5);
  filasCliente.forEach(([k, v], i) => {
    const col = i % 2;
    const fila = Math.floor(i / 2);
    const x = margen + 3 + col * ((ancho - margen * 2) / 2);
    const yy = y + 6 + fila * 6;
    pdf.setFont('helvetica', 'bold');
    pdf.text(`${k}:`, x, yy);
    const anchoEtiqueta = pdf.getTextWidth(`${k}: `) + 1;   // medido con la letra en negrita
    pdf.setFont('helvetica', 'normal');
    const anchoMax = (ancho - margen * 2) / 2 - 6 - anchoEtiqueta;
    const valor = pdf.splitTextToSize(String(v), anchoMax)[0];
    pdf.text(valor, x + anchoEtiqueta, yy);
  });
  y += altoCliente + 5;

  // ---------- Detalle ----------
  autoTable(pdf, {
    startY: y,
    margin: { left: margen, right: margen },
    head: [['Cant.', 'Descripción', 'Precio unit.', 'Importe']],
    body: f.lineas.map(l => [String(l.cantidad), l.nombre, pesos(l.precioUnitario), pesos(l.importe)]),
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2.2, lineColor: [210, 200, 190] },
    headStyles: { fillColor: MARRON, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [251, 244, 234] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 16 },
      2: { halign: 'right', cellWidth: 32 },
      3: { halign: 'right', cellWidth: 32 }
    }
  });
  y = ((pdf as any).lastAutoTable?.finalY || y) + 6;

  // ---------- Totales ----------
  const xEtiqueta = ancho - margen - 80;
  const xValor = ancho - margen - 3;
  const filaTotal = (texto: string, valor: string, color: [number, number, number] = [0, 0, 0]) => {
    pdf.setTextColor(...color);
    pdf.text(texto, xEtiqueta, y);
    pdf.text(valor, xValor, y, { align: 'right' });
    y += 6;
  };
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  filaTotal('Subtotal', pesos(f.subtotal));
  if (f.descuento > 0) filaTotal(`Descuento por juegos (${f.descuentoPorc}%)`, '- ' + pesos(f.descuento), [46, 125, 50]);
  filaTotal(`Propina${f.propinaTexto ? ' (' + f.propinaTexto + ')' : ''}`, pesos(f.propina));
  pdf.setTextColor(0, 0, 0);

  y += 1;
  pdf.setFillColor(...MARRON);
  pdf.rect(xEtiqueta - 4, y - 5, ancho - margen - xEtiqueta + 4, 12, 'F');
  pdf.setTextColor(...DORADO);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text('TOTAL', xEtiqueta, y + 3);
  pdf.text(pesos(f.total), xValor, y + 3, { align: 'right' });
  y += 16;

  // ---------- Pie ----------
  pdf.setTextColor(...GRIS);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.text('Precios finales con IVA incluido (Ley 27.743 - Régimen de Transparencia Fiscal al Consumidor).', margen, y);
  y += 5;
  pdf.text('Comprobante emitido por la aplicación Bodesur. Documento no válido como factura fiscal (trabajo práctico).', margen, y);
  y += 9;
  pdf.setTextColor(...MARRON);
  pdf.setFont('helvetica', 'bolditalic');
  pdf.setFontSize(11);
  pdf.text('¡Gracias por elegirnos! Te esperamos pronto.', ancho / 2, y, { align: 'center' });

  return pdf;
}

export function nombreArchivoFactura(f: DatosFactura, pedidoId: string): string {
  const num = (f.numero ?? pedidoId.substring(0, 6)).replace(/[^0-9A-Za-z-]/g, '');
  return `Factura_Bodesur_${num}.pdf`;
}

// Base64 (sin el encabezado "data:...") para mandarlo como adjunto por correo
export async function facturaPdfBase64(f: DatosFactura, pedidoId: string): Promise<string> {
  const pdf = await crearPdfFactura(f, pedidoId);
  return pdf.output('datauristring').split(',')[1];
}

// En el celular guarda el archivo y abre el diálogo para guardarlo o compartirlo.
// En la computadora lo descarga directamente.
// Devuelve false si la persona cerró el diálogo sin elegir nada.
export async function descargarPdf(pdf: jsPDF, nombreArchivo: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    pdf.save(nombreArchivo);
    return true;
  }
  const datos = pdf.output('datauristring').split(',')[1];
  // Copia en la carpeta Documentos del celular (si el sistema lo permite)
  try {
    await Filesystem.writeFile({ path: nombreArchivo, data: datos, directory: Directory.Documents });
  } catch (e) {
    console.warn('No se pudo guardar en Documentos, se usa el diálogo para compartir', e);
  }
  const archivo = await Filesystem.writeFile({
    path: nombreArchivo,
    data: datos,
    directory: Directory.Cache
  });
  try {
    await Share.share({
      title: 'Factura Bodesur',
      url: archivo.uri,
      dialogTitle: 'Guardar o compartir la factura'
    });
    return true;
  } catch (error: any) {
    if (String(error?.message ?? '').toLowerCase().includes('cancel')) return false;
    throw error;
  }
}

export async function descargarFactura(f: DatosFactura, pedidoId: string): Promise<boolean> {
  const pdf = await crearPdfFactura(f, pedidoId);
  return descargarPdf(pdf, nombreArchivoFactura(f, pedidoId));
}
