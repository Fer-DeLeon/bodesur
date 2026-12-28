import { Injectable } from '@angular/core';
import emailjs from '@emailjs/browser';
import { EstiloCorreo, TonoCorreo, escaparHtml as esc, plantillaBodesur } from '../utils/correo-plantilla';

// Datos de la cuenta de EmailJS para los correos de reservas, delivery y facturas.
// La plantilla de EmailJS tiene que tener:
//   - Asunto:   {{subject}}
//   - To Email: {{to_email}}
//   - Contenido (en modo código):  {{{factura_html}}}   <- TRES llaves, así EmailJS no escapa el HTML
// Es la misma cuenta que ya usaban para aprobar/rechazar clientes.
// TEMPLATE_ID es la plantilla de bienvenida, convertida en plantilla general (ver instrucciones).
export const EMAILJS = {
  SERVICE_ID: 'service_kdp6tjw',
  TEMPLATE_ID: 'template_71e78yo',
  PUBLIC_KEY: 'qhzoR0vUgXd_j992r'
};

// Correos automáticos: alta de clientes, reservas y delivery.
@Injectable({ providedIn: 'root' })
export class CorreoService {
  async enviar(
    email: string | null | undefined,
    nombre: string,
    asunto: string,
    cuerpoHtml: string,
    tono: TonoCorreo = 'info',
    cierre?: string,
    estilo?: EstiloCorreo   // diseño del correo (cada tipo de correo tiene el suyo)
  ): Promise<void> {
    if (!email) return;
    await emailjs.send(EMAILJS.SERVICE_ID, EMAILJS.TEMPLATE_ID, {
      to_email: email,
      to_name: nombre,
      subject: `${asunto} · BODESUR`,
      factura_html: plantillaBodesur({ nombre, titulo: asunto, cuerpoHtml, tono, cierre, estilo })
    }, EMAILJS.PUBLIC_KEY);
  }
}

export function escaparHtml(s: string): string {
  return esc(s);
}
