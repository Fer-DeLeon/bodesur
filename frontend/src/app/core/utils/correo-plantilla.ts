// Plantilla visual común para todos los correos automáticos de Bodesur
// (reservas, delivery y facturas). Todo el estilo va "inline" porque
// Gmail, Outlook, etc. ignoran las hojas de estilo externas.

// URL PÚBLICA del logo (alojado en postimg, el mismo que ya usaban en EmailJS).
// Los clientes de correo no pueden ver "assets/...", la imagen tiene que estar en internet.
export const LOGO_URL = 'https://i.postimg.cc/K8Hx5cwB/Logo4.png';

// Paleta y tipografías de la marca (las mismas del correo de bienvenida)
export const COLORES = {
  fondo: '#EADBC8',      // beige del correo de bienvenida
  tarjeta: '#FFF8EE',
  oscuro: '#2B1D16',     // marrón del logo
  vino: '#6B1F2A',
  dorado: '#F1C40F',     // franja amarilla "Muchas gracias por elegirnos"
  texto: '#1F1A17',
  gris: '#7A6A5C',
  exito: '#2E7D32',
  rechazo: '#B23A3A'
};

export const FUENTE_TITULOS = `'Playfair Display', Georgia, 'Times New Roman', serif`;
export const FUENTE_TEXTO = `'Trebuchet MS', 'Segoe UI', Tahoma, Verdana, sans-serif`;

export type TonoCorreo = 'exito' | 'rechazo' | 'info';

export const escaparHtml = (s: unknown) =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const colorTono = (t: TonoCorreo) => t === 'exito' ? COLORES.exito : t === 'rechazo' ? COLORES.rechazo : COLORES.vino;
const etiquetaTono = (t: TonoCorreo) => t === 'exito' ? 'CONFIRMADO' : t === 'rechazo' ? 'NO CONFIRMADO' : 'BODESUR';

// Cada tipo de correo tiene su propio diseño (fuente, estructura y colores), como pide la corrección.
export type EstiloCorreo = 'bienvenida' | 'formal' | 'invitacion' | 'aviso' | 'delivery' | 'factura';

export interface OpcionesCorreo {
  nombre: string;
  titulo: string;
  cuerpoHtml: string;
  tono?: TonoCorreo;
  cierre?: string;       // frase final
  estilo?: EstiloCorreo; // si no se indica, se elige según el tono
}

const pieAutomatico = (fondo: string, color: string, fuente: string) => `
    <div style="background:${fondo};color:${color};font-family:${fuente};font-size:11px;text-align:center;padding:12px">
      Este es un correo automático, por favor no lo respondas. · Bodesur · Av. Corrientes 1234, Buenos Aires
    </div>`;

const logo = (tam: number, borde: string) =>
  `<img src="${LOGO_URL}" alt="Bodesur" width="${tam}" height="${tam}" style="display:inline-block;width:${tam}px;height:${tam}px;border-radius:50%;border:3px solid ${borde};background:#ffffff;vertical-align:middle">`;

// 1) Bienvenida: el diseño clásico de la marca (beige, cabecera centrada y franja amarilla)
function estiloBienvenida(o: OpcionesCorreo, color: string, etiqueta: string): string {
  return `
<div style="background:${COLORES.fondo};padding:28px 12px;font-family:${FUENTE_TEXTO};color:${COLORES.texto}">
  <div style="max-width:560px;margin:0 auto;background:${COLORES.tarjeta};border-radius:14px;overflow:hidden;box-shadow:0 4px 14px rgba(43,29,22,.18)">
    <div style="background:${COLORES.oscuro};padding:22px 16px 18px;text-align:center">
      ${logo(96, '#ffffff')}
      <div style="font-family:${FUENTE_TITULOS};font-size:28px;letter-spacing:6px;color:${COLORES.dorado};margin-top:10px;font-weight:bold">BODESUR</div>
      <div style="font-size:12px;letter-spacing:2px;color:#E8D9C4;margin-top:2px">AV. CORRIENTES 1234 · BUENOS AIRES</div>
    </div>
    <div style="height:6px;background:${color}"></div>
    <div style="padding:26px 30px 8px">
      <span style="display:inline-block;font-size:11px;font-weight:bold;letter-spacing:2px;color:#ffffff;background:${color};padding:4px 10px;border-radius:20px">${etiqueta}</span>
      <h1 style="font-family:${FUENTE_TITULOS};font-size:26px;line-height:1.25;color:${color};margin:14px 0 6px">${escaparHtml(o.titulo)}</h1>
      <p style="font-size:19px;font-weight:bold;margin:16px 0 10px">Hola ${escaparHtml(o.nombre || 'cliente')}.</p>
      <div style="font-size:16px;line-height:1.6">${o.cuerpoHtml}</div>
    </div>
    <div style="padding:14px 30px 26px">
      <span style="display:inline-block;background:${COLORES.dorado};color:#000;font-weight:bold;font-size:16px;padding:8px 12px">${escaparHtml(o.cierre ?? 'Muchas gracias por elegirnos.')}</span>
      <p style="font-family:${FUENTE_TITULOS};font-style:italic;font-size:15px;color:${COLORES.gris};margin:16px 0 0">El equipo de Bodesur</p>
    </div>
    ${pieAutomatico(COLORES.oscuro, '#CDBBA6', FUENTE_TEXTO)}
  </div>
</div>`;
}

// 2) Formal: carta sobria en serif, logo a la izquierda y firma de la administración
function estiloFormal(o: OpcionesCorreo): string {
  const serif = `Georgia, 'Times New Roman', serif`;
  return `
<div style="background:#F1F1F1;padding:28px 12px;font-family:${serif};color:#222">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #D6D6D6">
    <table style="width:100%;border-collapse:collapse"><tr>
      <td style="padding:18px 24px;width:70px">${logo(60, '#555555')}</td>
      <td style="padding:18px 24px 18px 0;text-align:right;font-family:${serif}">
        <div style="font-size:22px;letter-spacing:4px;color:#333">BODESUR</div>
        <div style="font-size:11px;color:#777;letter-spacing:1px">ADMINISTRACIÓN</div>
      </td>
    </tr></table>
    <div style="border-top:3px double #999;margin:0 24px"></div>
    <div style="padding:22px 28px 6px;font-size:16px;line-height:1.7">
      <p style="margin:0 0 4px;color:#777;font-size:13px">Asunto: ${escaparHtml(o.titulo)}</p>
      <p style="margin:14px 0">Estimado/a ${escaparHtml(o.nombre || 'cliente')}:</p>
      <div>${o.cuerpoHtml}</div>
    </div>
    <div style="padding:6px 28px 26px;font-size:16px">
      <p style="margin:12px 0 2px">${escaparHtml(o.cierre ?? 'Saludos cordiales.')}</p>
      <p style="margin:0;font-style:italic;color:#555">Administración de Bodesur</p>
    </div>
    ${pieAutomatico('#E4E4E4', '#666', serif)}
  </div>
</div>`;
}

// 3) Invitación: reserva confirmada, estilo tarjeta de invitación en verde
function estiloInvitacion(o: OpcionesCorreo): string {
  const verde = '#1E5631';
  const fuente = `Verdana, Geneva, Tahoma, sans-serif`;
  return `
<div style="background:#E8F0E3;padding:28px 12px;font-family:${fuente};color:#1d2b1f">
  <div style="max-width:560px;margin:0 auto;background:#FFFDF6;border-radius:6px;overflow:hidden;border:2px solid ${verde}">
    <div style="background:${verde};padding:20px 16px;text-align:center;color:#ffffff">
      <div style="font-size:12px;letter-spacing:5px">✦ RESERVA ✦</div>
      <div style="font-family:'Brush Script MT', 'Segoe Script', cursive;font-size:40px;margin-top:4px">¡Te esperamos!</div>
    </div>
    <div style="padding:24px 28px 8px;text-align:center">
      ${logo(70, verde)}
      <h1 style="font-size:20px;color:${verde};margin:12px 0 4px">${escaparHtml(o.titulo)}</h1>
      <p style="font-size:17px;margin:10px 0">¡Hola, ${escaparHtml(o.nombre || 'cliente')}!</p>
    </div>
    <div style="margin:0 24px;padding:16px 18px;border:2px dashed ${verde};border-radius:10px;font-size:15px;line-height:1.6">
      ${o.cuerpoHtml}
    </div>
    <div style="padding:18px 28px 24px;text-align:center">
      <div style="font-size:16px;font-weight:bold;color:${verde}">${escaparHtml(o.cierre ?? '¡Nos vemos pronto!')}</div>
      <div style="font-size:13px;color:#5b6b5d;margin-top:6px">Recordá llegar a horario: la mesa se guarda 45 minutos.</div>
    </div>
    ${pieAutomatico(verde, '#D8E8D2', fuente)}
  </div>
</div>`;
}

// 4) Aviso: reserva rechazada, banda color vino con el logo a la izquierda
function estiloAviso(o: OpcionesCorreo): string {
  const vino = '#6B1F2A';
  const titulos = `'Palatino Linotype', Palatino, 'Book Antiqua', serif`;
  const texto = `Arial, Helvetica, sans-serif`;
  return `
<div style="background:#F6ECEC;padding:28px 12px;font-family:${texto};color:#2a1a1c">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:0 0 12px 12px;overflow:hidden;border-top:8px solid ${vino}">
    <table style="width:100%;border-collapse:collapse;background:#FBF4F4"><tr>
      <td style="padding:16px 18px;width:64px">${logo(56, vino)}</td>
      <td style="padding:16px 18px 16px 0">
        <div style="font-family:${titulos};font-size:13px;letter-spacing:3px;color:${vino}">BODESUR · RESERVAS</div>
        <div style="font-family:${titulos};font-size:22px;font-weight:bold;color:${vino};margin-top:2px">${escaparHtml(o.titulo)}</div>
      </td>
    </tr></table>
    <div style="padding:20px 26px 6px;font-size:15px;line-height:1.65">
      <p style="font-size:17px;margin:0 0 12px">${escaparHtml(o.nombre || 'Cliente')}, gracias por elegirnos.</p>
      ${o.cuerpoHtml}
    </div>
    <div style="padding:8px 26px 24px">
      <p style="font-family:${titulos};font-size:16px;font-style:italic;color:${vino};margin:10px 0 0">${escaparHtml(o.cierre ?? 'Esperamos verte en otra ocasión.')}</p>
    </div>
    ${pieAutomatico(vino, '#F0D9DC', texto)}
  </div>
</div>`;
}

// 5) Delivery: estilo moderno, color terracota, bordes redondeados
function estiloDelivery(o: OpcionesCorreo): string {
  const naranja = '#C2571A';
  const fuente = `'Segoe UI', Roboto, Arial, sans-serif`;
  return `
<div style="background:#FFF1E6;padding:28px 12px;font-family:${fuente};color:#2d1b10">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:22px;overflow:hidden;box-shadow:0 6px 18px rgba(194,87,26,.25)">
    <div style="background:${naranja};padding:18px 22px;color:#ffffff">
      <table style="width:100%;border-collapse:collapse"><tr>
        <td style="font-size:34px;width:46px">🛵</td>
        <td>
          <div style="font-size:12px;letter-spacing:3px;opacity:.9">BODESUR DELIVERY</div>
          <div style="font-size:21px;font-weight:bold">${escaparHtml(o.titulo)}</div>
        </td>
        <td style="text-align:right">${logo(48, '#ffffff')}</td>
      </tr></table>
    </div>
    <div style="padding:22px 24px 8px;font-size:15px;line-height:1.6">
      <p style="display:inline-block;background:#FFE3CF;color:${naranja};font-weight:bold;border-radius:20px;padding:6px 14px;margin:0 0 12px">Hola, ${escaparHtml(o.nombre || 'cliente')} 👋</p>
      ${o.cuerpoHtml}
    </div>
    <div style="padding:6px 24px 24px">
      <div style="background:${naranja};color:#fff;border-radius:14px;padding:12px 16px;text-align:center;font-weight:bold">${escaparHtml(o.cierre ?? '¡Gracias por pedir en Bodesur!')}</div>
    </div>
    ${pieAutomatico('#2d1b10', '#E9C9B3', fuente)}
  </div>
</div>`;
}

// 6) Factura: estilo comprobante, blanco y negro, letra tipo ticket
function estiloFactura(o: OpcionesCorreo): string {
  const mono = `'Courier New', Courier, monospace`;
  const sans = `Helvetica, Arial, sans-serif`;
  return `
<div style="background:#EDEDED;padding:28px 12px;font-family:${sans};color:#111">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-top:6px solid #111;border-bottom:2px dashed #999">
    <div style="padding:20px 24px;text-align:center;border-bottom:1px dashed #BBB">
      ${logo(64, '#111111')}
      <div style="font-family:${mono};font-size:22px;font-weight:bold;letter-spacing:6px;margin-top:8px">BODESUR</div>
      <div style="font-family:${mono};font-size:12px;color:#555">COMPROBANTE ELECTRÓNICO · CUIT 30-71234567-8</div>
    </div>
    <div style="padding:20px 26px 8px;font-size:15px;line-height:1.6">
      <div style="font-family:${mono};font-size:13px;color:#555;margin-bottom:6px">${escaparHtml(o.titulo).toUpperCase()}</div>
      <p style="font-size:17px;margin:0 0 12px">Hola ${escaparHtml(o.nombre || 'cliente')},</p>
      ${o.cuerpoHtml}
    </div>
    <div style="padding:8px 26px 22px;font-family:${mono};font-size:14px;text-align:center">
      ********************************<br>${escaparHtml(o.cierre ?? '¡Gracias por elegirnos!')}<br>********************************
    </div>
    ${pieAutomatico('#111111', '#BBBBBB', sans)}
  </div>
</div>`;
}

// Arma el correo completo con el diseño que corresponde a cada tipo de correo.
export function plantillaBodesur(o: OpcionesCorreo): string {
  const tono = o.tono ?? 'info';
  const estilo: EstiloCorreo = o.estilo ?? (tono === 'exito' ? 'bienvenida' : tono === 'rechazo' ? 'formal' : 'bienvenida');
  switch (estilo) {
    case 'formal': return estiloFormal(o);
    case 'invitacion': return estiloInvitacion(o);
    case 'aviso': return estiloAviso(o);
    case 'delivery': return estiloDelivery(o);
    case 'factura': return estiloFactura(o);
    default: return estiloBienvenida(o, colorTono(tono), etiquetaTono(tono));
  }
}

// Recuadro con datos en dos columnas (día, mesa, personas, etc.)
export function cajaDatos(filas: [string, string | number][]): string {
  const tr = filas.map(([k, v]) => `
    <tr>
      <td style="padding:8px 12px;font-size:13px;letter-spacing:1px;text-transform:uppercase;color:${COLORES.gris};border-bottom:1px solid #E6D6C2">${escaparHtml(k)}</td>
      <td style="padding:8px 12px;font-size:16px;font-weight:bold;text-align:right;border-bottom:1px solid #E6D6C2">${escaparHtml(v)}</td>
    </tr>`).join('');
  return `<table style="width:100%;border-collapse:collapse;background:#ffffff;border:1px solid #E6D6C2;border-radius:8px;margin:14px 0">${tr}</table>`;
}

// Recuadro destacado con el motivo de un rechazo
export function cajaMotivo(motivo: string): string {
  return `
  <div style="background:#FBEAEA;border-left:5px solid ${COLORES.rechazo};padding:12px 16px;margin:14px 0;border-radius:4px">
    <div style="font-size:12px;letter-spacing:2px;font-weight:bold;color:${COLORES.rechazo}">MOTIVO</div>
    <div style="font-family:${FUENTE_TITULOS};font-size:18px;font-style:italic;margin-top:4px">“${escaparHtml(motivo)}”</div>
  </div>`;
}
