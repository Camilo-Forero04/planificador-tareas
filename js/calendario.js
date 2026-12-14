"use strict";

// calendario sync con tareas y logros, con vista mensual, semanal y anual

// IIFE (Immediately Invoked Function Expression): función autoejecutable que crea un ámbito privado (aprovechando el scoope, lo de la funcion solo vive en la funcion).
// Evita que las variables internas (MESES, estado, etc.) contaminen el objeto global 'window' y choquen con otros archivos JS.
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

  //application state: El objeto actua como single source of truth. En lugar de leer el DOM constatemente para saber en que vista esta el usuario, la app consulta y modifica las propiedades de estado
  const estado = {
    vista: "month", // "week" | "month" | "year"
    fechaRef: new Date(), // Fecha ancla que determina qué mes, semana o año estamos mirando
    fechaSeleccionada: null, // Fecha en formato "YYYY-MM-DD" elegida por el usuario para ver su detalle
    items: [], // Lista unificada de tareas activas + logros archivados
    limiteAlcanzado: false, // Bandera booleana para deshabilitar el botón "+ Agendar" si se llegó al tope
  };

  /* ---------- Utilidades de fechas (siempre en hora local) ---------- */
  // Se construye manualmente (en vez de usar .toISOString()) para evitar que el cambio de zona horaria UTC atrase o adelante un día.
  function aISO(fecha) { // ISO 8601, estandar internacion para escribir fechas y horas
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, "0"); // los meses empiezan desde 0 como un array el padStart es para que sea de 2 digitos con un 0 por delante si es necesario
    const d = String(fecha.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  // Operación inversa: toma un texto "YYYY-MM-DD" y crea un objeto Date en hora local a las 00:00:00
  function desdeISO(iso) {
    const [y, m, d] = iso.split("-").map(Number); // Parte por "-" y convierte cada trozo a número
    return new Date(y, m - 1, d);
  }

  // Calcula el lunes de la semana a la que pertenece cualquier fecha dada
  function inicioDeSemana(fecha) {
    const copia = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()); // Clona la fecha limpia (sin horas) para no mutar la original
    const dia = (copia.getDay() + 6) % 7; // Lunes = 0, Domingo = 6 aritmetica modular (ciclo ciclico) tecnica utilizada para hacer que un indicie vuelva a empezar al llegar a un limite especifico
    copia.setDate(copia.getDate() - dia); // Retrocede tantos días como sea necesario hasta caer en Lunes 
    return copia;
  }

  function agruparPorFecha(items) {
    const mapa = new Map();
    for (const item of items) {
      if (!item.dueDate) continue; // Si el item no tiene fecha limite, salta al siguiente sin procesar
      if (!mapa.has(item.dueDate)) mapa.set(item.dueDate, []); // Si es la primera tarea de esa fecha, crea un arreglo vacio
      mapa.get(item.dueDate).push(item); // Agrega la tarea al arreglo correspondiente de su fecha
    }
    return mapa; // Retorna el mapa poblado con las fechas como claves y arreglos de tareas como valores
  }

  // Determina la clase CSS de estilo visual que tendra una tarea segun su urgencia o estado
  function claseEstadoItem(item) {
    if (item.archivada || item.status === "COMPLETADA") return "is-done"; // Si esta finalizada o en el archivo de logros, aplica estilo completado
    if (typeof obtenerDiasRestantes === "function") { // Guardián de seguridad: verifica si la funcion global de dias existe antes de invocarla
      const dias = obtenerDiasRestantes(item.dueDate);
      if (dias <= 2) return "is-urgent"; // Si faltan 2 o menos dias, marca la tarea como urgente
    }
    return "is-active"; // Estado por defecto para tareas pendientes normales
  }

  // Retorna el texto amigable para mostrar en las etiquetas de estado del calendario y tooltip
  function etiquetaEstadoItem(item) {
    if (item.archivada) return "Archivada";
    if (item.status === "COMPLETADA") return "Completada";
    return "Por hacer";
  }

  /* ---------- Render de título de periodo ---------- */

  // Construye el texto legible del encabezado del calendario según la vista activa (año, mes o rango semanal)
  function textoPeriodo() {
    const ref = estado.fechaRef;
    if (estado.vista === "year") {
      return String(ref.getFullYear());
    }
    if (estado.vista === "month") {
      return `${MESES[ref.getMonth()]} ${ref.getFullYear()}`;
    }
    // En vista semanal calcula del lunes (inicio) al domingo (+6 días) para armar el rango
    const inicio = inicioDeSemana(ref);
    const fin = new Date(inicio);
    fin.setDate(fin.getDate() + 6);

    const mismoMes = inicio.getMonth() === fin.getMonth();
    const mismoAnio = inicio.getFullYear() === fin.getFullYear();

    // Ajusta el formato para no repetir mes o año innecesariamente (ej. "12 – 18 oct 2026" vs "28 dic 2026 – 3 ene 2027")
    if (mismoMes) {
      return `${inicio.getDate()} – ${fin.getDate()} ${MESES_CORTOS[inicio.getMonth()]} ${inicio.getFullYear()}`;
    }
    if (mismoAnio) {
      return `${inicio.getDate()} ${MESES_CORTOS[inicio.getMonth()]} – ${fin.getDate()} ${MESES_CORTOS[fin.getMonth()]} ${inicio.getFullYear()}`;
    }
    return `${inicio.getDate()} ${MESES_CORTOS[inicio.getMonth()]} ${inicio.getFullYear()} – ${fin.getDate()} ${MESES_CORTOS[fin.getMonth()]} ${fin.getFullYear()}`;
  }

  /* ---------- Vista Mensual ---------- */

  // Genera la estructura HTML en formato de cuadrícula (grid) de 42 celdas para el mes actual
  function renderMensual(mapa, hoyISO) {
    const anio = estado.fechaRef.getFullYear(); // Extrae el año de la fecha de referencia guardada en el estado
    const mes = estado.fechaRef.getMonth(); // Extrae el mes activo (0 a 11)
    const primero = new Date(anio, mes, 1); // Instancia el primer dia del mes en hora local
    const inicioGrid = inicioDeSemana(primero);  // Obtiene el lunes inicial donde empieza a dibujarse la retícula

    const cabeceras = DIAS_SEMANA.map(
      (d) => `<div class="cal-weekday" role="columnheader">${d}</div>` // Mapea cada inicial a su contenedor con rol de encabezado
    ).join(""); // Une los divs creados eliminando comas para insertarlos directo en el DOM

    const celdas = [];
    // Recorre 42 iteraciones fijas (6 filas x 7 días) para garantizar que cualquier mes quepa en el grid sin importar en qué día empiece
    for (let i = 0; i < 42; i++) {
      const fecha = new Date(inicioGrid); // Clona la fecha base de inicio de la retícula
      fecha.setDate(inicioGrid.getDate() + i); // Le suma 'i' días para ir avanzando casilla por casilla
      const iso = aISO(fecha); // Convierte la fecha calculada al formato estándar "YYYY-MM-DD"
      const fueraDeMes = fecha.getMonth() !== mes; // Evalúa si la casilla pertenece al mes vecino (anterior o posterior)
      const esHoy = iso === hoyISO; // Comprueba si la casilla coincide con el día de hoy
      const seleccionada = iso === estado.fechaSeleccionada; // Verifica si es el día activo hecho clic por el usuario
      const items = mapa.get(iso) || []; // Obtiene del Map las tareas de esta fecha o asigna un arreglo vacío si no hay

      // Limita a máximo 2 etiquetas visibles por celda para que no se desborde el diseño del grid
      const visibles = items.slice(0, 2);
      const restantes = items.length - visibles.length;

      // Usa escapeHtml (previene ataques XSS (Cross-Site Scripting)) para sanitizar (Símbolo peligroso: < ➡️ Texto sanitizado: &lt; (significa Less Than)) el título de la tarea y evitar inyección de HTML/XSS
      const chips = visibles
        .map(
          (item) =>
            `<span class="cal-chip ${claseEstadoItem(item)}" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>`
        )
        .join("");

      // Muestra indicador "+N más" solo cuando hay tareas que no cupieron en los 2 chips
      const mas =
        restantes > 0
          ? `<span class="cal-more">+${restantes} más</span>`
          : "";

      // Puntos compactos (máx. 4) pensados para pantallas pequeñas donde los chips de texto se ocultan por CSS
      const dots = items
        .slice(0, 4)
        .map((item) => `<span class="cal-dot ${claseEstadoItem(item)}"></span>`)
        .join("");

      // Cada día es un <button> (accesible por teclado) con data-cal-date para identificar qué día se clicó sin crear 42 listeners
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

  // Genera 7 columnas (lunes a domingo) mostrando la lista completa de tareas de cada día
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

      // A diferencia de la vista mensual, aquí sí hay espacio para listar todas las tareas con su estado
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

  // Genera 12 mini-calendarios (uno por mes) con contador de tareas y acceso rápido al mes o al día
  function renderAnual(mapa, hoyISO) {
    const anio = estado.fechaRef.getFullYear();
    const mesesHtml = [];

    for (let mes = 0; mes < 12; mes++) {
      const primero = new Date(anio, mes, 1);
      const primerDiaSemana = (primero.getDay() + 6) % 7; // cuántos huecos vacíos dejar antes del día 1 (Lunes=0 .. Domingo=6)
      const totalDias = new Date(anio, mes + 1, 0).getDate(); // truco JS: el día 0 del mes siguiente devuelve el último día del mes actual (28, 29, 30 o 31)

      let tareasDelMes = 0;
      const diasHtml = [];

      // Inserta celdas vacías al inicio para alinear el día 1 en su columna correcta de la semana
      for (let e = 0; e < primerDiaSemana; e++) {
        diasHtml.push(`<span class="cal-mini-empty" aria-hidden="true"></span>`);
      }

      for (let d = 1; d <= totalDias; d++) {
        // Arma la clave ISO directo sin instanciar un Date por cada día (365 veces) para mayor ligereza
        const iso = `${anio}-${String(mes + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const items = mapa.get(iso) || [];
        tareasDelMes += items.length; // acumula el total del mes para el badge del encabezado

        const esHoy = iso === hoyISO;
        const seleccionada = iso === estado.fechaSeleccionada;
        const estadoDia = items.length ? claseEstadoItem(items[0]) : ""; // colorea el mini-día según el estado de su primera tarea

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

      // El botón del nombre del mes usa data-cal-open-month para saltar directo a la vista mensual de ese mes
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

  // Muestra debajo del calendario las tareas completas del día seleccionado y el botón "+ Agendar para este día"
  function renderDetalleDia(mapa) {
    const detalleEl = document.querySelector("#calendarioDetalle");
    if (!detalleEl) return;

    // Si no hay fecha seleccionada (ej. el usuario cerró el panel), lo oculta y limpia su contenido
    if (!estado.fechaSeleccionada) {
      detalleEl.hidden = true;
      detalleEl.innerHTML = "";
      return;
    }

    const fecha = desdeISO(estado.fechaSeleccionada);
    const items = mapa.get(estado.fechaSeleccionada) || [];
    // Formatea la fecha en español natural (ej. "domingo, 13 de diciembre de 2026")
    const fechaBonita = fecha.toLocaleDateString("es-CO", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    // Solo permite agendar tareas en hoy o fechas futuras (valida usando la función de validaciones-form.js si existe)
    const puedeAgendar =
      typeof esFechaValidaNoPasada === "function"
        ? esFechaValidaNoPasada(estado.fechaSeleccionada)
        : true;
    const limite =
      typeof MAX_TAREAS_ACTIVAS === "number" ? MAX_TAREAS_ACTIVAS : 5;
    // Tooltip explicativo cuando el botón queda deshabilitado por alcanzar el máximo de tareas activas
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

  // Punto único de redibujado: sincroniza título, pestañas de vista, cuerpo del calendario y panel de detalle a partir de 'estado'
  function renderizar() {
    const cuerpo = document.querySelector("#calendarioCuerpo");
    const tituloPeriodo = document.querySelector("#calendarioPeriodo");
    if (!cuerpo || !tituloPeriodo) return;

    const hoyISO = aISO(new Date());
    const mapa = agruparPorFecha(estado.items); // agrupa una sola vez por render para que las vistas consulten en O(1)

    tituloPeriodo.textContent = textoPeriodo();

    // Actualiza visualmente y para lectores de pantalla qué botón de vista (Semana/Mes/Año) está activo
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

  // Desplaza fechaRef hacia atrás (direccion = -1) o hacia adelante (+1) según la vista activa
  function moverPeriodo(direccion) {
    const ref = new Date(estado.fechaRef); // clona para no mutar el objeto actual antes de reasignar
    if (estado.vista === "week") {
      ref.setDate(ref.getDate() + direccion * 7);
    } else if (estado.vista === "month") {
      ref.setDate(1); // fija el día en 1 antes de cambiar de mes para evitar saltos (ej. 31 ene + 1 mes caería en marzo)
      ref.setMonth(ref.getMonth() + direccion);
    } else {
      ref.setFullYear(ref.getFullYear() + direccion);
    }
    estado.fechaRef = ref;
    renderizar();
  }

  /* ---------- API pública ---------- */

  // Se adjunta a 'window' para exponer solo la inicialización fuera de la IIFE y llamarla desde index.js
  window.iniciarCalendario = function () {
    const seccion = document.querySelector("#calendario");
    if (!seccion) return;

    estado.fechaSeleccionada = aISO(new Date()); // arranca con el día de hoy seleccionado en el panel de detalle

    // Delegación de eventos: un único listener en toda la sección captura clics incluso en elementos que se regeneran con innerHTML
    seccion.addEventListener("click", (event) => {
      // Cambio entre vista semanal, mensual y anual
      const btnVista = event.target.closest("[data-cal-view]");
      if (btnVista) {
        estado.vista = btnVista.dataset.calView;
        renderizar();
        return;
      }

      // Botones de navegación: anterior, siguiente o volver a "Hoy"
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

      // Desde la vista anual, hacer clic en un mes abre directamente ese mes en vista mensual
      const btnMes = event.target.closest("[data-cal-open-month]");
      if (btnMes) {
        const mes = Number(btnMes.dataset.calOpenMonth);
        estado.fechaRef = new Date(estado.fechaRef.getFullYear(), mes, 1);
        estado.vista = "month";
        renderizar();
        return;
      }

      // Selección de cualquier día para ver su detalle
      const btnDia = event.target.closest("[data-cal-date]");
      if (btnDia) {
        const iso = btnDia.dataset.calDate;
        estado.fechaSeleccionada = iso;
        // Si en vista mensual se clicó un día gris de un mes vecino, navega automáticamente a ese mes
        if (estado.vista === "month") {
          const fecha = desdeISO(iso);
          if (fecha.getMonth() !== estado.fechaRef.getMonth()) {
            estado.fechaRef = new Date(fecha.getFullYear(), fecha.getMonth(), 1);
          }
        }
        renderizar();
        return;
      }

      // Cierra el panel inferior de detalle limpiando la fecha seleccionada
      if (event.target.closest("[data-cal-close-detail]")) {
        estado.fechaSeleccionada = null;
        renderizar();
        return;
      }

      // Botón "+ Agendar para este día": abre el modal de nueva tarea prellenado con la fecha elegida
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

  // API pública llamada desde index.js cada vez que cambian tareas o logros para mantener el calendario sincronizado
  window.actualizarCalendario = function (tasks = [], achievements = []) {
    // Unifica ambas listas marcando con 'archivada' para que el calendario distinga visualmente logros de tareas activas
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
