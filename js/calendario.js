"use strict";

// calendario sync con tareas y logros, con vista mensual, semanal y anual

(function () {
  const MESES = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];
  const MESES_CORTOS = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];
  const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  const DIAS_INICIAL = ["L", "M", "X", "J", "V", "S", "D"];

  const estado = {
    vista: "month", // "week" | "month" | "year"
    fechaRef: new Date(),
    fechaSeleccionada: null,
    items: [],
    limiteAlcanzado: false,
  };

  /* ---------- Utilidades de fechas (siempre en hora local) ---------- */

  function aISO(fecha) {
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, "0");
    const d = String(fecha.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function desdeISO(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function inicioDeSemana(fecha) {
    const copia = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
    const dia = (copia.getDay() + 6) % 7; // Lunes = 0, Domingo = 6
    copia.setDate(copia.getDate() - dia);
    return copia;
  }

  function agruparPorFecha(items) {
    const mapa = new Map();
    for (const item of items) {
      if (!item.dueDate) continue;
      if (!mapa.has(item.dueDate)) mapa.set(item.dueDate, []);
      mapa.get(item.dueDate).push(item);
    }
    return mapa;
  }

  function claseEstadoItem(item) {
    if (item.archivada || item.status === "COMPLETADA") return "is-done";
    if (typeof obtenerDiasRestantes === "function") {
      const dias = obtenerDiasRestantes(item.dueDate);
      if (dias <= 2) return "is-urgent";
    }
    return "is-active";
  }

  function etiquetaEstadoItem(item) {
    if (item.archivada) return "Archivada";
    if (item.status === "COMPLETADA") return "Completada";
    return "Por hacer";
  }

  /* ---------- Render de título de periodo ---------- */

  function textoPeriodo() {
    const ref = estado.fechaRef;
    if (estado.vista === "year") {
      return String(ref.getFullYear());
    }
    if (estado.vista === "month") {
      return `${MESES[ref.getMonth()]} ${ref.getFullYear()}`;
    }
    const inicio = inicioDeSemana(ref);
    const fin = new Date(inicio);
    fin.setDate(fin.getDate() + 6);

    const mismoMes = inicio.getMonth() === fin.getMonth();
    const mismoAnio = inicio.getFullYear() === fin.getFullYear();

    if (mismoMes) {
      return `${inicio.getDate()} – ${fin.getDate()} ${MESES_CORTOS[inicio.getMonth()]} ${inicio.getFullYear()}`;
    }
    if (mismoAnio) {
      return `${inicio.getDate()} ${MESES_CORTOS[inicio.getMonth()]} – ${fin.getDate()} ${MESES_CORTOS[fin.getMonth()]} ${inicio.getFullYear()}`;
    }
    return `${inicio.getDate()} ${MESES_CORTOS[inicio.getMonth()]} ${inicio.getFullYear()} – ${fin.getDate()} ${MESES_CORTOS[fin.getMonth()]} ${fin.getFullYear()}`;
  }

  /* ---------- Vista Mensual ---------- */

  function renderMensual(mapa, hoyISO) {
    const anio = estado.fechaRef.getFullYear();
    const mes = estado.fechaRef.getMonth();
    const primero = new Date(anio, mes, 1);
    const inicioGrid = inicioDeSemana(primero);

    const cabeceras = DIAS_SEMANA.map(
      (d) => `<div class="cal-weekday" role="columnheader">${d}</div>`
    ).join("");

    const celdas = [];
    for (let i = 0; i < 42; i++) {
      const fecha = new Date(inicioGrid);
      fecha.setDate(inicioGrid.getDate() + i);
      const iso = aISO(fecha);
      const fueraDeMes = fecha.getMonth() !== mes;
      const esHoy = iso === hoyISO;
      const seleccionada = iso === estado.fechaSeleccionada;
      const items = mapa.get(iso) || [];

      const visibles = items.slice(0, 2);
      const restantes = items.length - visibles.length;

      const chips = visibles
        .map(
          (item) =>
            `<span class="cal-chip ${claseEstadoItem(item)}" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>`
        )
        .join("");

      const mas =
        restantes > 0
          ? `<span class="cal-more">+${restantes} más</span>`
          : "";

      const dots = items
        .slice(0, 4)
        .map((item) => `<span class="cal-dot ${claseEstadoItem(item)}"></span>`)
        .join("");

      celdas.push(`
        <button
          type="button"
          class="cal-cell${fueraDeMes ? " is-outside" : ""}${esHoy ? " is-today" : ""}${seleccionada ? " is-selected" : ""}${items.length ? " has-items" : ""}"
          data-cal-date="${iso}"
          aria-pressed="${seleccionada}"
          aria-label="${fecha.getDate()} de ${MESES[fecha.getMonth()]} de ${fecha.getFullYear()}${items.length ? `, ${items.length} ${items.length === 1 ? "tarea" : "tareas"}` : ""}"
        >
          <span class="cal-day-num">${fecha.getDate()}</span>
          ${items.length ? `<span class="cal-dots" aria-hidden="true">${dots}</span>` : ""}
          <span class="cal-chips">${chips}${mas}</span>
        </button>
      `);
    }

    return `
      <div class="cal-month" role="grid" aria-label="${MESES[mes]} ${anio}">
        <div class="cal-weekdays" role="row">${cabeceras}</div>
        <div class="cal-days">${celdas.join("")}</div>
      </div>
    `;
  }

  /* ---------- Vista Semanal ---------- */

  function renderSemanal(mapa, hoyISO) {
    const inicio = inicioDeSemana(estado.fechaRef);
    const columnas = [];

    for (let i = 0; i < 7; i++) {
      const fecha = new Date(inicio);
      fecha.setDate(inicio.getDate() + i);
      const iso = aISO(fecha);
      const esHoy = iso === hoyISO;
      const seleccionada = iso === estado.fechaSeleccionada;
      const items = mapa.get(iso) || [];

      const lista = items.length
        ? items
            .map(
              (item) => `
              <div class="cal-week-item ${claseEstadoItem(item)}">
                <span class="cal-week-item-title">${escapeHtml(item.name)}</span>
                <span class="cal-week-item-status">${escapeHtml(etiquetaEstadoItem(item))}</span>
              </div>`
            )
            .join("")
        : `<p class="cal-week-empty">Sin tareas</p>`;

      columnas.push(`
        <div class="cal-week-col${esHoy ? " is-today" : ""}${seleccionada ? " is-selected" : ""}">
          <button
            type="button"
            class="cal-week-head"
            data-cal-date="${iso}"
            aria-pressed="${seleccionada}"
          >
            <span class="cal-week-name">${DIAS_SEMANA[i]}</span>
            <span class="cal-week-num">${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]}</span>
          </button>
          <div class="cal-week-body">${lista}</div>
        </div>
      `);
    }

    return `<div class="cal-week">${columnas.join("")}</div>`;
  }

  /* ---------- Vista Anual ---------- */

  function renderAnual(mapa, hoyISO) {
    const anio = estado.fechaRef.getFullYear();
    const mesesHtml = [];

    for (let mes = 0; mes < 12; mes++) {
      const primero = new Date(anio, mes, 1);
      const primerDiaSemana = (primero.getDay() + 6) % 7;
      const totalDias = new Date(anio, mes + 1, 0).getDate();

      let tareasDelMes = 0;
      const diasHtml = [];

      for (let e = 0; e < primerDiaSemana; e++) {
        diasHtml.push(`<span class="cal-mini-empty" aria-hidden="true"></span>`);
      }

      for (let d = 1; d <= totalDias; d++) {
        const iso = `${anio}-${String(mes + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const items = mapa.get(iso) || [];
        tareasDelMes += items.length;

        const esHoy = iso === hoyISO;
        const seleccionada = iso === estado.fechaSeleccionada;
        const estadoDia = items.length ? claseEstadoItem(items[0]) : "";

        diasHtml.push(`
          <button
            type="button"
            class="cal-mini-day${esHoy ? " is-today" : ""}${seleccionada ? " is-selected" : ""}${items.length ? ` has-items ${estadoDia}` : ""}"
            data-cal-date="${iso}"
            title="${d} ${MESES_CORTOS[mes]} ${anio}${items.length ? ` — ${items.length} ${items.length === 1 ? "tarea" : "tareas"}` : ""}"
            aria-label="${d} de ${MESES[mes]} de ${anio}${items.length ? `, ${items.length} ${items.length === 1 ? "tarea" : "tareas"}` : ""}"
          >${d}</button>
        `);
      }

      const iniciales = DIAS_INICIAL.map(
        (l) => `<span class="cal-mini-wk" aria-hidden="true">${l}</span>`
      ).join("");

      mesesHtml.push(`
        <div class="cal-year-card">
          <div class="cal-year-head">
            <button
              type="button"
              class="cal-year-month-btn"
              data-cal-open-month="${mes}"
            >
              ${MESES[mes]}
            </button>
            ${
              tareasDelMes > 0
                ? `<span class="cal-year-count">${tareasDelMes}</span>`
                : ""
            }
          </div>
          <div class="cal-mini-grid">
            ${iniciales}
            ${diasHtml.join("")}
          </div>
        </div>
      `);
    }

    return `<div class="cal-year">${mesesHtml.join("")}</div>`;
  }

  /* ---------- Panel de detalle del día seleccionado ---------- */

  function renderDetalleDia(mapa) {
    const detalleEl = document.querySelector("#calendarioDetalle");
    if (!detalleEl) return;

    if (!estado.fechaSeleccionada) {
      detalleEl.hidden = true;
      detalleEl.innerHTML = "";
      return;
    }

    const fecha = desdeISO(estado.fechaSeleccionada);
    const items = mapa.get(estado.fechaSeleccionada) || [];
    const fechaBonita = fecha.toLocaleDateString("es-CO", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const puedeAgendar =
      typeof esFechaValidaNoPasada === "function"
        ? esFechaValidaNoPasada(estado.fechaSeleccionada)
        : true;
    const limite =
      typeof MAX_TAREAS_ACTIVAS === "number" ? MAX_TAREAS_ACTIVAS : 5;
    const tituloDeshabilitado = estado.limiteAlcanzado
      ? ` title="Límite de ${limite} tareas activas alcanzado. Archiva o elimina una para agendar otra."`
      : "";

    const listaHtml = items.length
      ? `<ul class="cal-detail-list">
          ${items
            .map(
              (item) => `
              <li class="cal-detail-item ${claseEstadoItem(item)}">
                <div class="cal-detail-main">
                  <span class="cal-detail-title">${escapeHtml(item.name)}</span>
                  ${
                    item.description
                      ? `<p class="cal-detail-desc">${escapeHtml(item.description)}</p>`
                      : ""
                  }
                </div>
                <span class="cal-detail-badge">${escapeHtml(etiquetaEstadoItem(item))}</span>
              </li>`
            )
            .join("")}
        </ul>`
      : `<p class="cal-detail-empty">Sin notas ni pendientes anotados para esta fecha.</p>`;

    detalleEl.hidden = false;
    detalleEl.innerHTML = `
      <div class="cal-detail-head">
        <h3 class="cal-detail-date">${escapeHtml(fechaBonita)}</h3>
        <div class="cal-detail-actions">
          ${
            puedeAgendar
              ? `<button type="button" class="btn btn-brand-soft cal-detail-add" data-cal-plan="${estado.fechaSeleccionada}"${estado.limiteAlcanzado ? " disabled" : ""}${tituloDeshabilitado}>
                  + Agendar para este día
                </button>`
              : ""
          }
          <button type="button" class="cal-detail-close" data-cal-close-detail aria-label="Cerrar detalle del día">
            ✕
          </button>
        </div>
      </div>
      ${listaHtml}
    `;
  }

  /* ---------- Render maestro ---------- */

  function renderizar() {
    const cuerpo = document.querySelector("#calendarioCuerpo");
    const tituloPeriodo = document.querySelector("#calendarioPeriodo");
    if (!cuerpo || !tituloPeriodo) return;

    const hoyISO = aISO(new Date());
    const mapa = agruparPorFecha(estado.items);

    tituloPeriodo.textContent = textoPeriodo();

    document.querySelectorAll("[data-cal-view]").forEach((btn) => {
      const activo = btn.dataset.calView === estado.vista;
      btn.classList.toggle("is-active", activo);
      btn.setAttribute("aria-selected", String(activo));
    });

    if (estado.vista === "week") {
      cuerpo.innerHTML = renderSemanal(mapa, hoyISO);
    } else if (estado.vista === "year") {
      cuerpo.innerHTML = renderAnual(mapa, hoyISO);
    } else {
      cuerpo.innerHTML = renderMensual(mapa, hoyISO);
    }

    renderDetalleDia(mapa);
  }

  function moverPeriodo(direccion) {
    const ref = new Date(estado.fechaRef);
    if (estado.vista === "week") {
      ref.setDate(ref.getDate() + direccion * 7);
    } else if (estado.vista === "month") {
      ref.setDate(1);
      ref.setMonth(ref.getMonth() + direccion);
    } else {
      ref.setFullYear(ref.getFullYear() + direccion);
    }
    estado.fechaRef = ref;
    renderizar();
  }

  /* ---------- API pública ---------- */

  window.iniciarCalendario = function () {
    const seccion = document.querySelector("#calendario");
    if (!seccion) return;

    estado.fechaSeleccionada = aISO(new Date());

    seccion.addEventListener("click", (event) => {
      const btnVista = event.target.closest("[data-cal-view]");
      if (btnVista) {
        estado.vista = btnVista.dataset.calView;
        renderizar();
        return;
      }

      const btnNav = event.target.closest("[data-cal-nav]");
      if (btnNav) {
        const accion = btnNav.dataset.calNav;
        if (accion === "prev") moverPeriodo(-1);
        else if (accion === "next") moverPeriodo(1);
        else if (accion === "today") {
          estado.fechaRef = new Date();
          estado.fechaSeleccionada = aISO(new Date());
          renderizar();
        }
        return;
      }

      const btnMes = event.target.closest("[data-cal-open-month]");
      if (btnMes) {
        const mes = Number(btnMes.dataset.calOpenMonth);
        estado.fechaRef = new Date(estado.fechaRef.getFullYear(), mes, 1);
        estado.vista = "month";
        renderizar();
        return;
      }

      const btnDia = event.target.closest("[data-cal-date]");
      if (btnDia) {
        const iso = btnDia.dataset.calDate;
        estado.fechaSeleccionada = iso;
        if (estado.vista === "month") {
          const fecha = desdeISO(iso);
          if (fecha.getMonth() !== estado.fechaRef.getMonth()) {
            estado.fechaRef = new Date(fecha.getFullYear(), fecha.getMonth(), 1);
          }
        }
        renderizar();
        return;
      }

      if (event.target.closest("[data-cal-close-detail]")) {
        estado.fechaSeleccionada = null;
        renderizar();
        return;
      }

      const btnPlan = event.target.closest("[data-cal-plan]");
      if (btnPlan && !btnPlan.disabled && !estado.limiteAlcanzado) {
        const iso = btnPlan.dataset.calPlan;
        if (typeof window.abrirModalNuevaTarea === "function") {
          window.abrirModalNuevaTarea(iso);
        }
      }
    });

    renderizar();
  };

  window.actualizarCalendario = function (tasks = [], achievements = []) {
    const activas = tasks.map((t) => ({ ...t, archivada: false }));
    const archivadas = achievements.map((a) => ({ ...a, archivada: true }));
    estado.items = [...activas, ...archivadas];
    estado.limiteAlcanzado =
      typeof puedeAgregarTarea === "function"
        ? !puedeAgregarTarea(tasks)
        : tasks.length >= 5;
    renderizar();
  };
})();
