import { Injectable } from '@angular/core';
import { getFirestore, collection, addDoc, getDocs, updateDoc, doc, query, where, Firestore, getDoc } from 'firebase/firestore';
import { getAuth, createUserWithEmailAndPassword, Auth } from 'firebase/auth';
import { ScriptableAndArray } from 'chart.js';

@Injectable({
    providedIn: 'root'
})
export class ClienteService {

    private db: Firestore;
    private auth: Auth;
    private readonly COLECCION_CLIENTES = 'clientes';

    constructor() {
        this.db = getFirestore();
        this.auth = getAuth();
    }

    async guardarCliente(datosCliente: any) {
        try {
            const clientesRef = collection(this.db, this.COLECCION_CLIENTES);
            const docRef = await addDoc(clientesRef, datosCliente);
            console.log("¡Cliente guardado en la nube con el ID: ", docRef.id);
            return docRef.id;
        } catch (error) {
            console.error("Error al guardar en Firebase:", error);
            throw error;
        }
    }

    async obtenerClientePorId(id: string) {
    const snap = await getDoc(doc(this.db, this.COLECCION_CLIENTES, id));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as any) : null;
}

    async listarClientes() {
        try {
            const clientesRef = collection(this.db, this.COLECCION_CLIENTES);
            const snapshot = await getDocs(clientesRef);

            console.log("=== CLIENTES EN LA BASE DE DATOS DE FABIÁN ===");
            snapshot.forEach((doc) => {
                console.log(doc.id, " => ", doc.data());
            });
            console.log("==============================================");
        } catch (error) {
            console.error("Error al traer los clientes:", error);
        }
    }

    private async existeCliente(campo: 'dni' | 'email', valor: string): Promise<boolean> {
        const q = query(collection(this.db, this.COLECCION_CLIENTES), where(campo, '==', valor));
        const snapshot = await getDocs(q);
        return !snapshot.empty;
    }

    async crearClienteRegistrado(datos: any, fotoBase64: string) {
        try {
            if (await this.existeCliente('dni', datos.dni)) {
                throw new Error('Ya existe un cliente registrado con ese DNI.');
            }
            if (await this.existeCliente('email', datos.email)) {
                throw new Error('Ya existe un cliente registrado con ese correo.');
            }
            const credencial = await createUserWithEmailAndPassword(this.auth, datos.email, datos.contrasena);
            const clientesRef = collection(this.db, this.COLECCION_CLIENTES);

            const docRef = await addDoc(clientesRef, {
                uid: credencial.user.uid,
                nombres: datos.nombres,
                apellidos: datos.apellidos,
                dni: datos.dni,
                email: datos.email,
                fotoUrl: fotoBase64,
                estadoAprobacion: 'pendiente',
                estadoMesa: 'sin_asignar',
                rol: 'cliente'
            });

            return docRef.id;
        } catch (error: any) {
            console.error("Error al registrar cliente:", error);
            if (error?.code === 'auth/email-already-in-use') {
                throw new Error('Ya existe una cuenta con ese correo.');
            }
            throw error;
        }
    }

    async obtenerClientePorUid(uid: string) {
        try {
            const clientesRef = collection(this.db, this.COLECCION_CLIENTES);
            const q = query(clientesRef, where('uid', '==', uid));
            const snapshot = await getDocs(q);

            if (snapshot.empty) return null;

            const docSnap = snapshot.docs[0];
            return { id: docSnap.id, ...docSnap.data() } as any;
        } catch (error) {
            console.error("Error al obtener cliente por UID:", error);
            throw error;
        }
    }

    async crearClienteAnonimo(nombre: string, fotoDataUrl: string) {
        try {
            const clientesRef = collection(this.db, this.COLECCION_CLIENTES);
            const docRef = await addDoc(clientesRef, {
                nombres: nombre,
                apellidos: '',
                tipoCliente: 'anonimo',
                fotoUrl: fotoDataUrl,
                estadoMesa: 'en_espera',
                estadoAprobacion: 'aprobado'
            });

            return docRef.id;
        } catch (error) {
            console.error("Error al crear cliente anónimo:", error);
            throw error;
        }
    }

    async actualizarCliente(clienteId: string, datosAActualizar: any) {
        try {
            const clienteRef = doc(this.db, this.COLECCION_CLIENTES, clienteId);

            await updateDoc(clienteRef, datosAActualizar);

            console.log("¡Cliente actualizado correctamente!");
        } catch (error) {
            console.error("Error al actualizar cliente:", error);
            throw error;
        }
    }
}