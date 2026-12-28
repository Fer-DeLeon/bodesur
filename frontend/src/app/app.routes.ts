import { Routes } from '@angular/router';
import { JuegosComponent } from './features/juegos/juegos';
import { MesasComponent } from './mesas/mesas';
import { ClienteNoRegistradoComponent } from './clientes/clientes';
import { AltaEmpleadosComponent } from './empleados/alta-empleados';
import { ProductosComponent } from './productos/productos';
import { MenuComponent} from './menu/menu';
import { CarritoComponent } from './carrito-component/carrito-component';
import { Propina} from './propina/propina';
import { ClientesAprobarComponent } from './features/clientes-aprobar/clientes-aprobar';
import { ClienteEnMesaComponent } from './features/cliente-en-mesa/cliente-en-mesa';
import { MenuDuenoComponent } from './features/menu-dueno/menu-dueno';
import { SeleccionEmpleadoComponent } from './features/seleccion-empleado/seleccion-empleado';
import { MenuCocineroComponent } from './features/menu-cocinero/menu-cocinero';
import { MenuCantineroComponent } from './features/menu-cantinero/menu-cantinero';
import { MenuMetreComponent } from './features/menu-metre/menu-metre';
import { MenuMozoComponent } from './features/menu-mozo/menu-mozo';
import { EncuestaComponent } from './encuestas/encuestas';
import { ResultadosEncuestasComponent } from './resultados-encuestas/resultados-encuestas';
import { PedidosCocinaComponent } from './features/pedidos-cocina/pedidos-cocina';
import { PedidosCantineroComponent } from './features/pedidos-cantinero/pedidos-cantinero';
import { PedidosMozoComponent } from './features/pedidos-mozo/pedidos-mozo';
import { RecibirPedidos } from './features/recibir-pedidos/recibir-pedidos'; 
import { EstadoPedidoComponent } from './features/estado-pedido/estado-pedido'; 
import { Pagos } from './pagos/pagos';
import { roleGuard } from './core/guards/role-guard';
import { QrMesa } from './mesas/qr-mesa/qr-mesa';
import { EsperaPagoComponent } from './features/espera-pago/espera-pago';
import { FacturaComponent } from './features/factura/factura';
import { ListadoMesasComponent } from './features/listado-mesas/listado-mesas';




export const routes: Routes = [
    {
        path: 'alta-cliente',
        loadComponent: () => import('./features/alta-cliente/alta-cliente')
            .then(m => m.AltaClienteComponente),
        title: 'Registro de Cliente'
    },
    {
        path: 'asignacion',
        loadComponent: () => import('./features/asignacion-mesas/asignacion-mesas')
            .then(m => m.AsignacionMesasComponente),
        title: 'Metre - Asignación de Mesas'
    },
    {
        path: 'ingreso-local',
        loadComponent: () => import('./features/ingreso-local/ingreso-local').then(m => m.IngresoLocalComponent)
    },
    { 
        path: 'sala-espera', 
        loadComponent: () => import('./features/sala-espera/sala-espera').then(m => m.SalaEsperaComponent)
    },
    { path: 'espera-confirmacion', 
        loadComponent: () => import('./features/espera-confirmacion/espera-confirmacion').then(m => m.EsperaConfirmacionComponent) 
    },
    { 
        path: 'login', 
        loadComponent: () => import('./features/login/login').then(m => m.LoginComponent)
    },
        { 
        path: 'historial-notificaciones', 
        loadComponent: () => import('./features/historial-notificaciones/historial-notificaciones').then(m => m.HistorialNotificacionesComponent)
    },
    {
        path: 'juegos',
        component: JuegosComponent
    },
    { 
        path: 'inicio', 
        loadComponent: () => import('./features/inicio/inicio').then(m => m.InicioComponent) // Ajustá la ruta de la carpeta si es distinta
    },
    
    { path: 'mesas', component: MesasComponent },
    //{ path: 'clientes', component: ClientesComponent }, // Nota: Pato tiene un 'alta-cliente', tus URLs no chocan
    //{ path: 'empleados', component: EmpleadosComponent },
    { path: 'productos', component: ProductosComponent },
    { path: 'cliente-noregistrado', component: ClienteNoRegistradoComponent }, 
    { path: 'alta-empleados', component: AltaEmpleadosComponent },
    { path: 'agregar-plato', component: ProductosComponent, data: { tipo: 'plato' } },
    { path: 'agregar-bebida', component: ProductosComponent, data: { tipo: 'bebida' }},
    { path: 'clientes-aprobar', component: ClientesAprobarComponent }, 
    { path: 'cliente-en-mesa', component: ClienteEnMesaComponent },
    { path: 'seleccion-empleado', component: SeleccionEmpleadoComponent },
    { path: 'menu', component: MenuComponent},
    { path: 'carrito', component: CarritoComponent },
    { path: 'menu-dueno', component: MenuDuenoComponent },
    { path: 'qr-mesa', component: QrMesa },
    { path: 'menu-cocinero', component: MenuCocineroComponent },
    { path: 'menu-cantinero', component: MenuCantineroComponent },
    { path: 'menu-metre', component: MenuMetreComponent },
    { path: 'menu-mozo', component: MenuMozoComponent },
    { path: 'encuestas', component: EncuestaComponent },
    { path: 'resultados-encuestas', component: ResultadosEncuestasComponent },
    { path: 'pedidos-cocina', component: PedidosCocinaComponent },
    { path: 'pedidos-cantinero', component: PedidosCantineroComponent },
    { path: 'espera-pago', component: EsperaPagoComponent },
    { path: 'factura', component: FacturaComponent },
    // Puntos 24 a 26: reservas
    { path: 'reservar', loadComponent: () => import('./features/reservas/reservar/reservar').then(m => m.ReservarComponent) },
    { path: 'gestion-reservas', loadComponent: () => import('./features/reservas/gestion-reservas/gestion-reservas').then(m => m.GestionReservasComponent) },
    // Puntos 27 a 30: pedidos a domicilio
    { path: 'delivery-direccion', loadComponent: () => import('./features/delivery/delivery-direccion/delivery-direccion').then(m => m.DeliveryDireccionComponent) },
    { path: 'mi-delivery', loadComponent: () => import('./features/delivery/mi-delivery/mi-delivery').then(m => m.MiDeliveryComponent) },
    { path: 'gestion-delivery', loadComponent: () => import('./features/delivery/gestion-delivery/gestion-delivery').then(m => m.GestionDeliveryComponent) },
    { path: 'menu-repartidor', loadComponent: () => import('./features/repartidor/menu-repartidor/menu-repartidor').then(m => m.MenuRepartidorComponent) },
    { path: 'repartidor-pedidos', loadComponent: () => import('./features/repartidor/repartidor-pedidos/repartidor-pedidos').then(m => m.RepartidorPedidosComponent) },
    { path: 'repartidor-mapa', loadComponent: () => import('./features/repartidor/repartidor-mapa/repartidor-mapa').then(m => m.RepartidorMapaComponent) },
    { path: 'estado-pedido', component: EstadoPedidoComponent },    
    {
        path: '',
        loadComponent: () => import('./features/splash/splash').then(m => m.Splash),
        pathMatch: 'full'
    },
    { path: 'pedidos-mozo', component: PedidosMozoComponent },
    { path: 'recibir-pedidos', component: RecibirPedidos },
    {path: 'propina', component: Propina},
    { 
    path: 'menu-mozo', 
    component: MenuMozoComponent,
    canActivate: [roleGuard],
    data: { roles: ['mozo'] } 
  },
  { 
    path: 'recibir-pedidos', 
    component: RecibirPedidos,
    canActivate: [roleGuard],
    data: { roles: ['mozo'] }
  },
  { 
    path: 'menu-cocinero', 
    component: MenuCocineroComponent,
    canActivate: [roleGuard],
    data: { roles: ['cocinero'] } 
  },
  { 
    path: 'menu-metre', 
    component: MenuMetreComponent,
    canActivate: [roleGuard],
    data: { roles: ['metre', 'supervisor', 'dueno'] } 
  },
  { 
    path: 'menu-dueno', 
    component: MenuDuenoComponent,
    canActivate: [roleGuard],
    data: { roles: ['dueno', 'supervisor'] } 
  },
  { path: 'gestion-mesas', component: ListadoMesasComponent },
  { path: 'pagos', component: Pagos }
];