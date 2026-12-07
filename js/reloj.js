"use strict";

// reloj de cuenta regresiva con tres vistas: proxima tarea, proximo anio y pomodoro

(function () {
  const STORAGE_KEY = "clockView";
  const POMODORO_SESSIONS_KEY = "camiPlansPomodoroSessions";

  const MODOS_POMODORO = {
    focus: { etiqueta: "Enfoque", segundos: 25 * 60 },
    short: { etiqueta: "Descanso corto", segundos: 5 * 60 },
    long: { etiqueta: "Descanso largo", segundos: 15 * 60 },
  };

  const estado = {
    vista: "task", // "task" | "year" | "pomodoro"
    tareas: [],
    timerId: null,
    pomodoro: {
      modo: "focus", // "focus" | "short" | "long"
      duracionTotalSeg: MODOS_POMODORO.focus.segundos,
      restanteSeg: MODOS_POMODORO.focus.segundos,
      corriendo: false,
      finEnMs: null,
      sesionesHoy: 0,
    },
  };

  function fechaHoyClave() {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  }

  function cargarVistaGuardada() {
    try {
      const guardada = localStorage.getItem(STORAGE_KEY);
      if (guardada === "task" || guardada === "year" || guardada === "pomodoro") {
        estado.vista = guardada;
      }
    } catch {
      // ignorar si localStorage no esta disponible
    }
  }

  function guardarVista(vista) {
    try {
      localStorage.setItem(STORAGE_KEY, vista);
    } catch {
      // ignorar si localStorage no esta disponible
    }
  }

  function cargarSesionesPomodoro() {
    try {
      const raw = localStorage.getItem(POMODORO_SESSIONS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.fecha === fechaHoyClave() && Number.isFinite(parsed.cantidad)) {
        estado.pomodoro.sesionesHoy = Math.max(0, parsed.cantidad);
      }
    } catch {
      // ignorar si localStorage no esta disponible
    }
  }

  function guardarSesionesPomodoro() {
    try {
      localStorage.setItem(
        POMODORO_SESSIONS_KEY,
        JSON.stringify({
          fecha: fechaHoyClave(),
          cantidad: estado.pomodoro.sesionesHoy,
        })
      );
    } catch {
      // ignorar si localStorage no esta disponible
    }
  }

  function reproducirAvisoSuave() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const ahora = ctx.currentTime;
      // Campana metalica clasica de temporizador de cocina (3 toques)
      const golpes = [0, 0.14, 0.28];
      const armonicos = [
        { freq: 1567.98, gain: 0.08, dur: 0.42 }, // Sol6
        { freq: 3135.96, gain: 0.035, dur: 0.26 }, // Sol7
        { freq: 4186.01, gain: 0.018, dur: 0.16 }, // Do8 (brillo metalico)
      ];

      golpes.forEach((offset) => {
        armonicos.forEach(({ freq, gain: pico, dur }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, ahora + offset);
          gain.gain.setValueAtTime(0.0001, ahora + offset);
          gain.gain.exponentialRampToValueAtTime(pico, ahora + offset + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, ahora + offset + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ahora + offset);
          osc.stop(ahora + offset + dur + 0.02);
        });
      });
    } catch {
      // ignorar si el navegador bloquea audio sin interaccion
    }
  }

  function parsearFinDeDia(dueDate) {
    if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return null;
    const [anio, mes, dia] = dueDate.split("-").map(Number);
    const fecha = new Date(anio, mes - 1, dia, 23, 59, 59, 999);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
  }

  function formatearFechaCorta(dueDate) {
    const [anio, mes, dia] = dueDate.split("-").map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    return fecha.toLocaleDateString("es-CO", {
      day: "numeric",
      month: "short",
    });
  }

  function obtenerProximaTarea(tareas, ahora) {
    const pendientes = tareas
      .filter((t) => t && t.status !== "COMPLETADA")
      .map((task) => ({ task, fecha: parsearFinDeDia(task.dueDate) }))
      .filter((item) => item.fecha !== null);

    if (!pendientes.length) return null;

    const futuras = pendientes
      .filter((item) => item.fecha.getTime() > ahora.getTime())
      .sort((a, b) => a.fecha.getTime() - b.fecha.getTime());

    if (futuras.length) {
      return { ...futuras[0], vencida: false };
    }

    const vencidas = pendientes.sort(
      (a, b) => a.fecha.getTime() - b.fecha.getTime()
    );
    return { ...vencidas[0], vencida: true };
  }

  function descomponerTiempo(diffMs) {
    const totalSegundos = Math.max(0, Math.floor(diffMs / 1000));
    const dias = Math.floor(totalSegundos / 86400);
    const horas = Math.floor((totalSegundos % 86400) / 3600);
    const minutos = Math.floor((totalSegundos % 3600) / 60);
    const segundos = totalSegundos % 60;

    return {
      dias: String(dias).padStart(2, "0"),
      horas: String(horas).padStart(2, "0"),
      minutos: String(minutos).padStart(2, "0"),
      segundos: String(segundos).padStart(2, "0"),
    };
  }

  function formatearMMSS(totalSegundos) {
    const segs = Math.max(0, Math.ceil(totalSegundos));
    const min = Math.floor(segs / 60);
    const seg = segs % 60;
    return `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
  }

  function actualizarBotonesVista(seccion) {
    seccion.querySelectorAll("[data-clock-view]").forEach((btn) => {
      const activo = btn.dataset.clockView === estado.vista;
      btn.classList.toggle("is-active", activo);
      btn.setAttribute("aria-selected", String(activo));
    });
  }

  function escribirUnidades({ dias, horas, minutos, segundos }) {
    const elDias = document.querySelector("#relojDias");
    const elHoras = document.querySelector("#relojHoras");
    const elMinutos = document.querySelector("#relojMinutos");
    const elSegundos = document.querySelector("#relojSegundos");

    if (elDias) elDias.textContent = dias;
    if (elHoras) elHoras.textContent = horas;
    if (elMinutos) elMinutos.textContent = minutos;
    if (elSegundos) elSegundos.textContent = segundos;
  }

  /* ---------- Logica Pomodoro ---------- */

  function cambiarModoPomodoro(modo) {
    if (!MODOS_POMODORO[modo]) return;
    estado.pomodoro.modo = modo;
    estado.pomodoro.corriendo = false;
    estado.pomodoro.finEnMs = null;
    estado.pomodoro.duracionTotalSeg = MODOS_POMODORO[modo].segundos;
    estado.pomodoro.restanteSeg = MODOS_POMODORO[modo].segundos;
  }

  function ajustarMinutosManuales(minutos) {
    const mins = Math.max(1, Math.min(60, Math.round(minutos)));
    const p = estado.pomodoro;
    p.corriendo = false;
    p.finEnMs = null;
    p.duracionTotalSeg = mins * 60;
    p.restanteSeg = mins * 60;
  }

  function alternarPomodoro() {
    const p = estado.pomodoro;
    if (p.corriendo) {
      if (p.finEnMs) {
        p.restanteSeg = Math.max(0, Math.ceil((p.finEnMs - Date.now()) / 1000));
      }
      p.corriendo = false;
      p.finEnMs = null;
    } else {
      if (p.restanteSeg <= 0) {
        p.duracionTotalSeg = MODOS_POMODORO[p.modo].segundos;
        p.restanteSeg = p.duracionTotalSeg;
      }
      p.corriendo = true;
      p.finEnMs = Date.now() + p.restanteSeg * 1000;
    }
  }

  function reiniciarPomodoro() {
    const p = estado.pomodoro;
    p.corriendo = false;
    p.finEnMs = null;
    p.duracionTotalSeg = MODOS_POMODORO[p.modo].segundos;
    p.restanteSeg = p.duracionTotalSeg;
  }

  function actualizarTickPomodoro() {
    const p = estado.pomodoro;
    if (!p.corriendo || !p.finEnMs) return;

    const restante = Math.ceil((p.finEnMs - Date.now()) / 1000);
    if (restante > 0) {
      p.restanteSeg = restante;
      return;
    }

    // Fase completada
    p.corriendo = false;
    p.finEnMs = null;
    reproducirAvisoSuave();

    if (p.modo === "focus") {
      p.sesionesHoy += 1;
      guardarSesionesPomodoro();
      const siguiente = p.sesionesHoy % 4 === 0 ? "long" : "short";
      p.modo = siguiente;
      p.duracionTotalSeg = MODOS_POMODORO[siguiente].segundos;
      p.restanteSeg = p.duracionTotalSeg;
    } else {
      p.modo = "focus";
      p.duracionTotalSeg = MODOS_POMODORO.focus.segundos;
      p.restanteSeg = p.duracionTotalSeg;
    }
  }

  const DIAL_CX = 110;
  const DIAL_CY = 105;
  const DIAL_WEDGE_R = 68;
  const SVG_VIEWBOX_H = 214;
  const SVG_NS = "http://www.w3.org/2000/svg";

  function construirEscalaPomodoro() {
    const contenedor = document.querySelector("#kitchenTimerTicks");
    if (!contenedor || contenedor.childElementCount > 0) return;

    const frag = document.createDocumentFragment();

    for (let min = 0; min < 60; min += 5) {
      const esCardinal = min % 15 === 0;
      const esCero = min === 0;
      const rad = ((min * 6) * Math.PI) / 180;
      const sin = Math.sin(rad);
      const cos = Math.cos(rad);

      const rExt = 65;
      const rInt = esCardinal ? 57 : 60;

      const linea = document.createElementNS(SVG_NS, "line");
      linea.setAttribute("x1", (DIAL_CX + rInt * sin).toFixed(2));
      linea.setAttribute("y1", (DIAL_CY - rInt * cos).toFixed(2));
      linea.setAttribute("x2", (DIAL_CX + rExt * sin).toFixed(2));
      linea.setAttribute("y2", (DIAL_CY - rExt * cos).toFixed(2));
      linea.setAttribute(
        "class",
        `kitchen-timer-tick${esCardinal ? " is-major" : ""}${esCero ? " is-zero" : ""}`
      );
      frag.appendChild(linea);

      if (esCardinal) {
        const rNum = 46;
        const texto = document.createElementNS(SVG_NS, "text");
        texto.setAttribute("x", (DIAL_CX + rNum * sin).toFixed(2));
        texto.setAttribute("y", (DIAL_CY - rNum * cos).toFixed(2));
        texto.setAttribute("text-anchor", "middle");
        texto.setAttribute("dominant-baseline", "central");
        texto.setAttribute(
          "class",
          `kitchen-timer-num${esCero ? " is-zero" : ""}`
        );
        texto.textContent = String(min);
        frag.appendChild(texto);
      }
    }

    contenedor.appendChild(frag);
  }

  function calcularPathSector(anguloDeg) {
    if (anguloDeg <= 0.05) return "";
    if (anguloDeg >= 359.95) {
      return `M ${DIAL_CX} ${DIAL_CY - DIAL_WEDGE_R} A ${DIAL_WEDGE_R} ${DIAL_WEDGE_R} 0 1 1 ${(DIAL_CX - 0.01).toFixed(2)} ${DIAL_CY - DIAL_WEDGE_R} Z`;
    }
    const rad = (anguloDeg * Math.PI) / 180;
    const x = DIAL_CX + DIAL_WEDGE_R * Math.sin(rad);
    const y = DIAL_CY - DIAL_WEDGE_R * Math.cos(rad);
    const largeArc = anguloDeg > 180 ? 1 : 0;
    return `M ${DIAL_CX} ${DIAL_CY} L ${DIAL_CX} ${DIAL_CY - DIAL_WEDGE_R} A ${DIAL_WEDGE_R} ${DIAL_WEDGE_R} 0 ${largeArc} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
  }

  function renderizarPomodoro(seccion, panel, subtitulo) {
    const p = estado.pomodoro;
    const modoInfo = MODOS_POMODORO[p.modo];
    const elTiempo = document.querySelector("#pomodoroTiempo");
    const elProgreso = document.querySelector("#pomodoroProgreso");
    const elWedge = document.querySelector("#kitchenTimerWedge");
    const elKnob = document.querySelector("#kitchenTimerKnob");
    const elKitchenTimer = document.querySelector("#kitchenTimer");
    const btnToggle = document.querySelector("#btnPomodoroToggle");

    if (elTiempo) {
      elTiempo.textContent = formatearMMSS(p.restanteSeg);
    }

    const minutosRestantes = Math.max(0, Math.min(60, p.restanteSeg / 60));
    const anguloDeg = (minutosRestantes / 60) * 360;

    if (elWedge) {
      elWedge.setAttribute("d", calcularPathSector(anguloDeg));
    }

    if (elKnob) {
      elKnob.style.transform = `rotate(${anguloDeg.toFixed(2)}deg)`;
    }

    if (elKitchenTimer) {
      const minsRedondeados = Math.max(0, Math.ceil(minutosRestantes));
      elKitchenTimer.setAttribute("aria-valuenow", String(minsRedondeados));
      elKitchenTimer.setAttribute(
        "aria-valuetext",
        `${minsRedondeados} ${minsRedondeados === 1 ? "minuto" : "minutos"}`
      );
    }

    if (elProgreso) {
      const total = Math.max(1, p.duracionTotalSeg);
      const transcurrido = Math.max(0, total - p.restanteSeg);
      const porcentaje = Math.min(100, (transcurrido / total) * 100);
      elProgreso.style.width = `${porcentaje}%`;
    }

    if (btnToggle) {
      btnToggle.textContent = p.corriendo
        ? "Pausar"
        : p.restanteSeg < p.duracionTotalSeg
          ? "Reanudar"
          : "Iniciar";
    }

    seccion.querySelectorAll("[data-pomodoro-mode]").forEach((btn) => {
      const activo = btn.dataset.pomodoroMode === p.modo;
      btn.classList.toggle("is-active", activo);
      btn.setAttribute("aria-pressed", String(activo));
    });

    if (subtitulo) {
      const sesionTexto = `${p.sesionesHoy} ${p.sesionesHoy === 1 ? "sesión" : "sesiones"} hoy`;
      subtitulo.textContent = `${modoInfo.etiqueta} · ${sesionTexto}`;
    }

    if (panel) {
      panel.classList.remove("is-urgent", "is-empty", "is-year");
      panel.classList.add("is-pomodoro");
      panel.classList.toggle("is-pomodoro-running", p.corriendo);
      panel.classList.toggle("is-pomodoro-break", p.modo !== "focus");
    }
  }

  function renderizar() {
    const seccion = document.querySelector("#reloj");
    if (!seccion) return;

    actualizarTickPomodoro();

    const panel = seccion.querySelector(".clock-panel");
    const subtitulo = document.querySelector("#relojSubtitulo");
    const relojDisplay = document.querySelector("#relojDisplay");
    const pomodoroDisplay = document.querySelector("#pomodoroDisplay");
    const ahora = new Date();

    actualizarBotonesVista(seccion);

    const esPomodoro = estado.vista === "pomodoro";
    if (relojDisplay) relojDisplay.hidden = esPomodoro;
    if (pomodoroDisplay) pomodoroDisplay.hidden = !esPomodoro;

    if (esPomodoro) {
      renderizarPomodoro(seccion, panel, subtitulo);
      return;
    }

    if (panel) {
      panel.classList.remove("is-pomodoro", "is-pomodoro-running", "is-pomodoro-break");
    }

    if (estado.vista === "year") {
      const anioSiguiente = ahora.getFullYear() + 1;
      const objetivo = new Date(anioSiguiente, 0, 1, 0, 0, 0, 0);
      const partes = descomponerTiempo(objetivo.getTime() - ahora.getTime());

      escribirUnidades(partes);
      if (subtitulo) {
        subtitulo.textContent = `Falta para el 1 de enero de ${anioSiguiente}`;
      }
      if (panel) {
        panel.classList.remove("is-urgent", "is-empty");
        panel.classList.add("is-year");
      }
      return;
    }

    if (panel) panel.classList.remove("is-year");

    const proxima = obtenerProximaTarea(estado.tareas, ahora);

    if (!proxima) {
      escribirUnidades({ dias: "00", horas: "00", minutos: "00", segundos: "00" });
      if (subtitulo) {
        subtitulo.textContent = estado.tareas.length
          ? "Todas las tareas activas están completadas"
          : "Sin tareas pendientes";
      }
      if (panel) {
        panel.classList.remove("is-urgent");
        panel.classList.add("is-empty");
      }
      return;
    }

    if (proxima.vencida) {
      escribirUnidades({ dias: "00", horas: "00", minutos: "00", segundos: "00" });
      if (subtitulo) {
        subtitulo.textContent = `Vencida · ${proxima.task.name}`;
      }
      if (panel) {
        panel.classList.remove("is-empty");
        panel.classList.add("is-urgent");
      }
      return;
    }

    const diffMs = proxima.fecha.getTime() - ahora.getTime();
    const partes = descomponerTiempo(diffMs);
    const fechaCorta = formatearFechaCorta(proxima.task.dueDate);
    const esUrgente = diffMs <= 48 * 60 * 60 * 1000;

    escribirUnidades(partes);
    if (subtitulo) {
      subtitulo.textContent = `${proxima.task.name} · ${fechaCorta}`;
    }
    if (panel) {
      panel.classList.remove("is-empty");
      panel.classList.toggle("is-urgent", esUrgente);
    }
  }

  function iniciarInteraccionDial() {
    const timerEl = document.querySelector("#kitchenTimer");
    const svgEl = document.querySelector("#kitchenTimerSvg");
    if (!timerEl || !svgEl) return;

    let arrastrando = false;

    function aplicarDesdePuntero(event) {
      const rect = svgEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * (DIAL_CY / SVG_VIEWBOX_H);
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      const minutos = Math.round((deg / 360) * 60);
      ajustarMinutosManuales(minutos === 0 ? 60 : minutos);
      renderizar();
    }

    timerEl.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      if (event.target.closest(".kitchen-timer-readout")) return;
      arrastrando = true;
      timerEl.classList.add("is-dragging");
      timerEl.setPointerCapture(event.pointerId);
      aplicarDesdePuntero(event);
    });

    timerEl.addEventListener("pointermove", (event) => {
      if (!arrastrando) return;
      aplicarDesdePuntero(event);
    });

    function finalizarArrastre(event) {
      if (!arrastrando) return;
      arrastrando = false;
      timerEl.classList.remove("is-dragging");
      if (timerEl.hasPointerCapture(event.pointerId)) {
        timerEl.releasePointerCapture(event.pointerId);
      }
    }

    timerEl.addEventListener("pointerup", finalizarArrastre);
    timerEl.addEventListener("pointercancel", finalizarArrastre);

    timerEl.addEventListener("keydown", (event) => {
      const minsActuales = Math.max(1, Math.round(estado.pomodoro.restanteSeg / 60));
      let delta = 0;
      if (event.key === "ArrowUp" || event.key === "ArrowRight") delta = 1;
      else if (event.key === "ArrowDown" || event.key === "ArrowLeft") delta = -1;
      else if (event.key === "PageUp") delta = 5;
      else if (event.key === "PageDown") delta = -5;
      else return;

      event.preventDefault();
      ajustarMinutosManuales(minsActuales + delta);
      renderizar();
    });
  }

  function iniciarReloj() {
    const seccion = document.querySelector("#reloj");
    if (!seccion) return;

    cargarVistaGuardada();
    cargarSesionesPomodoro();
    construirEscalaPomodoro();
    iniciarInteraccionDial();

    seccion.addEventListener("click", (event) => {
      const btnVista = event.target.closest("[data-clock-view]");
      if (btnVista) {
        const nuevaVista = btnVista.dataset.clockView;
        if (nuevaVista !== "task" && nuevaVista !== "year" && nuevaVista !== "pomodoro") return;
        if (nuevaVista === estado.vista) return;

        estado.vista = nuevaVista;
        guardarVista(nuevaVista);
        renderizar();
        return;
      }

      const btnModo = event.target.closest("[data-pomodoro-mode]");
      if (btnModo) {
        cambiarModoPomodoro(btnModo.dataset.pomodoroMode);
        renderizar();
        return;
      }

      const btnAccion = event.target.closest("[data-pomodoro-action]");
      if (btnAccion) {
        const accion = btnAccion.dataset.pomodoroAction;
        if (accion === "toggle") alternarPomodoro();
        else if (accion === "reset") reiniciarPomodoro();
        renderizar();
      }
    });

    renderizar();

    if (estado.timerId) clearInterval(estado.timerId);
    estado.timerId = setInterval(renderizar, 1000);
  }

  function actualizarReloj(tareas = []) {
    estado.tareas = Array.isArray(tareas) ? tareas : [];
    renderizar();
  }

  window.iniciarReloj = iniciarReloj;
  window.actualizarReloj = actualizarReloj;
})();
