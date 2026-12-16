// ============================================================
//  CRUZAPALABRAS — configuración del juego
//  Este es el ÚNICO archivo que hay que tocar para cambiar
//  las palabras, las consignas o la palabra final.
// ============================================================

window.CRUZAPALABRAS = {
  // La palabra que se forma en la columna resaltada
  palabraFinal: "MEXICO",

  // Mensaje que aparece al final
  mensajeFinal: "¡Ahora sí podés reclamar tu premio!",

  // Las 6 palabras, de arriba hacia abajo, en el orden en que se juegan.
  // - palabra:  la respuesta (mayúsculas o minúsculas, con o sin tilde, da igual)
  // - consigna: la pista que se muestra
  // - posicion: (opcional) en qué letra de la palabra cae la letra de MEXICO,
  //             contando desde 1. Si no se pone, se usa la primera vez que
  //             aparece esa letra en la palabra.
  //
  // ⚠️ PALABRAS DE EJEMPLO — reemplazar por las definitivas.
  palabras: [
    { palabra: "MAPA",     consigna: "Sirve para no perderse en un viaje. Hoy está en el celular, antes se doblaba mal." },
    { palabra: "ESTRELLA", consigna: "Brilla en el cielo de noche y también en la puerta de un camarín." },
    { palabra: "TAXI",     consigna: "Auto amarillo y negro que se para levantando la mano." },
    { palabra: "ISLA",     consigna: "Pedazo de tierra rodeado de agua por todos lados." },
    { palabra: "BOCA",     consigna: "Por acá entra la comida y salen las palabras." },
    { palabra: "OLA",      consigna: "Se forma en el mar y los surfistas la esperan." },
  ],
};
