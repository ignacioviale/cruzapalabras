// ============================================================
//  CRUZAPALABRAS — música de fondo original (sin archivos)
//  Se genera en vivo con Web Audio.
//   - "intro":     tranquila, para la pantalla de bienvenida
//   - "juego":     loop estilo programa de TV de los 80
//   - "fanfarria": entrada festiva con trompetas (una vez)
//   - "final":     loop festivo con aire mexicano (vals ranchero)
// ============================================================
(() => {
  "use strict";

  const VOLUMEN = 0.55; // volumen general de la música (los efectos van aparte)

  let ctx = null;
  let ruido = null;
  let bus = null;
  let timer = null;
  let cancion = null;
  let siguiente = null;
  let paso = 0;
  let proximo = 0;
  let sonando = null;

  const frec = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // ---------- instrumentos ----------
  const env = (g, t, vol, ataque, dur, suelta = 0.08) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.setValueAtTime(vol, t + Math.max(ataque, dur - suelta));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  };

  const osc = (tipo, nota, t, dur, vol, filtro, ataque = 0.01, vibrato = 0) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    o.type = tipo;
    o.frequency.setValueAtTime(frec(nota), t);
    f.type = "lowpass";
    f.frequency.setValueAtTime(filtro, t);
    if (vibrato) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 5.5;
      lg.gain.value = vibrato;
      lfo.connect(lg).connect(o.detune);
      lfo.start(t + 0.12);
      lfo.stop(t + dur + 0.1);
    }
    env(g, t, vol, ataque, dur);
    o.connect(f).connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  };

  const golpe = (t, tipo) => {
    if (tipo === "bombo") {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(130, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + 0.22);
      return;
    }
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = ruido;
    const dur = tipo === "caja" ? 0.14 : 0.04;
    if (tipo === "caja") { f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = 0.8; g.gain.setValueAtTime(0.16, t); }
    else { f.type = "highpass"; f.frequency.value = 7500; g.gain.setValueAtTime(0.05, t); }
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus);
    s.start(t);
    s.stop(t + dur + 0.02);
  };

  const tocarEvento = (ev, t, dPaso) => {
    const dur = ev.d * dPaso;
    const notas = Array.isArray(ev.n) ? ev.n : [ev.n];
    switch (ev.i) {
      case "lead":    notas.forEach((n) => osc("square", n, t, dur * 0.92, 0.05, 3200)); break;
      case "stab":    notas.forEach((n) => osc("sawtooth", n, t, Math.min(dur, 0.14), 0.022, 1700)); break;
      case "bajo":    notas.forEach((n) => osc("sawtooth", n, t, dur * 0.85, 0.075, 650)); break;
      case "trompeta":notas.forEach((n, k) => osc("sawtooth", n, t, dur * 0.94, k ? 0.035 : 0.05, 2600, 0.035, 14)); break;
      case "guitarra":notas.forEach((n, k) => osc("triangle", n, t + k * 0.012, Math.min(dur, 0.18), 0.05, 4000, 0.004)); break;
      case "guitarron":notas.forEach((n) => osc("sawtooth", n, t, Math.min(dur, 0.32), 0.09, 520, 0.006)); break;
      case "pad":     notas.forEach((n) => { osc("triangle", n, t, dur, 0.022, 1400, 0.6); osc("sawtooth", n + 12, t, dur, 0.006, 900, 0.8); }); break;
      case "arpa":    notas.forEach((n) => osc("triangle", n, t, Math.max(dur, 0.5), 0.035, 3000, 0.005)); break;
      case "campana": notas.forEach((n) => { osc("sine", n, t, dur, 0.06, 5000, 0.005); osc("sine", n + 12, t, dur * 0.5, 0.015, 5000, 0.005); }); break;
      case "bajosuave": notas.forEach((n) => osc("sine", n, t, dur * 0.95, 0.11, 800, 0.05)); break;
      case "bombo": case "caja": case "platillo": golpe(t, ev.i); break;
    }
  };

  // ---------- canciones ----------
  const C = { C: [48, [60, 64, 67]], Am: [45, [57, 60, 64]], F: [41, [57, 60, 65]], G: [43, [55, 59, 62]] };

  const armar = (bpm, subdiv, largo, eventos, loop = true) => {
    const porPaso = Array.from({ length: largo }, () => []);
    eventos.forEach((e) => porPaso[e.s % largo].push(e));
    return { bpm, subdiv, largo, porPaso, loop };
  };

  // --- "juego": 8 compases de 4/4 en semicorcheas, progresión C Am F G ---
  const juego = (() => {
    const ev = [];
    const prog = ["C", "Am", "F", "G", "C", "Am", "F", "G"];
    // melodía por compás: [paso, nota, duración]
    const m1 = [[0, 76, 2], [2, 79, 2], [4, 84, 4], [8, 83, 2], [10, 79, 2], [12, 76, 4]];
    const m2 = [[0, 81, 2], [2, 84, 2], [4, 88, 4], [8, 86, 2], [10, 84, 2], [12, 81, 4]];
    const m3 = [[0, 77, 2], [2, 81, 2], [4, 84, 4], [8, 81, 2], [10, 77, 2], [12, 81, 4]];
    const m4 = [[0, 79, 3], [3, 83, 3], [6, 86, 2], [8, 83, 6]];
    const m8 = [[0, 86, 2], [2, 83, 2], [4, 79, 2], [6, 83, 2], [8, 86, 6], [14, 84, 2]];
    const melodia = [m1, m2, m3, m4, m1, m2, m3, m8];

    prog.forEach((acorde, b) => {
      const base = b * 16;
      const [raiz, tonos] = C[acorde];
      for (let e = 0; e < 8; e++) ev.push({ s: base + e * 2, i: "bajo", n: raiz + (e % 2 ? 12 : 0), d: 1.6 });
      [2, 6, 10, 14].forEach((s) => ev.push({ s: base + s, i: "stab", n: tonos, d: 1 }));
      ev.push({ s: base, i: "bombo" }, { s: base + 8, i: "bombo" }, { s: base + 4, i: "caja" }, { s: base + 12, i: "caja" });
      if (b === 7) ev.push({ s: base + 10, i: "bombo" }, { s: base + 14, i: "caja" }, { s: base + 15, i: "caja" });
      for (let h = 0; h < 16; h += 2) ev.push({ s: base + h, i: "platillo" });
      melodia[b].forEach(([s, n, d]) => ev.push({ s: base + s, i: "lead", n, d }));
    });
    return armar(112, 4, 128, ev);
  })();

  // --- "intro": tranquila, para la bienvenida. Pads suaves, arpegio y campanitas ---
  const intro = (() => {
    const ev = [];
    const acordes = [
      [48, [60, 64, 67, 71]], // Cmaj7
      [45, [57, 60, 64, 67]], // Am7
      [41, [53, 57, 60, 64]], // Fmaj7
      [43, [55, 59, 62, 69]], // Gadd9
    ];
    const arpegio = [0, 1, 2, 3, 2, 1, 2, 3];
    const campana = [
      null, null, null, null,
      [[0, 79, 8], [8, 76, 8]],
      [[0, 72, 8], [8, 76, 8]],
      [[0, 77, 6], [6, 76, 2], [8, 72, 8]],
      [[0, 74, 12], [12, 71, 4]],
    ];
    for (let b = 0; b < 8; b++) {
      const base = b * 16;
      const [raiz, tonos] = acordes[b % 4];
      ev.push({ s: base, i: "pad", n: tonos, d: 16 });
      ev.push({ s: base, i: "bajosuave", n: raiz, d: 8 }, { s: base + 8, i: "bajosuave", n: raiz, d: 8 });
      arpegio.forEach((k, j) => ev.push({ s: base + j * 2, i: "arpa", n: tonos[k] + 12, d: 2 }));
      (campana[b] || []).forEach(([s, n, d]) => ev.push({ s: base + s, i: "campana", n, d }));
    }
    return armar(84, 4, 128, ev);
  })();

  // --- "fanfarria": entrada de trompetas (una vez) ---
  const fanfarria = (() => {
    const ev = [
      { s: 0, i: "trompeta", n: [67, 64], d: 1 },
      { s: 1, i: "trompeta", n: [67, 64], d: 1 },
      { s: 2, i: "trompeta", n: [67, 64], d: 1 },
      { s: 3, i: "trompeta", n: [72, 64], d: 3 },
      { s: 3, i: "guitarron", n: 36, d: 3 },
      { s: 6, i: "trompeta", n: [76, 72], d: 2 },
      { s: 6, i: "guitarron", n: 43, d: 2 },
      { s: 8, i: "trompeta", n: [79, 76, 72], d: 8 },
      { s: 8, i: "guitarron", n: 36, d: 4 },
      { s: 8, i: "guitarra", n: [60, 64, 67, 72], d: 2 },
      { s: 8, i: "caja" }, { s: 8, i: "bombo" },
    ];
    return armar(160, 2, 18, ev, false);
  })();

  // --- "final": vals ranchero en 3/4 (corcheas), trompetas a dos voces ---
  const final = (() => {
    const ev = [];
    const prog = ["C", "C", "G", "G", "G", "G", "C", "C"];
    const raices = { C: [36, 43], G: [43, 38] }; // tónica y quinta para el guitarrón
    const guit = { C: [60, 64, 67], G: [59, 62, 67] };
    // melodía: [paso dentro del compás (6 por compás), nota, duración, armonía]
    const mel = [
      [[0, 67, 2, 64], [2, 72, 2, 67], [4, 76, 2, 72]],
      [[0, 79, 6, 76]],
      [[0, 77, 2, 74], [2, 76, 2, 72], [4, 74, 2, 71]],
      [[0, 71, 6, 67]],
      [[0, 74, 2, 71], [2, 79, 2, 74], [4, 77, 2, 74]],
      [[0, 74, 6, 71]],
      [[0, 72, 2, 67], [2, 76, 2, 72], [4, 74, 2, 71]],
      [[0, 72, 6, 64]],
    ];
    prog.forEach((acorde, b) => {
      const base = b * 6;
      ev.push({ s: base, i: "guitarron", n: raices[acorde][b % 2], d: 2 });
      ev.push({ s: base + 2, i: "guitarra", n: guit[acorde], d: 1 });
      ev.push({ s: base + 4, i: "guitarra", n: guit[acorde], d: 1 });
      mel[b].forEach(([s, n, d, a]) => ev.push({ s: base + s, i: "trompeta", n: [n, a], d }));
    });
    return armar(168, 2, 48, ev);
  })();

  const CANCIONES = { intro, juego, fanfarria, final };

  // ---------- secuenciador ----------
  const tick = () => {
    if (!cancion) return;
    const dPaso = 60 / cancion.bpm / cancion.subdiv;
    while (proximo < ctx.currentTime + 0.15) {
      cancion.porPaso[paso].forEach((ev) => tocarEvento(ev, proximo, dPaso));
      proximo += dPaso;
      paso++;
      if (paso >= cancion.largo) {
        paso = 0;
        if (!cancion.loop) {
          if (siguiente && CANCIONES[siguiente]) { cancion = CANCIONES[siguiente]; sonando = siguiente; siguiente = null; }
          else { detener(); return; }
        }
      }
    }
  };

  const detener = (fundido = 0.4) => {
    clearInterval(timer);
    timer = null;
    cancion = null;
    sonando = null;
    if (bus && ctx) {
      const viejo = bus;
      const t = ctx.currentTime;
      viejo.gain.cancelScheduledValues(t);
      viejo.gain.setValueAtTime(viejo.gain.value, t);
      viejo.gain.linearRampToValueAtTime(0, t + fundido);
      setTimeout(() => viejo.disconnect(), (fundido + 0.3) * 1000);
      bus = null;
    }
  };

  window.Musica = {
    iniciar(contexto) {
      if (ctx) return;
      ctx = contexto;
      ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    },
    tocar(nombre, luego = null) {
      if (!ctx || !CANCIONES[nombre]) return;
      if (sonando === nombre) return;
      detener(0.3);
      bus = ctx.createGain();
      bus.gain.setValueAtTime(0, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(VOLUMEN, ctx.currentTime + 0.6);
      bus.connect(ctx.destination);
      cancion = CANCIONES[nombre];
      sonando = nombre;
      siguiente = luego;
      paso = 0;
      proximo = ctx.currentTime + 0.08;
      tick();
      timer = setInterval(tick, 25);
    },
    parar: detener,
    get sonando() { return sonando; },
  };
})();
