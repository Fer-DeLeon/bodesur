# Nombre del Grupo: BatallaNaval-2026

Responsabilidades del Equipo:
1. De León Fernando. Módulos a desarrollar: 
- Creación y mantenimiento del repositorio: creación el 23 de Agosto. Mantenimiento continuo durante todo el trabajo. 
- Maquetado de UI/UX base: realizado para el 30 de Agosto. 
- Flujo de aprobación de clientes: realizado para el 5 de Septiembre.
- Correos automáticos 
- Gráficos estadísticos: Estadísticas para que los clientes puedan desarrollar realizado para el 6 de Septiembre.

Fecha de inicio: 24/08/2026
Fecha de finalización: 13/09/2026

2. Di Bona, Fabián
Módulos a desarrollar: Arquitectura de base de datos, ABM de empleados, mesas y productos (con validación total y carga de fotos), vistas de sectores Cocina y Bar con listados de pedidos asíncronos.
Fecha de inicio: 24/08/2026
Fecha de finalización: 13/09/2026

3. Capparelli, Patricio.
Módulos a desarrollar: Registro de clientes con lectura QR de DNI, asignación de mesas por el Metre, lista de espera mediante QR, lógica de los tres minijuegos y aplicación de descuentos.
Fecha de inicio: 24/08/2026
Fecha de finalización: 13/09/2026

4. Correa, Thomas.
Módulos a desarrollar: Menú dinámico de cliente, carrito de pedidos, chat en tiempo real Mozo-Cliente, lectura de QR de propinas, cálculo de cuenta, liberación de mesa y notificaciones push.
Fecha de inicio: 24/08/2026
Fecha de finalización: 13/09/2026
----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

**Arquitectura de Base de Datos y Backend**
El proyecto utiliza Firebase (Firestore Database y Storage) como base de datos NoSQL en la nube.
Colecciones Inicializadas:
* `empleados`: Perfiles de staff (dueño, supervisor, metre, mozo, cocinero, cantinero).
* `clientes`: Usuarios registrados en el sistema.
* `productos`: Platos y bebidas con sus respectivos precios y tiempos de elaboración.
* `mesas`: Configuración física del restaurante, capacidades y estados de disponibilidad.

**🔧 Instrucciones de Instalación y Conexión para el Equipo**
Para levantar el entorno local sin errores de compilación, sigan estos pasos exactos:
1. Naveguen a la subcarpeta del proyecto: `cd frontend`
2. Instalen las dependencias obligatorias de Firebase y hardware: 
   `npm install firebase @angular/fire @capacitor/core --legacy-peer-deps`
3. Asegúrense de contar con las credenciales activas en `src/environments/environment.ts`. La conexión ya está inyectada globalmente en `app.config.ts`.
4. Levanten el servidor con `ng serve`.

**Rutas de prueba ABM:**
* `/clientes`
* `/empleados`
* `/productos`
* `/mesas`

---

# 🖼️ Galería de imágenes del proyecto

Todas las imágenes asociadas al proyecto: íconos, logos, pantallas de presentación, formularios y listados. Hacé clic en una imagen para verla en tamaño completo.

## 📑 Índice

1. [Íconos, logos y splash](#íconos-logos-y-splash) (11)
   - [Logo principal](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Logo.jpeg)
   - [Logo (variante 3)](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Logo3.png)
   - [Logo de barra y correos](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Logo4.png)
   - [Logo circular](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/LogoCircular.png)
   - [Favicon (web)](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/favicon.ico)
   - [Ícono Android](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png)
   - [Ícono Android redondo](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png)
   - [Ícono Android (primer plano)](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png)
   - [Ícono iOS](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png)
   - [Splash Android](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/android/app/src/main/res/drawable/splash.png)
   - [Splash iOS](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png)
2. [Imágenes usadas dentro de la app](#imágenes-usadas-dentro-de-la-app) (10)
   - [Perfil Dueño](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Dueno.jpg)
   - [Perfil Supervisor](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Supervisor.jpg)
   - [Perfil Metre](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Metre.jpg)
   - [Perfil Mozo](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Mozo.jpg)
   - [Perfil Cocinero](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Cocinero.jpg)
   - [Perfil Cantinero](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Cantinero.jpg)
   - [Botón Menú](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Menu.jpg)
   - [Botón Juegos](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Juegos.jpg)
   - [Botón Leer QR](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/LeerQr.jpg)
   - [Botón Encuesta](https://github.com/Fer-DeLeon/BatallaNaval-2026/blob/develop/frontend/public/assets/Encuesta.avif)
3. [Pantallas de presentación e ingreso](#pantallas-de-presentación-e-ingreso) (5)
   - [Pantalla de bienvenida](capturas/pantalla-bienvenida.png)
   - [Inicio de sesión](capturas/ingreso.png)
   - [Formulario de registro](capturas/registrarse.png)
   - [Ingreso de cliente registrado](capturas/cliente-registrado.png)
   - [Ingreso de cliente anónimo](capturas/cliente-no-registrado.png)
4. [Clientes, lista de espera y mesas](#clientes-lista-de-espera-y-mesas) (5)
   - [Listado de clientes por aprobar](capturas/clientes-por-aprobar.png)
   - [Cliente en lista de espera](capturas/cliente-en-espera.png)
   - [Listado de la fila de espera (Metre)](capturas/fila-espera.png)
   - [Gestión y asignación de mesas](capturas/gestion-mesas.png)
   - [Cliente ubicado en su mesa](capturas/cliente-en-mesa.png)
5. [Menús por perfil](#menús-por-perfil) (7)
   - [Menú del Dueño](capturas/menu-dueno.png)
   - [Menú de empleado](capturas/menu-empleado.png)
   - [Menú del Metre](capturas/menu-metre.png)
   - [Menú del Mozo](capturas/menu-mozo.png)
   - [Menú del Cocinero](capturas/menu-cocinero.png)
   - [Menú del Cantinero](capturas/menu-cantinero.png)
   - [Menú del Repartidor](capturas/menu-repartidor.png)
6. [Altas (formularios)](#altas-formularios) (4)
   - [Alta de empleado](capturas/nuevo-empleado.png)
   - [Alta de mesa](capturas/agregar-mesa.png)
   - [Alta de plato](capturas/agregar-plato.png)
   - [Alta de bebida](capturas/agregar-bebida.png)
7. [Carta, pedidos y chat](#carta-pedidos-y-chat) (10)
   - [Carta de productos](capturas/menu.png)
   - [Carrito de pedido](capturas/carrito.png)
   - [Estado del pedido (1)](capturas/espera-pedido.png)
   - [Estado del pedido (2)](capturas/espera-pedido2.png)
   - [Estado del pedido (3)](capturas/espera-pedido3.png)
   - [Nuevos pedidos (Mozo)](capturas/nuevos-pedidos.png)
   - [Listado de pedidos pendientes](capturas/pedidos-pendientes.png)
   - [Pedidos de cocina](capturas/pedidos-cocina.png)
   - [Pedidos de barra](capturas/pedidos-barra.png)
   - [Chat Mozo - Cliente](capturas/chat.png)
8. [Juegos](#juegos) (3)
   - [Juego 1](capturas/juegos1.png)
   - [Juego 2](capturas/juegos2.png)
   - [Juego 3](capturas/juegos3.png)
9. [Encuestas y estadísticas](#encuestas-y-estadísticas) (6)
   - [Encuesta (1)](capturas/hacer-encuesta.png)
   - [Encuesta (2)](capturas/hacer-encuesta2.png)
   - [Encuesta (3)](capturas/hacer-encuesta3.png)
   - [Gráfico de barras](capturas/encuestas1.png)
   - [Gráfico de torta](capturas/encuestas2.png)
   - [Gráfico de anillo](capturas/encuestas3.png)
10. [Cuenta, pago y factura](#cuenta-pago-y-factura) (7)
   - [Pedir la cuenta](capturas/pedir-cuenta.png)
   - [Detalle de la cuenta](capturas/cuenta.png)
   - [Cuenta con propina y descuento](capturas/cuenta2.png)
   - [Esperando confirmación del pago](capturas/espera-confirmacion-pago.png)
   - [Cobro de mesas](capturas/cobrar-mesas.png)
   - [Notificaciones de pago](capturas/notificaciones-pago.png)
   - [Factura](capturas/factura.png)
11. [Reservas](#reservas) (2)
   - [Formulario de reserva](capturas/reserva-mesa.png)
   - [Listado de reservas pendientes](capturas/reservas-pendientes.png)
12. [Pedidos a domicilio](#pedidos-a-domicilio) (3)
   - [Elección de dirección en el mapa](capturas/delivery-direccion.png)
   - [Confirmar pedido a domicilio](capturas/confirmar-pedido-a-domicilio.png)
   - [Listado de pedidos a domicilio](capturas/pedidos-a-domicilio.png)

**Total: 73 imágenes.**

## Íconos, logos y splash

Imágenes de identidad de la marca e íconos de la aplicación.

<table>
  <tr>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Logo.jpeg"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Logo.jpeg" width="160" alt="Logo principal"></a><br><sub>Logo principal</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Logo3.png"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Logo3.png" width="160" alt="Logo (variante 3)"></a><br><sub>Logo (variante 3)</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Logo4.png"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Logo4.png" width="160" alt="Logo de barra y correos"></a><br><sub>Logo de barra y correos</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/LogoCircular.png"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/LogoCircular.png" width="160" alt="Logo circular"></a><br><sub>Logo circular</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/favicon.ico"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/favicon.ico" width="160" alt="Favicon (web)"></a><br><sub>Favicon (web)</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png" width="160" alt="Ícono Android"></a><br><sub>Ícono Android</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png" width="160" alt="Ícono Android redondo"></a><br><sub>Ícono Android redondo</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png" width="160" alt="Ícono Android (primer plano)"></a><br><sub>Ícono Android (primer plano)</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png" width="160" alt="Ícono iOS"></a><br><sub>Ícono iOS</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/android/app/src/main/res/drawable/splash.png"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/android/app/src/main/res/drawable/splash.png" width="160" alt="Splash Android"></a><br><sub>Splash Android</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png" width="160" alt="Splash iOS"></a><br><sub>Splash iOS</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Imágenes usadas dentro de la app

Fotos de los perfiles y de los botones de acceso.

<table>
  <tr>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Dueno.jpg"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Dueno.jpg" width="160" alt="Perfil Dueño"></a><br><sub>Perfil Dueño</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Supervisor.jpg"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Supervisor.jpg" width="160" alt="Perfil Supervisor"></a><br><sub>Perfil Supervisor</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Metre.jpg"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Metre.jpg" width="160" alt="Perfil Metre"></a><br><sub>Perfil Metre</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Mozo.jpg"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Mozo.jpg" width="160" alt="Perfil Mozo"></a><br><sub>Perfil Mozo</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Cocinero.jpg"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Cocinero.jpg" width="160" alt="Perfil Cocinero"></a><br><sub>Perfil Cocinero</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Cantinero.jpg"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Cantinero.jpg" width="160" alt="Perfil Cantinero"></a><br><sub>Perfil Cantinero</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Menu.jpg"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Menu.jpg" width="160" alt="Botón Menú"></a><br><sub>Botón Menú</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Juegos.jpg"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Juegos.jpg" width="160" alt="Botón Juegos"></a><br><sub>Botón Juegos</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/LeerQr.jpg"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/LeerQr.jpg" width="160" alt="Botón Leer QR"></a><br><sub>Botón Leer QR</sub></td>
    <td align="center" width="25%"><a href="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Encuesta.avif"><img src="https://github.com/Fer-DeLeon/BatallaNaval-2026/raw/develop/frontend/public/assets/Encuesta.avif" width="160" alt="Botón Encuesta"></a><br><sub>Botón Encuesta</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Pantallas de presentación e ingreso

Bienvenida, inicio de sesión y registro.

<table>
  <tr>
    <td align="center" width="25%"><a href="capturas/pantalla-bienvenida.png"><img src="capturas/pantalla-bienvenida.png" width="160" alt="Pantalla de bienvenida"></a><br><sub>Pantalla de bienvenida</sub></td>
    <td align="center" width="25%"><a href="capturas/ingreso.png"><img src="capturas/ingreso.png" width="160" alt="Inicio de sesión"></a><br><sub>Inicio de sesión</sub></td>
    <td align="center" width="25%"><a href="capturas/registrarse.png"><img src="capturas/registrarse.png" width="160" alt="Formulario de registro"></a><br><sub>Formulario de registro</sub></td>
    <td align="center" width="25%"><a href="capturas/cliente-registrado.png"><img src="capturas/cliente-registrado.png" width="160" alt="Ingreso de cliente registrado"></a><br><sub>Ingreso de cliente registrado</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="capturas/cliente-no-registrado.png"><img src="capturas/cliente-no-registrado.png" width="160" alt="Ingreso de cliente anónimo"></a><br><sub>Ingreso de cliente anónimo</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Clientes, lista de espera y mesas

Aprobación de clientes, fila de espera y asignación de mesa.

<table>
  <tr>
    <td align="center" width="25%"><a href="capturas/clientes-por-aprobar.png"><img src="capturas/clientes-por-aprobar.png" width="160" alt="Listado de clientes por aprobar"></a><br><sub>Listado de clientes por aprobar</sub></td>
    <td align="center" width="25%"><a href="capturas/cliente-en-espera.png"><img src="capturas/cliente-en-espera.png" width="160" alt="Cliente en lista de espera"></a><br><sub>Cliente en lista de espera</sub></td>
    <td align="center" width="25%"><a href="capturas/fila-espera.png"><img src="capturas/fila-espera.png" width="160" alt="Listado de la fila de espera (Metre)"></a><br><sub>Listado de la fila de espera (Metre)</sub></td>
    <td align="center" width="25%"><a href="capturas/gestion-mesas.png"><img src="capturas/gestion-mesas.png" width="160" alt="Gestión y asignación de mesas"></a><br><sub>Gestión y asignación de mesas</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="capturas/cliente-en-mesa.png"><img src="capturas/cliente-en-mesa.png" width="160" alt="Cliente ubicado en su mesa"></a><br><sub>Cliente ubicado en su mesa</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Menús por perfil

Pantalla principal de cada tipo de usuario.

<table>
  <tr>
    <td align="center" width="25%"><a href="capturas/menu-dueno.png"><img src="capturas/menu-dueno.png" width="160" alt="Menú del Dueño"></a><br><sub>Menú del Dueño</sub></td>
    <td align="center" width="25%"><a href="capturas/menu-empleado.png"><img src="capturas/menu-empleado.png" width="160" alt="Menú de empleado"></a><br><sub>Menú de empleado</sub></td>
    <td align="center" width="25%"><a href="capturas/menu-metre.png"><img src="capturas/menu-metre.png" width="160" alt="Menú del Metre"></a><br><sub>Menú del Metre</sub></td>
    <td align="center" width="25%"><a href="capturas/menu-mozo.png"><img src="capturas/menu-mozo.png" width="160" alt="Menú del Mozo"></a><br><sub>Menú del Mozo</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="capturas/menu-cocinero.png"><img src="capturas/menu-cocinero.png" width="160" alt="Menú del Cocinero"></a><br><sub>Menú del Cocinero</sub></td>
    <td align="center" width="25%"><a href="capturas/menu-cantinero.png"><img src="capturas/menu-cantinero.png" width="160" alt="Menú del Cantinero"></a><br><sub>Menú del Cantinero</sub></td>
    <td align="center" width="25%"><a href="capturas/menu-repartidor.png"><img src="capturas/menu-repartidor.png" width="160" alt="Menú del Repartidor"></a><br><sub>Menú del Repartidor</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Altas (formularios)

Formularios de alta de empleados, mesas y productos.

<table>
  <tr>
    <td align="center" width="25%"><a href="capturas/nuevo-empleado.png"><img src="capturas/nuevo-empleado.png" width="160" alt="Alta de empleado"></a><br><sub>Alta de empleado</sub></td>
    <td align="center" width="25%"><a href="capturas/agregar-mesa.png"><img src="capturas/agregar-mesa.png" width="160" alt="Alta de mesa"></a><br><sub>Alta de mesa</sub></td>
    <td align="center" width="25%"><a href="capturas/agregar-plato.png"><img src="capturas/agregar-plato.png" width="160" alt="Alta de plato"></a><br><sub>Alta de plato</sub></td>
    <td align="center" width="25%"><a href="capturas/agregar-bebida.png"><img src="capturas/agregar-bebida.png" width="160" alt="Alta de bebida"></a><br><sub>Alta de bebida</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Carta, pedidos y chat

Menú de productos, carrito, seguimiento de pedidos y sectores.

<table>
  <tr>
    <td align="center" width="25%"><a href="capturas/menu.png"><img src="capturas/menu.png" width="160" alt="Carta de productos"></a><br><sub>Carta de productos</sub></td>
    <td align="center" width="25%"><a href="capturas/carrito.png"><img src="capturas/carrito.png" width="160" alt="Carrito de pedido"></a><br><sub>Carrito de pedido</sub></td>
    <td align="center" width="25%"><a href="capturas/espera-pedido.png"><img src="capturas/espera-pedido.png" width="160" alt="Estado del pedido (1)"></a><br><sub>Estado del pedido (1)</sub></td>
    <td align="center" width="25%"><a href="capturas/espera-pedido2.png"><img src="capturas/espera-pedido2.png" width="160" alt="Estado del pedido (2)"></a><br><sub>Estado del pedido (2)</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="capturas/espera-pedido3.png"><img src="capturas/espera-pedido3.png" width="160" alt="Estado del pedido (3)"></a><br><sub>Estado del pedido (3)</sub></td>
    <td align="center" width="25%"><a href="capturas/nuevos-pedidos.png"><img src="capturas/nuevos-pedidos.png" width="160" alt="Nuevos pedidos (Mozo)"></a><br><sub>Nuevos pedidos (Mozo)</sub></td>
    <td align="center" width="25%"><a href="capturas/pedidos-pendientes.png"><img src="capturas/pedidos-pendientes.png" width="160" alt="Listado de pedidos pendientes"></a><br><sub>Listado de pedidos pendientes</sub></td>
    <td align="center" width="25%"><a href="capturas/pedidos-cocina.png"><img src="capturas/pedidos-cocina.png" width="160" alt="Pedidos de cocina"></a><br><sub>Pedidos de cocina</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="capturas/pedidos-barra.png"><img src="capturas/pedidos-barra.png" width="160" alt="Pedidos de barra"></a><br><sub>Pedidos de barra</sub></td>
    <td align="center" width="25%"><a href="capturas/chat.png"><img src="capturas/chat.png" width="160" alt="Chat Mozo - Cliente"></a><br><sub>Chat Mozo - Cliente</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Juegos

Minijuegos con descuento.

<table>
  <tr>
    <td align="center" width="25%"><a href="capturas/juegos1.png"><img src="capturas/juegos1.png" width="160" alt="Juego 1"></a><br><sub>Juego 1</sub></td>
    <td align="center" width="25%"><a href="capturas/juegos2.png"><img src="capturas/juegos2.png" width="160" alt="Juego 2"></a><br><sub>Juego 2</sub></td>
    <td align="center" width="25%"><a href="capturas/juegos3.png"><img src="capturas/juegos3.png" width="160" alt="Juego 3"></a><br><sub>Juego 3</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Encuestas y estadísticas

Encuesta de satisfacción y gráficos de resultados.

<table>
  <tr>
    <td align="center" width="25%"><a href="capturas/hacer-encuesta.png"><img src="capturas/hacer-encuesta.png" width="160" alt="Encuesta (1)"></a><br><sub>Encuesta (1)</sub></td>
    <td align="center" width="25%"><a href="capturas/hacer-encuesta2.png"><img src="capturas/hacer-encuesta2.png" width="160" alt="Encuesta (2)"></a><br><sub>Encuesta (2)</sub></td>
    <td align="center" width="25%"><a href="capturas/hacer-encuesta3.png"><img src="capturas/hacer-encuesta3.png" width="160" alt="Encuesta (3)"></a><br><sub>Encuesta (3)</sub></td>
    <td align="center" width="25%"><a href="capturas/encuestas1.png"><img src="capturas/encuestas1.png" width="160" alt="Gráfico de barras"></a><br><sub>Gráfico de barras</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="capturas/encuestas2.png"><img src="capturas/encuestas2.png" width="160" alt="Gráfico de torta"></a><br><sub>Gráfico de torta</sub></td>
    <td align="center" width="25%"><a href="capturas/encuestas3.png"><img src="capturas/encuestas3.png" width="160" alt="Gráfico de anillo"></a><br><sub>Gráfico de anillo</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Cuenta, pago y factura

Pedido de cuenta, cobro y factura.

<table>
  <tr>
    <td align="center" width="25%"><a href="capturas/pedir-cuenta.png"><img src="capturas/pedir-cuenta.png" width="160" alt="Pedir la cuenta"></a><br><sub>Pedir la cuenta</sub></td>
    <td align="center" width="25%"><a href="capturas/cuenta.png"><img src="capturas/cuenta.png" width="160" alt="Detalle de la cuenta"></a><br><sub>Detalle de la cuenta</sub></td>
    <td align="center" width="25%"><a href="capturas/cuenta2.png"><img src="capturas/cuenta2.png" width="160" alt="Cuenta con propina y descuento"></a><br><sub>Cuenta con propina y descuento</sub></td>
    <td align="center" width="25%"><a href="capturas/espera-confirmacion-pago.png"><img src="capturas/espera-confirmacion-pago.png" width="160" alt="Esperando confirmación del pago"></a><br><sub>Esperando confirmación del pago</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="capturas/cobrar-mesas.png"><img src="capturas/cobrar-mesas.png" width="160" alt="Cobro de mesas"></a><br><sub>Cobro de mesas</sub></td>
    <td align="center" width="25%"><a href="capturas/notificaciones-pago.png"><img src="capturas/notificaciones-pago.png" width="160" alt="Notificaciones de pago"></a><br><sub>Notificaciones de pago</sub></td>
    <td align="center" width="25%"><a href="capturas/factura.png"><img src="capturas/factura.png" width="160" alt="Factura"></a><br><sub>Factura</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Reservas

Reserva de mesa y gestión de reservas.

<table>
  <tr>
    <td align="center" width="25%"><a href="capturas/reserva-mesa.png"><img src="capturas/reserva-mesa.png" width="160" alt="Formulario de reserva"></a><br><sub>Formulario de reserva</sub></td>
    <td align="center" width="25%"><a href="capturas/reservas-pendientes.png"><img src="capturas/reservas-pendientes.png" width="160" alt="Listado de reservas pendientes"></a><br><sub>Listado de reservas pendientes</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

## Pedidos a domicilio

Delivery: dirección, confirmación y listado.

<table>
  <tr>
    <td align="center" width="25%"><a href="capturas/delivery-direccion.png"><img src="capturas/delivery-direccion.png" width="160" alt="Elección de dirección en el mapa"></a><br><sub>Elección de dirección en el mapa</sub></td>
    <td align="center" width="25%"><a href="capturas/confirmar-pedido-a-domicilio.png"><img src="capturas/confirmar-pedido-a-domicilio.png" width="160" alt="Confirmar pedido a domicilio"></a><br><sub>Confirmar pedido a domicilio</sub></td>
    <td align="center" width="25%"><a href="capturas/pedidos-a-domicilio.png"><img src="capturas/pedidos-a-domicilio.png" width="160" alt="Listado de pedidos a domicilio"></a><br><sub>Listado de pedidos a domicilio</sub></td>
  </tr>
</table>

<p align="right"><a href="#-índice">⬆ Volver al índice</a></p>

