import { vibrarError } from '../../core/utils/vibracion';
import { Component, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth, signInWithEmailAndPassword, signOut } from '@angular/fire/auth';
import { cerrarSesionGoogle, ingresarConGoogle } from '../../core/utils/google';
import { enviarPush, registrarNotificacion, tokensDeEmpleados } from '../../core/utils/push';
import { vincularDispositivo } from '../../core/utils/onesignal';
import { Firestore, collection, query, where, getDocs, doc, setDoc, getDoc } from '@angular/fire/firestore';
import { Capacitor } from '@capacitor/core';
import { SpinnerComponent } from '../../core/spinner/spinner';
import { normalizarRol } from '../../core/utils/push';
import { rutaSegunSesion } from '../../core/utils/sesion';

// @ts-ignore
import OneSignal from 'onesignal-cordova-plugin';
import { DeslizarDirective } from '../../core/deslizar/deslizar';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, SpinnerComponent, DeslizarDirective],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class LoginComponent {
  formLogin: FormGroup;
  errorGeneral: string | null = null;
  mensajeInfo: string | null = null;
  ingresando = false;

  @ViewChild('scrollContainer') scrollContainer!: ElementRef;

  constructor(
    private fb: FormBuilder,
    private auth: Auth,
    private firestore: Firestore,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.formLogin = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
  }

  volver() {
    this.router.navigate(['/inicio']);
  }

  scrollRapido(desplazamiento: number) {
    if (this.scrollContainer && this.scrollContainer.nativeElement) {
      this.scrollContainer.nativeElement.scrollLeft += desplazamiento;
    }
  }

  ingresoRapido(perfil: string) {
    const usuariosTest: Record<string, {email: string, pass: string}> = {
      'dueno': { email: 'fabi.duenio@gmal.com', pass: 'Prueba123.' },
      'supervisor': { email: 'fer234@gmail.com', pass: 'F123546789' },
      'metre': { email: 'metre1@gmail.com', pass: '123456' },
      'mozo': { email: 'mozo1@gmail.com', pass: 'M123456' },
      'cocinero': { email: 'cocinero1@gmail.com', pass: 'C123456' },
      'cantinero': { email: 'cantinero1@gmail.com', pass: '123456' },
      'cliente': { email: 'dibona.fabian@gmail.com', pass: 'Fabi1234' },
      'cliente2': { email: 'cliente2@gmail.com', pass: 'Prueba12' },
      'repartidor': { email: 'repartidor1@gmail.com', pass: 'R123456' }
    };

    const user = usuariosTest[perfil];
    if (user) {
      this.formLogin.patchValue({ email: user.email, password: user.pass });
      this.ingresar(); 
    }
  }

  async ingresar() {
    if (this.formLogin.invalid) {
      this.errorGeneral = 'Por favor, completá ambos campos correctamente.';
      vibrarError();
      return;
    }

    this.ingresando = true;
    this.errorGeneral = null;
    
    const emailOriginal = this.formLogin.value.email;
    const emailLimpio = emailOriginal.trim().toLowerCase();
    const password = this.formLogin.value.password;

    try {
      await signInWithEmailAndPassword(this.auth, emailLimpio, password);
      await this.completarIngreso(emailLimpio);
    } catch (error: any) {
      this.ingresando = false;
      
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        this.errorGeneral = 'Correo o contraseña incorrectos.';
        vibrarError();
      } else {
        this.errorGeneral = 'Error al iniciar sesión. Verificá tu conexión.';
        vibrarError();
      }
      this.cdr.detectChanges();
    }
  }

  // Guarda el token de este celular en el usuario (y se lo quita a la cuenta anterior del celular)
  vincularDispositivoOneSignal(usuarioId: string, rol: string) {
    // No se espera: así el ingreso no se demora
    vincularDispositivo(rol === 'cliente' ? 'clientes' : 'empleados', usuarioId);
  }

  // Busca el perfil por correo (empleado o cliente) y lo lleva a su pantalla.
  // Sirve igual para el ingreso con correo y contraseña y para el ingreso con Google.
  // Devuelve false si no encontró el perfil.
  private async completarIngreso(emailLimpio: string): Promise<boolean> {
    let rol = '';
    let docId = '';
    let datosUsuario: any = null;

    const snapEmpleados = await getDocs(query(collection(this.firestore, 'empleados'), where('correo', '==', emailLimpio)));
    if (!snapEmpleados.empty) {
      datosUsuario = snapEmpleados.docs[0].data();
      rol = normalizarRol(datosUsuario['perfil'] || datosUsuario['rol'] || 'empleado');
      docId = snapEmpleados.docs[0].id;
    } else {
      for (const campo of ['email', 'correo']) {
        const snap = await getDocs(query(collection(this.firestore, 'clientes'), where(campo, '==', emailLimpio)));
        if (!snap.empty) {
          rol = 'cliente';
          docId = snap.docs[0].id;
          datosUsuario = snap.docs[0].data();
          break;
        }
      }
    }

    if (!docId) return false;

    if (rol === 'cliente') {
      const estado = datosUsuario['estadoAprobacion'];
      if (estado === 'pendiente' || estado === 'rechazado') {
        await signOut(this.auth);
        await cerrarSesionGoogle();
        this.errorGeneral = estado === 'pendiente'
          ? 'Tu cuenta está en revisión. Te avisaremos por correo cuando sea aprobada.'
          : 'Tu solicitud de cuenta fue rechazada por la administración.';
        vibrarError();
        this.ingresando = false;
        this.cdr.detectChanges();
        return true;
      }
    }

    localStorage.setItem('usuarioActivoId', docId);
    localStorage.setItem('rolUsuario', rol);

    this.vincularDispositivoOneSignal(docId, rol);

    // Si el cliente ya tenía una mesa o un pedido, vuelve a donde estaba
    const destino = (await rutaSegunSesion()) ?? '/ingreso-local';
    this.router.navigate([destino]);
    return true;
  }

  // Punto 23: ingreso con Google para clientes, empleados, supervisor y dueño.
  // Si el correo de Google ya existe como empleado o cliente, entra con ese perfil.
  // Si es nuevo, se lo da de alta como cliente pendiente de aprobación (igual que el registro común).
  async ingresarConGoogle() {
    if (this.ingresando) return;
    this.ingresando = true;
    this.errorGeneral = null;
    this.cdr.detectChanges();

    try {
      const user = await ingresarConGoogle(this.auth);
      const emailLimpio = String(user.email ?? '').trim().toLowerCase();
      if (!emailLimpio) {
        throw new Error('La cuenta de Google no tiene correo.');
      }

      if (await this.completarIngreso(emailLimpio)) return;

      // Correo nuevo: alta como cliente registrado pendiente de aprobación
      const nombreCompleto = (user.displayName || '').trim();
      const [nombres, ...resto] = nombreCompleto.split(' ');
      await setDoc(doc(this.firestore, 'clientes', user.uid), {
        uid: user.uid,
        nombres: nombres || 'Cliente',
        apellidos: resto.join(' '),
        email: emailLimpio,
        fotoUrl: user.photoURL || '',
        estadoAprobacion: 'pendiente',
        estadoMesa: 'sin_asignar',
        rol: 'cliente',
        tipoCliente: 'registrado',
        ingresoCon: 'google'
      });

      try {
        const mensaje = `${nombreCompleto || emailLimpio} se registró con Google y espera aprobación.`;
        await registrarNotificacion({ titulo: 'Nuevo cliente para aprobar', mensaje, ruta: '/clientes-aprobar', destino: 'administracion' });
        await enviarPush(await tokensDeEmpleados(['dueno', 'supervisor']), 'Nuevo cliente para aprobar', mensaje, '/clientes-aprobar');
      } catch (e) {
        console.error('No se pudo avisar a la administración', e);
      }

      await signOut(this.auth);
      await cerrarSesionGoogle();
      this.mensajeInfo = 'Te registraste con Google. Tu cuenta quedó en revisión: te avisaremos por correo cuando sea aprobada.';
      this.ingresando = false;
      this.cdr.detectChanges();

    } catch (error: any) {
      console.error('Error con Google:', error);
      const cancelado = /cancel|closed|popup-closed|12501/i.test(String(error?.message ?? error?.code ?? ''));
      this.errorGeneral = cancelado ? 'Se canceló el ingreso con Google.' : 'No se pudo ingresar con Google. Revisá tu conexión.';
      vibrarError();
      this.ingresando = false;
      this.cdr.detectChanges();
    }
  }
}
