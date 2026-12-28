# 🍽️ Bodesur

App móvil para Android e iOS que gestiona un restaurante de punta a punta: desde que el cliente escanea el QR de la entrada hasta que paga y recibe la factura, pasando por la asignación de mesa, el pedido a cocina y barra, el chat con el mozo, las reservas y el delivery. Cada perfil (dueño, supervisor, metre, mozo, cocinero, cantinero, repartidor y cliente) tiene su propia vista.

Trabajo Final Integrador de la Tecnicatura Universitaria en Programación (UTN, Facultad Regional Avellaneda, 2026), desarrollado por un equipo de 4 personas.

![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?logo=firebase&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)

---

## Capturas

<table>
  <tr>
    <td align="center"><img src="capturas/pantalla-bienvenida.png" width="180" alt="Pantalla de bienvenida"><br>Bienvenida</td>
    <td align="center"><img src="capturas/menu.png" width="180" alt="Carta de productos"><br>Carta</td>
    <td align="center"><img src="capturas/carrito.png" width="180" alt="Carrito de pedido"><br>Carrito</td>
    <td align="center"><img src="capturas/chat.png" width="180" alt="Chat mozo y cliente"><br>Chat con el mozo</td>
  </tr>
  <tr>
    <td align="center"><img src="capturas/gestion-mesas.png" width="180" alt="Gestión y asignación de mesas"><br>Asignación de mesas</td>
    <td align="center"><img src="capturas/juegos1.png" width="180" alt="Juego con descuento"><br>Juegos con descuentos</td>
    <td align="center"><img src="capturas/encuestas1.png" width="180" alt="Estadísticas de encuestas"><br>Estadísticas</td>
    <td align="center"><img src="capturas/delivery-direccion.png" width="180" alt="Dirección de entrega en el mapa"><br>Delivery con mapa</td>
  </tr>
</table>

📸 **[Ver las 69 capturas de la app, organizadas por sección](docs/galeria.md)**

---

## Funcionalidades

**Cliente**
- Registro con lectura del QR del DNI, ingreso con Google o como cliente anónimo.
- Ingreso a la lista de espera escaneando el QR de la entrada, y a su mesa escaneando el QR de la mesa.
- Carta con fotos, carrito y seguimiento del estado del pedido.
- Chat en tiempo real con el mozo.
- Tres juegos que otorgan descuentos y encuestas de satisfacción con resultados en gráficos.
- Cuenta con propina (leyendo un QR) y descuentos, pago y factura en PDF.
- Reservas de mesa y pedidos a domicilio con la dirección marcada en un mapa.

**Personal del restaurante**
- **Dueño y supervisor:** aprobación de clientes nuevos con aviso automático por correo, altas de empleados, mesas y productos con fotos, y gestión de reservas.
- **Metre:** fila de espera y asignación de mesas.
- **Mozo:** confirmación de pedidos, chat con los clientes y cobro de las mesas.
- **Cocinero y cantinero:** pedidos de su sector, actualizados en tiempo real.
- **Repartidor:** listado de pedidos a domicilio.

**Uso del celular**
- Cámara para fotos de perfil y productos, y lector de códigos QR.
- Notificaciones push: pedido listo, cliente nuevo para aprobar, mesa que pide la cuenta.
- Navegación por gestos: inclinar o sacudir el celular, con el acelerómetro y el giroscopio.
- Vibración ante errores.

---

## Tecnologías

| Tecnología | Uso |
| --- | --- |
| **Angular 22** + **Tailwind CSS** | Interfaz |
| **Capacitor 8** | App nativa para Android e iOS: cámara, lector QR (ML Kit), sensores de movimiento, vibración y login con Google |
| **Firebase** | Firestore (base de datos en tiempo real), Authentication y Storage (fotos) |
| **OneSignal** | Notificaciones push |
| **EmailJS** | Correos automáticos de aprobación o rechazo de clientes |
| **Leaflet** | Mapa para elegir la dirección de entrega |
| **jsPDF** | Factura en PDF |
| **Chart.js** | Gráficos de las encuestas |

---

## Mi rol en el proyecto

Fui el **líder del equipo**: armé y mantuve el repositorio, organicé las tareas y los plazos, y coordiné las entregas.

Además, desarrollé:
- La maqueta base de UI/UX sobre la que trabajó todo el equipo.
- El flujo de aprobación de clientes.
- Los correos automáticos con EmailJS.
- Los gráficos estadísticos de las encuestas.

---

## Equipo

| Integrante | Módulos |
| --- | --- |
| **Fernando De León** (líder) | Repositorio, UI/UX base, aprobación de clientes, correos automáticos y gráficos estadísticos |
| **Fabián Di Bona** | Base de datos, altas de empleados, mesas y productos con fotos, y vistas de cocina y barra |
| **Patricio Capparelli** | Registro con QR del DNI, asignación de mesas, lista de espera por QR, juegos y descuentos |
| **Thomas Correa** | Carta, carrito, chat mozo-cliente, propinas por QR, cuenta, liberación de mesa y notificaciones push |

Este repositorio es una copia para portfolio. El desarrollo original se hizo en un repositorio privado del equipo.

---

## Cómo correrlo localmente

Requisitos: Node.js 20 o superior y un proyecto de Firebase. Para compilar la app: Android Studio (Android) o Xcode (iOS).

```bash
git clone https://github.com/Fer-DeLeon/bodesur.git
cd bodesur/frontend
npm install --legacy-peer-deps
```

1. Completá `src/environments/environment.ts` con la configuración de tu proyecto de Firebase.
2. Para las notificaciones push, reemplazá `TU_ONESIGNAL_REST_API_KEY` en `src/app/core/utils/push.ts` por la clave de tu app de OneSignal.
3. Levantá la versión web:

```bash
npm start            # http://localhost:4200
```

4. Para generar la app de Android:

```bash
npm run build
npx cap add android   # solo la primera vez
npx cap sync android
npx cap open android
```

---

## Autor del repositorio

**Fernando De León** — Técnico Universitario en Programación (UTN, Facultad Regional Avellaneda)
[LinkedIn](https://www.linkedin.com/in/fernando-nicolas-de-leon) · [GitHub](https://github.com/Fer-DeLeon)
