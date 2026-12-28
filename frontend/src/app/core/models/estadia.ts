export interface IntentosJugados {
    ruleta: boolean;
    dado: boolean;
    moneda: boolean;
}

export interface Cliente {
    // El ID del documento de Firestore (buena práctica tenerlo)
    id?: string;

    // --- CAMPOS COMPARTIDOS ---
    nombres: string;
    apellidos: string; // Existe en ambos (en el anónimo está vacío "")
    estadoAprobacion: string;
    estadoMesa: string | null; // Aceptamos string o nulo
    fotoUrl: string;

    // --- CAMPOS EXCLUSIVOS DEL REGISTRADO ---
    uid?: string;
    dni?: string;
    email?: string;
    rol?: string;

    // --- CAMPOS EXCLUSIVOS DEL ANÓNIMO ---
    tipoCliente?: string;

    // --- CAMPOS DINÁMICOS DE LA ESTADÍA / JUEGOS ---
    mesaId?: string | null;
    descuentoAplicado?: number | null;
    intentosJugados?: IntentosJugados;
}