import { Injectable } from '@angular/core';
import { Firestore, collection, addDoc, query, where, orderBy, onSnapshot } from '@angular/fire/firestore';

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  constructor(private firestore: Firestore) {}

  escucharMensajes(mesaId: string, callback: (mensajes: any[]) => void, alFallar?: (error: any) => void) {
    const mensajesRef = collection(this.firestore, 'mensajes');
    const q = query(mensajesRef, where('mesaId', '==', mesaId), orderBy('fecha', 'asc'));

    return onSnapshot(q, (snapshot) => {
      const mensajes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      callback(mensajes);
    }, (error) => {
      console.error('Error al escuchar el chat:', error);
      alFallar?.(error);
    });
  }

  async enviarMensaje(
    mesaId: string,
    emisor: string,
    texto: string,
    nombre: string = '',
    emisorId: string = '',
    numeroMesa: string = '',
    direccion: string = ''
  ) {
    const mensajesRef = collection(this.firestore, 'mensajes');
    await addDoc(mensajesRef, {
      mesaId,
      numeroMesa,
      ...(direccion ? { direccion } : {}),
      emisor,
      emisorId,
      nombre,
      texto,
      fecha: new Date()
    });
  }
}
