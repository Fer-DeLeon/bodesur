import { getFirestore, collection, query, where, getDocs, writeBatch } from 'firebase/firestore';

// Borra los mensajes de una mesa (acepta varios formatos de ID)
export async function borrarConversacion(ids: (string | null | undefined)[]): Promise<void> {
    const validos = [...new Set(ids.filter((x): x is string => !!x))];
    if (validos.length === 0) return;

    const db = getFirestore();
    const snap = await getDocs(query(collection(db, 'mensajes'), where('mesaId', 'in', validos)));

    for (let i = 0; i < snap.docs.length; i += 400) {
        const lote = writeBatch(db);
        snap.docs.slice(i, i + 400).forEach(d => lote.delete(d.ref));
        await lote.commit();
    }
}