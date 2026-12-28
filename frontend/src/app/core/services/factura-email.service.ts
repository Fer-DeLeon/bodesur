import { Injectable } from '@angular/core';
import emailjs from '@emailjs/browser';
import { DatosFactura, facturaHtml } from '../utils/factura';
import { plantillaBodesur } from '../utils/correo-plantilla';
import { EMAILJS } from './correo.service';

// Factura por correo: solo para clientes registrados
// (al terminar la compra en el local y cuando se cierra un pedido a domicilio).
//
// Los adjuntos de EmailJS son solo para planes pagos, así que la factura va completa
// dentro del correo, con formato de factura real (emisor, letra, número, receptor, detalle y totales).
// El PDF se descarga desde la aplicación (pantalla de la factura).
@Injectable({ providedIn: 'root' })
export class FacturaEmailService {
  async enviar(email: string, factura: DatosFactura, _pedidoId = ''): Promise<void> {
    const esDelivery = factura.mesa === 'Domicilio';
    const asunto = esDelivery
      ? `Tu factura N° ${factura.numero} - Pedido a domicilio`
      : `Tu factura N° ${factura.numero} - Mesa ${factura.mesa}`;
    const intro = esDelivery
      ? '¡Tu pedido a domicilio fue entregado! Esperamos que lo disfrutes.'
      : 'Gracias por visitarnos. Esperamos que hayas disfrutado de la velada.';

    await emailjs.send(EMAILJS.SERVICE_ID, EMAILJS.TEMPLATE_ID, {
      to_email: email,
      to_name: factura.cliente,
      subject: asunto,
      factura_html: plantillaBodesur({
        estilo: 'factura',
        nombre: factura.cliente,
        titulo: esDelivery ? 'Factura de tu pedido a domicilio' : 'Factura de tu consumo',
        cuerpoHtml:
          `<p style="margin:0 0 12px">${intro} Te dejamos tu factura.</p>` +
          facturaHtml(factura) +
          `<p style="margin:14px 0 0;font-size:13px;color:#555">También podés descargarla en PDF desde la aplicación.</p>`,
        cierre: '¡Gracias por elegirnos! Te esperamos pronto.'
      })
    }, EMAILJS.PUBLIC_KEY);
  }
}
