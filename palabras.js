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
  // - posicion: en qué letra de la palabra cae la letra de MEXICO, contando desde 1.
  palabras: [
    { palabra: "MATE",        posicion: 1, consigna: "Móvil de encuentro, siempre hay tiempo para uno. Amargo, por supuesto." },
    { palabra: "ESPIRALARTE", posicion: 1, consigna: "Tu lugar de refugio y conexión de todo 2026. ¡Donde te volviste fuerte, resiliente y desplegaste tu arte!" },
    { palabra: "SEXO",        posicion: 3, consigna: "Nuestro deporte favorito, «prioridad» de encuentros, donde la química se expresa sola." },
    { palabra: "SUSPICACIA",  posicion: 5, consigna: "Palabra secreta que usamos cuando Nacho mira mucho a alguien o algo." },
    { palabra: "CAFÉ",        posicion: 1, consigna: "Nuevo vicio desbloqueado de Italia. «Buongiorno, vorrei un _____ e un croissant»." },
    { palabra: "APEROL",      posicion: 5, consigna: "A las 6 de la tarde, era la hora del _____." },
  ],
};
