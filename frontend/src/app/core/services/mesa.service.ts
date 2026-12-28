import { Injectable } from '@angular/core';
import {
    getFirestore, collection, onSnapshot, query, where,
    doc, updateDoc, runTransaction
} from 'firebase/firestore';

// Única fuente de verdad para el estado libre de la mesa
export const MESA_LIBRE = 'vacia';

@Injectable({
    providedIn: 'root'
})
export class MesaService {

    private db = getFirestore();

    // Escucha las mesas libres en tiempo real
    escucharMesasLibres(callback: (mesas: any[]) => void) {
        const mesasRef = collection(this.db, 'mesas'); 
        const q = query(mesasRef, where('disponibilidad', '==', MESA_LIBRE));

        return onSnapshot(q, (snapshot) => {
            const mesas = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            callback(mesas);
        });
    }

    escucharClientesPendientes(callback: (clientes: any[]) => void) {
        const clientesRef = collection(this.db, 'clientes');
        const q = query(clientesRef, where('estadoMesa', '==', 'en_espera'));

        return onSnapshot(q, (snapshot) => {
            const clientes = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            callback(clientes);
        });
    }

    // Asigna una mesa a un cliente de forma atómica
    async asignarMesa(clienteId: string, mesaId: string) {
        await runTransaction(this.db, async (transaction) => {
            const mesaRef = doc(this.db, 'mesas', mesaId);
            const clienteRef = doc(this.db, 'clientes', clienteId);

            const mesaSnap = await transaction.get(mesaRef);
            if (!mesaSnap.exists() || mesaSnap.data()['disponibilidad'] !== MESA_LIBRE) { 
                throw new Error('La mesa ya no está libre, elegí otra.');
            }

            transaction.update(mesaRef, {
                disponibilidad: 'ocupada', 
                clienteId: clienteId
            });

            transaction.update(clienteRef, {
                estadoMesa: 'sentado',
                mesaId: mesaId
            });
        });
    }

    async quitarDeListaEspera(clienteId: string) {
        const clienteRef = doc(this.db, 'clientes', clienteId);
        await updateDoc(clienteRef, { estadoMesa: null });
    }
}