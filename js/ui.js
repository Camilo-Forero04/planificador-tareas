"use strict";

// render tarjetas de tareas, logros, errores y toasts.

const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escapeHtml = (texto) =>
  String(texto).replace(/[&<>"']/g, (c) => ESCAPES[c]);

const ETIQUETA_ESTADO = {
  PORHACER: "Por hacer",
  COMPLETADA: "Completada",
};

const ICONOS = {
  check: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg>`,
  circle: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/></svg>`,
  reopen: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10a5.5 5.5 0 1 0 1.5-3.8L4.5 7.5"/><path d="M4.5 4v3.5H8"/></svg>`,
  archive: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5h14M4.5 6.5V16a1.5 1.5 0 0 0 1.5 1.5h8a1.5 1.5 0 0 0 1.5-1.5V6.5M2.5 3.5h15v3h-15zM8 10.5h4"/></svg>`,
  edit: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 3.5a2.1 2.1 0 0 1 3 3L7 16l-4 1 1-4 9.5-9.5z"/></svg>`,
  star: `<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.6l2.3 4.65 5.13.75-3.71 3.62.88 5.11L10 14.32l-4.6 2.41.88-5.11L2.57 8l5.13-.75L10 2.6z"/></svg>`,
  starFilled: `<svg viewBox="0 0 20 20" width="15" height="15" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.6l2.3 4.65 5.13.75-3.71 3.62.88 5.11L10 14.32l-4.6 2.41.88-5.11L2.57 8l5.13-.75L10 2.6z"/></svg>`,
  trash: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h12M8 6V4.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V6M6 6l.8 9.8a1.5 1.5 0 0 0 1.5 1.2h3.4a1.5 1.5 0 0 0 1.5-1.2L14 6"/></svg>`,
  close: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>`,
  clock: `<svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 6.5V10l2.5 1.5"/></svg>`,
};

/* alerta  */

function mostrarAlerta(mensaje, tipo = "error", cerrable = true) {
  const region = document.querySelector("#alertaSmart");
  if (!region) return;
  const claseTipo = tipo === "limit" ? " is-limit" : "";
  region.innerHTML = `
    <div class="form-alert${claseTipo}" role="alert">
      <span>${escapeHtml(mensaje)}</span>
      ${
        cerrable
          ? `<button type="button" class="form-alert-close" data-action="close-alert" aria-label="Cerrar alerta">
              ${ICONOS.close}
            </button>`
          : ""
      }
    </div>
  `;
}

function ocultarAlerta() {
  const region = document.querySelector("#alertaSmart");
  if (region) region.innerHTML = "";
}

function mostrarErrorCampo(inputEl, errorId, mensaje) {
  const errorEl = document.querySelector(`#${errorId}`);
  if (!inputEl || !errorEl) return;

  if (mensaje) {
    inputEl.setAttribute("aria-invalid", "true");
    errorEl.textContent = mensaje;
    errorEl.hidden = false;
  } else {
    inputEl.removeAttribute("aria-invalid");
    errorEl.textContent = "";
    errorEl.hidden = true;
  }
}

/* tareas  */

function ordenarTareasParaBento(tasks) {
  return [...tasks].sort((a, b) => {
    const aDone = a.status === "COMPLETADA" ? 1 : 0;
    const bDone = b.status === "COMPLETADA" ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const aDias = obtenerDiasRestantes(a.dueDate);
    const bDias = obtenerDiasRestantes(b.dueDate);
    return aDias - bDias;
  });
}

function plantillaTarjeta(task, esDestacada = false) {
  const completada = task.status === "COMPLETADA";
  const claseBento = esDestacada ? "prioridad-maxima" : calcularClaseBento(task);
  const nivel = obtenerNivelUrgencia(task);
  const textoEstado =
    !completada && nivel === "urgent"
      ? "Urgente"
      : ETIQUETA_ESTADO[task.status] || task.status;
  const fechaTexto = formatearFechaHumana(task.dueDate);

  return `
    <article class="task-card is-${nivel} ${claseBento}">
      <div class="task-card-head">
        <span class="status-badge">
          ${completada ? ICONOS.check : `<span class="status-dot" aria-hidden="true"></span>`}
          <span>${escapeHtml(textoEstado)}</span>
        </span>
        <span class="deadline-badge">
          ${ICONOS.clock}
          <span>${escapeHtml(fechaTexto)}</span>
        </span>
      </div>

      <div class="task-card-body">
        <h3 class="task-title">${escapeHtml(task.name)}</h3>
        <p class="task-desc">${escapeHtml(task.description)}</p>
        ${completada ? `<span class="case-stamp" aria-hidden="true">CASO CERRADO</span>` : ""}
      </div>

      <div class="task-card-actions">
        <div class="task-card-actions-main">
          <button
            type="button"
            class="btn btn-secondary"
            data-action="toggle-status"
            data-task-id="${task.id}"
          >
            ${completada ? ICONOS.reopen : ICONOS.circle}
            <span>${completada ? "Reabrir" : "Completar"}</span>
          </button>
          ${
            completada
              ? `<button
                  type="button"
                  class="btn btn-brand-soft"
                  data-action="archive"
                  data-task-id="${task.id}"
                >
                  ${ICONOS.archive}
                  <span>Archivar</span>
                </button>`
              : ""
          }
        </div>

        <div class="task-card-actions-secondary">
          <button
            type="button"
            class="btn btn-icon-edit"
            data-action="edit"
            data-task-id="${task.id}"
            aria-label="Editar tarea: ${escapeHtml(task.name)}"
            title="Editar tarea"
          >
            ${ICONOS.edit}
          </button>
          <button
            type="button"
            class="btn btn-icon-danger"
            data-action="delete"
            data-task-id="${task.id}"
            aria-label="Eliminar tarea: ${escapeHtml(task.name)}"
            title="Eliminar tarea"
          >
            ${ICONOS.trash}
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderizarTareas(tasks) {
  const contenedor = document.querySelector("#contenedorObjetivos");
  const contador = document.querySelector("#contadorTareas");
  const limite = typeof MAX_TAREAS_ACTIVAS === "number" ? MAX_TAREAS_ACTIVAS : 5;

  if (contador) contador.textContent = `${tasks.length} / ${limite}`;
  if (contenedor) contenedor.dataset.count = String(tasks.length);

  if (!tasks.length) {
    contenedor.innerHTML = `
      <div class="board-empty">
        <span class="board-empty-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <rect x="5" y="4" width="14" height="16" rx="2.5" />
            <path d="M9 2.5h6M9 10h6M9 14h4" />
          </svg>
        </span>
        <p class="board-empty-title">Tablero despejado</p>
        <p class="board-empty-copy">
          Sin pendientes en investigación. Elige una fecha en el calendario y clava tu primera nota.
        </p>
      </div>
    `;
    return;
  }

  const ordenadas = ordenarTareasParaBento(tasks);
  // Con 5 tareas en 3 columnas, destacar la primera llena las 6 celdas exactas sin huecos
  const destacarPrimera = ordenadas.length === 5 && ordenadas[0].status !== "COMPLETADA";

  contenedor.innerHTML = ordenadas
    .map((task, idx) => plantillaTarjeta(task, destacarPrimera && idx === 0))
    .join("");
}

/* logros */

function plantillaLogro(logro, esNuevo) {
  const fecha = new Date(logro.achievedAt).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const esFavorito = Boolean(logro.favorite);

  return `
    <li class="archive-item${esNuevo ? " es-nuevo" : ""}${esFavorito ? " is-favorite" : ""}">
      <span class="archive-item-icon" aria-hidden="true">${ICONOS.check}</span>
      <div class="archive-item-content">
        <div class="archive-item-head">
          <h3 class="archive-item-title">${escapeHtml(logro.name)}</h3>
          <div class="archive-item-actions">
            <button
              type="button"
              class="archive-action-btn archive-fav-btn${esFavorito ? " is-active" : ""}"
              data-action="toggle-favorite"
              data-achievement-id="${logro.id}"
              aria-pressed="${esFavorito}"
              aria-label="${esFavorito ? "Quitar de favoritos" : "Marcar como favorito"}: ${escapeHtml(logro.name)}"
              title="${esFavorito ? "Favorito (protegido contra borrado automático)" : "Marcar como favorito para evitar borrado automático"}"
            >
              ${esFavorito ? ICONOS.starFilled : ICONOS.star}
            </button>
            <button
              type="button"
              class="archive-action-btn archive-delete-btn"
              data-action="delete-achievement"
              data-achievement-id="${logro.id}"
              aria-label="Eliminar logro: ${escapeHtml(logro.name)}"
              title="Eliminar logro"
            >
              ${ICONOS.trash}
            </button>
          </div>
        </div>
        ${
          logro.description
            ? `<p class="archive-item-desc">${escapeHtml(logro.description)}</p>`
            : ""
        }
        <time class="archive-item-date" datetime="${escapeHtml(logro.achievedAt)}">
          Archivada el ${escapeHtml(fecha)}
        </time>
      </div>
    </li>
  `;
}

function renderizarLogros(logros, nuevo = false) {
  const contador = document.querySelector("#contadorLogros");
  const vacio = document.querySelector("#logrosVacio");
  const lista = document.querySelector("#listaLogros");
  const limite = typeof MAX_LOGROS_ARCHIVADOS === "number" ? MAX_LOGROS_ARCHIVADOS : 5;

  if (contador) contador.textContent = `${logros.length} / ${limite}`;
  if (vacio) vacio.hidden = logros.length > 0;
  if (lista) {
    lista.innerHTML = logros
      .map((logro, i) => plantillaLogro(logro, nuevo && i === 0))
      .join("");
  }
}

/* toast o deshacer */

function mostrarToastDeshacer(mensaje, onUndo) {
  const region = document.querySelector("#toastRegion");
  if (!region) return;

  region.innerHTML = `
    <div class="toast">
      <span>${escapeHtml(mensaje)}</span>
      <button type="button" class="toast-undo" data-action="undo-delete">Deshacer</button>
    </div>
  `;

  const btnUndo = region.querySelector("[data-action='undo-delete']");
  if (btnUndo) {
    btnUndo.addEventListener("click", () => {
      onUndo();
      ocultarToast();
    });
  }
}

function ocultarToast() {
  const region = document.querySelector("#toastRegion");
  if (region) region.innerHTML = "";
}
