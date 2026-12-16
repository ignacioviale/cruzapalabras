(() => {
  "use strict";

  const cfg = window.CRUZAPALABRAS;
  const $ = (id) => document.getElementById(id);

  // ---------- utilidades ----------
  const norm = (s) =>
    String(s || "")
      .toUpperCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^A-Z]/g, "");

  const final = norm(cfg.palabraFinal);
  const palabras = cfg.palabras.map((p, k) => {
    const resp = norm(p.palabra);
    let pos = p.posicion ? p.posicion - 1 : resp.indexOf(final[k]);
    if (pos < 0 || resp[pos] !== final[k]) {
      console.warn(`La palabra "${p.palabra}" no tiene la letra ${final[k]} en la posición indicada.`);
      if (pos < 0) pos = 0;
    }
    return { resp, pos, consigna: p.consigna };
  });
  const N = palabras.length;
  const izq = Math.max(...palabras.map((p) => p.pos));
  const der = Math.max(...palabras.map((p) => p.resp.length - p.pos));
  const columnas = izq + der;

  // ---------- estado (se guarda en el celular) ----------
  const CLAVE = "cruzapalabras:" + palabras.map((p) => p.resp).join("-");
  const CLAVE_SONIDO = "cruzapalabras:sonido";

  if (new URLSearchParams(location.search).has("reset")) {
    localStorage.removeItem(CLAVE);
    history.replaceState(null, "", location.pathname);
  }

  const nuevoEstado = () => ({
    nombre: "",
    actual: 0,
    fallos: palabras.map(() => 0),
    ayudas: palabras.map(() => []),
    terminado: false,
  });
  let estado;
  try { estado = Object.assign(nuevoEstado(), JSON.parse(localStorage.getItem(CLAVE)) || {}); }
  catch { estado = nuevoEstado(); }
  const guardar = () => localStorage.setItem(CLAVE, JSON.stringify(estado));

  // ---------- sonido ----------
  let audio = null;
  let sonido = localStorage.getItem(CLAVE_SONIDO) !== "no";
  const iniciarAudio = () => {
    if (!audio) {
      try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
      if (audio && window.Musica) Musica.iniciar(audio);
    }
    if (audio && audio.state === "suspended" && !document.hidden) audio.resume();
  };

  // ---------- música de fondo según la pantalla ----------
  let escena = "bienvenida";
  const musicaSegunEscena = () => {
    if (!window.Musica) return;
    if (!sonido || !audio) { Musica.parar(); return; }
    if (Musica.sonando === "fanfarria") return; // ya pasa sola al loop final
    if (escena === "final" || (escena === "juego" && estado.terminado)) Musica.tocar("final");
    else if (escena === "juego") Musica.tocar("juego");
    else Musica.tocar("intro");
  };
  const tono = (frec, dur, cuando = 0, tipo = "square", vol = 0.08) => {
    if (!sonido || !audio) return;
    const t = audio.currentTime + cuando;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(frec, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  };
  const sonidos = {
    bien: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.18, i * 0.09)),
    mal: () => { tono(150, 0.35, 0, "sawtooth", 0.07); tono(110, 0.45, 0.12, "sawtooth", 0.07); },
    pista: () => { tono(880, 0.12, 0, "triangle", 0.12); tono(1175, 0.2, 0.1, "triangle", 0.12); },
    blip: (k) => tono(520 + k * 90, 0.22, 0, "square", 0.07),
  };
  const vibrar = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };

  // ---------- pantallas ----------
  const mostrar = (id) => {
    document.querySelectorAll(".pantalla").forEach((s) => s.classList.toggle("activa", s.id === id));
  };

  // ---------- alto real de pantalla (para cuando aparece el teclado) ----------
  const ajustarPantalla = () => {
    const vv = window.visualViewport;
    const alto = vv ? vv.height : window.innerHeight;
    document.documentElement.style.setProperty("--app-h", alto + "px");
    document.documentElement.style.setProperty("--app-top", (vv ? vv.offsetTop : 0) + "px");
    medirCeldas();
  };

  // ---------- tablero ----------
  const tablero = $("tablero");
  const zona = $("tablero-zona");
  const input = $("input-respuesta");
  let filas = [];

  const construirTablero = () => {
    tablero.innerHTML = "";
    filas = palabras.map((p) => {
      const fila = document.createElement("div");
      fila.className = "fila";
      const desfase = izq - p.pos;
      const celdas = [];
      for (let c = 0; c < desfase; c++) {
        const e = document.createElement("div");
        e.className = "celda vacia-espacio";
        fila.appendChild(e);
      }
      for (let i = 0; i < p.resp.length; i++) {
        const d = document.createElement("div");
        d.className = "celda letra" + (i === p.pos ? " clave" : "");
        fila.appendChild(d);
        celdas.push(d);
      }
      tablero.appendChild(fila);
      return { fila, celdas };
    });
  };

  const raiz = document.documentElement.style;

  const medirCeldas = () => {
    if (!zona.clientWidth) return;
    const gap = columnas > 12 ? 3 : 5;
    raiz.setProperty("--gap", gap + "px");
    const porAncho = (zona.clientWidth - 4 - (columnas - 1) * gap) / columnas;
    const porAlto = (zona.clientHeight - 10 - (N - 1) * gap) / N;
    const tam = Math.max(16, Math.floor(Math.min(48, porAncho, porAlto)));
    raiz.setProperty("--celda", tam + "px");
    ubicarInput();
  };

  // el campo invisible que recibe el teclado se ubica sobre la fila activa
  const ubicarInput = () => {
    const f = filas[estado.actual];
    if (!f || estado.terminado) { input.style.display = "none"; return; }
    input.style.display = "";
    const primera = f.celdas[0];
    const ultima = f.celdas[f.celdas.length - 1];
    input.style.left = f.fila.offsetLeft + primera.offsetLeft + "px";
    input.style.top = f.fila.offsetTop + "px";
    input.style.width = ultima.offsetLeft + ultima.offsetWidth - primera.offsetLeft + "px";
    input.style.height = f.fila.offsetHeight + "px";
  };

  const escrito = () => norm(input.value).slice(0, palabras[estado.actual]?.resp.length || 0);

  const pintar = () => {
    const enfocado = document.activeElement === input;
    filas.forEach(({ fila, celdas }, k) => {
      const p = palabras[k];
      fila.classList.toggle("resuelta", k < estado.actual);
      fila.classList.toggle("activa", k === estado.actual && !estado.terminado);
      fila.classList.toggle("futura", k > estado.actual);
      const tipeo = k === estado.actual ? escrito() : "";
      const ayudas = estado.ayudas[k] || [];
      celdas.forEach((c, i) => {
        c.classList.remove("escrita", "ayuda", "ayuda-ok", "cursor");
        if (k < estado.actual) {
          c.textContent = p.resp[i];
        } else if (k === estado.actual) {
          if (tipeo[i]) {
            c.textContent = tipeo[i];
            c.classList.add("escrita");
            if (ayudas.includes(i) && tipeo[i] === p.resp[i]) c.classList.add("ayuda-ok");
          } else if (ayudas.includes(i)) {
            c.textContent = p.resp[i];
            c.classList.add("ayuda");
          } else {
            c.textContent = "";
          }
          if (enfocado && i === tipeo.length) c.classList.add("cursor");
        } else {
          c.textContent = "";
        }
      });
    });
    // progreso
    $("progreso").innerHTML = palabras
      .map((_, k) => `<i class="${k < estado.actual ? "hecha" : k === estado.actual ? "actual" : ""}"></i>`)
      .join("");
    $("boton-pista").classList.toggle("oculto", !(estado.fallos[estado.actual] >= 3) || estado.terminado);
  };

  const ponerConsigna = (animar) => {
    const k = estado.actual;
    const caja = $("consigna");
    if (estado.terminado) {
      $("consigna-num").textContent = "¡COMPLETASTE LAS " + N + "!";
      $("consigna-texto").textContent = "Tocá acá para volver al final.";
    } else {
      $("consigna-num").textContent = `CONSIGNA ${k + 1} DE ${N} · ${palabras[k].resp.length} LETRAS`;
      $("consigna-texto").textContent = palabras[k].consigna;
    }
    if (animar) {
      caja.classList.remove("cambia");
      void caja.offsetWidth;
      caja.classList.add("cambia");
    }
  };

  const mensaje = (texto, tipo = "") => {
    const m = $("mensaje");
    m.textContent = texto;
    m.className = "mensaje " + tipo;
  };

  const sacudir = () => {
    const f = filas[estado.actual].fila;
    f.classList.remove("error");
    void f.offsetWidth;
    f.classList.add("error");
  };

  // ---------- jugar ----------
  const probar = () => {
    if (estado.terminado) return;
    iniciarAudio();
    const k = estado.actual;
    const p = palabras[k];
    const t = escrito();

    if (t.length < p.resp.length) {
      sacudir();
      mensaje(t.length ? `Faltan letras: son ${p.resp.length}.` : "Escribí tu respuesta con el teclado.", "mal");
      input.focus();
      return;
    }

    if (t === p.resp) {
      sonidos.bien();
      vibrar(60);
      estado.actual++;
      input.value = "";
      const fila = filas[k].fila;
      fila.classList.add("recien");
      setTimeout(() => fila.classList.remove("recien"), 1000);

      if (estado.actual >= N) {
        estado.terminado = true;
        guardar();
        input.blur();
        pintar();
        ponerConsigna(true);
        $("consigna-texto").textContent = "Mirá la columna dorada…";
        document.body.classList.add("fin");
        mensaje("");
        secuenciaFinal();
        return;
      }
      guardar();
      mensaje("¡Correcto! Vamos con la que sigue.", "bien");
      ponerConsigna(true);
      pintar();
      ubicarInput();
      return;
    }

    // respuesta incorrecta
    estado.fallos[k]++;
    const bienUbicadas = [];
    for (let i = 0; i < p.resp.length; i++) if (t[i] === p.resp[i]) bienUbicadas.push(i);
    estado.ayudas[k] = [...new Set([...estado.ayudas[k], ...bienUbicadas])];
    guardar();
    sonidos.mal();
    vibrar([80, 40, 80]);
    sacudir();
    if (bienUbicadas.length) mensaje("¡Casi! Las letras en verde ya están bien.", "mal");
    else if (estado.fallos[k] >= 3) mensaje("¿Te ayudo? Tocá «Una letra».", "mal");
    else mensaje("No es esa… ¡probá otra vez!", "mal");
    setTimeout(() => { input.value = ""; pintar(); }, 450);
  };

  const darPista = () => {
    const k = estado.actual;
    const p = palabras[k];
    const faltan = [];
    for (let i = 0; i < p.resp.length; i++) if (!estado.ayudas[k].includes(i)) faltan.push(i);
    if (!faltan.length) { mensaje("¡Ya tenés todas las letras! Escribila.", "bien"); return; }
    const i = faltan[Math.floor(Math.random() * faltan.length)];
    estado.ayudas[k].push(i);
    guardar();
    iniciarAudio();
    sonidos.pista();
    mensaje("Te regalamos una letra 💡", "bien");
    pintar();
  };

  // ---------- final ----------
  const secuenciaFinal = () => {
    if (window.Musica) Musica.parar(0.8);
    filas.forEach(({ celdas }, k) => {
      setTimeout(() => {
        celdas[palabras[k].pos].classList.add("brilla");
        sonidos.blip(k);
        vibrar(30);
      }, 700 + k * 420);
    });
    setTimeout(() => {
      mostrarFinal();
      if (sonido && audio && window.Musica) Musica.tocar("fanfarria", "final");
      vibrar([100, 60, 100, 60, 300]);
    }, 700 + N * 420 + 700);
  };

  const mostrarFinal = () => {
    document.body.classList.remove("ver-tablero");
    $("final-pre").textContent = `¡Bien hecho, ${estado.nombre}! La palabra secreta es…`;
    $("final-palabra").innerHTML = [...cfg.palabraFinal.toUpperCase()]
      .map((l, i) => `<span style="animation-delay:${0.25 + i * 0.15}s">${l}</span>`)
      .join("");
    $("final-mensaje").textContent = cfg.mensajeFinal;
    mostrar("pantalla-final");
    escena = "final";
    confeti();
  };

  // ---------- confeti ----------
  let confetiActivo = null;
  const confeti = () => {
    const cv = $("confeti");
    const cx = cv.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    cv.width = cv.clientWidth * dpr;
    cv.height = cv.clientHeight * dpr;
    cx.scale(dpr, dpr);
    const W = cv.clientWidth, H = cv.clientHeight;
    const colores = ["#ffc933", "#ff3d7f", "#3de0ff", "#2fd47a", "#fff4d6", "#b46bff"];
    const piezas = Array.from({ length: 170 }, () => ({
      x: Math.random() * W,
      y: -20 - Math.random() * H,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      vy: 1.5 + Math.random() * 2.5,
      vx: -1 + Math.random() * 2,
      r: Math.random() * Math.PI,
      vr: -0.15 + Math.random() * 0.3,
      c: colores[Math.floor(Math.random() * colores.length)],
    }));
    const inicio = performance.now();
    cancelAnimationFrame(confetiActivo);
    const paso = (ahora) => {
      cx.clearRect(0, 0, W, H);
      const seguir = ahora - inicio < 7000;
      piezas.forEach((p) => {
        p.x += p.vx + Math.sin((ahora / 600) + p.r) * 0.6;
        p.y += p.vy;
        p.r += p.vr;
        if (p.y > H + 20 && seguir) { p.y = -20; p.x = Math.random() * W; }
        cx.save();
        cx.translate(p.x, p.y);
        cx.rotate(p.r);
        cx.fillStyle = p.c;
        cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r)));
        cx.restore();
      });
      if (seguir || piezas.some((p) => p.y < H + 20)) confetiActivo = requestAnimationFrame(paso);
    };
    confetiActivo = requestAnimationFrame(paso);
  };

  // ---------- arranque del juego ----------
  const irAlJuego = () => {
    $("nombre-jugadora").textContent = estado.nombre;
    document.body.classList.toggle("fin", estado.terminado);
    mostrar("pantalla-juego");
    escena = "juego";
    musicaSegunEscena();
    ponerConsigna(false);
    pintar();
    requestAnimationFrame(() => { medirCeldas(); ubicarInput(); });
  };

  // ---------- eventos ----------
  $("form-nombre").addEventListener("submit", (e) => {
    e.preventDefault();
    const nombre = $("input-nombre").value.trim();
    if (!nombre) return;
    iniciarAudio();
    estado.nombre = nombre;
    guardar();
    $("input-nombre").blur();
    irAlJuego();
    sonidos.bien();
    // abrir el teclado directamente para escribir la primera palabra
    setTimeout(() => input.focus(), 350);
  });

  input.addEventListener("input", () => {
    const max = palabras[estado.actual]?.resp.length || 0;
    if (norm(input.value).length > max) {
      // si escribió de más, recortamos (sin tocar mientras el teclado arma la palabra)
      input.value = input.value.slice(0, input.value.length - 1);
    }
    mensaje("");
    pintar();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.keyCode === 13) { e.preventDefault(); probar(); }
  });

  const botonTeclado = $("boton-teclado");
  const actualizarTeclado = () => {
    const abierto = document.activeElement === input;
    document.body.classList.toggle("teclado", abierto);
    botonTeclado.textContent = abierto ? "⌄ Ocultar teclado" : "⌨ Escribir";
    pintar();
    setTimeout(ajustarPantalla, 50);
    setTimeout(ajustarPantalla, 350);
  };
  input.addEventListener("focus", () => { window.scrollTo(0, 0); actualizarTeclado(); });
  input.addEventListener("blur", actualizarTeclado);

  // Los botones no le roban el foco al campo (así el teclado no se cierra al tocar PROBAR)
  ["boton-probar", "boton-pista", "boton-teclado"].forEach((id) =>
    $(id).addEventListener("mousedown", (e) => e.preventDefault()));

  $("boton-probar").addEventListener("click", probar);
  $("boton-pista").addEventListener("click", darPista);
  botonTeclado.addEventListener("click", () => {
    if (document.activeElement === input) input.blur();
    else input.focus();
  });
  zona.addEventListener("click", () => { if (!estado.terminado) input.focus(); });

  $("consigna").addEventListener("click", () => { if (estado.terminado) mostrarFinal(); });
  $("boton-ver-tablero").addEventListener("click", () => {
    document.body.classList.add("ver-tablero");
    irAlJuego();
  });

  const botonesSonido = document.querySelectorAll(".boton-sonido");
  const pintarSonido = () => botonesSonido.forEach((b) => { b.textContent = sonido ? "🔊" : "🔇"; });
  botonesSonido.forEach((b) => b.addEventListener("click", () => {
    sonido = !sonido;
    localStorage.setItem(CLAVE_SONIDO, sonido ? "si" : "no");
    pintarSonido();
    iniciarAudio();
    if (sonido) sonidos.blip(2);
    musicaSegunEscena();
  }));
  pintarSonido();

  // Los celulares sólo permiten sonido después de que la persona toca la pantalla:
  // la música (la intro, o la del juego si vuelve con la partida empezada) arranca con el primer toque.
  document.addEventListener("pointerdown", () => {
    iniciarAudio();
    musicaSegunEscena();
  });

  // Pausar todo el audio si sale del navegador o bloquea el celular
  document.addEventListener("visibilitychange", () => {
    if (!audio) return;
    if (document.hidden) audio.suspend();
    else audio.resume();
  });

  if (window.visualViewport) {
    visualViewport.addEventListener("resize", ajustarPantalla);
    visualViewport.addEventListener("scroll", ajustarPantalla);
  }
  window.addEventListener("resize", ajustarPantalla);

  // ---------- inicio ----------
  construirTablero();
  ajustarPantalla();
  if (estado.terminado) {
    mostrarFinal();
  } else if (estado.nombre) {
    irAlJuego();
  } else {
    mostrar("pantalla-bienvenida");
  }
})();
