"use strict";

// conecta todo

const taskManager = new TaskManager();

document.addEventListener("DOMContentLoaded", () => {
  const modalNuevaTarea = document.querySelector("#modalNuevaTarea");
  const newTaskForm = document.querySelector("#newTaskForm");
  const inputObjetivo = document.querySelector("#inputObjetivo");
  const inputTiempo = document.querySelector("#inputTiempo");
  const inputRelevante = document.querySelector("#inputRelevante");
  const alertaSmart = document.querySelector("#alertaSmart");
  const contenedorObjetivos = document.querySelector("#contenedorObjetivos");

  const reducirMovimiento = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const DURACION_ARCHIVAR = 240;

  let undoTimer = null;

  const sincronizarCalendario = () => {
    if (typeof actualizarCalendario === "function") {
      actualizarCalendario(taskManager.tasks, taskManager.achievements);
    }
  };

  const sincronizarReloj = () => {
    if (typeof actualizarReloj === "function") {
      actualizarReloj(taskManager.tasks);
    }
  };

  const pintarTablero = () => {
    renderizarTareas(taskManager.tasks);
    actualizarEstadoLimiteFormulario(newTaskForm, taskManager.tasks);
    sincronizarCalendario();
    sincronizarReloj();
  };

  const pintarLogros = (nuevo = false) => {
    renderizarLogros(taskManager.achievements, nuevo);
    sincronizarCalendario();
  };

  if (typeof iniciarCalendario === "function") {
    iniciarCalendario();
  }

  if (typeof iniciarReloj === "function") {
    iniciarReloj();
  }

  if (typeof iniciarNotas === "function") {
    iniciarNotas();
  }

  if (typeof iniciarAmbiente === "function") {
    iniciarAmbiente();
  }

  const cerrarModalNuevaTarea = () => {
    if (modalNuevaTarea && modalNuevaTarea.open) {
      modalNuevaTarea.close();
    }
  };

  window.abrirModalNuevaTarea = (fechaISO = "") => {
    if (!modalNuevaTarea || !puedeAgregarTarea(taskManager.tasks)) return;

    if (inputTiempo && fechaISO && !inputTiempo.disabled) {
      inputTiempo.value = fechaISO;
      inputTiempo.dispatchEvent(new Event("input", { bubbles: true }));
    }

    if (!modalNuevaTarea.open) {
      modalNuevaTarea.showModal();
    }

    if (inputObjetivo && !inputObjetivo.disabled) {
      inputObjetivo.focus();
    }
  };

  if (modalNuevaTarea) {
    modalNuevaTarea.addEventListener("click", (event) => {
      if (
        event.target === modalNuevaTarea ||
        event.target.closest("[data-action='close-modal']")
      ) {
        cerrarModalNuevaTarea();
      }
    });
  }

  configurarFechaMinima(inputTiempo);

  /* limpiar y validar */

  if (inputObjetivo) {
    inputObjetivo.addEventListener("input", () =>
      mostrarErrorCampo(inputObjetivo, "errorObjetivo", "")
    );
  }

  if (inputTiempo) {
    inputTiempo.addEventListener("input", () => {
      const valor = inputTiempo.value.trim();
      if (valor && !esFechaValidaNoPasada(valor)) {
        mostrarErrorCampo(
          inputTiempo,
          "errorTiempo",
          "La fecha límite no puede ser anterior a hoy."
        );
      } else {
        mostrarErrorCampo(inputTiempo, "errorTiempo", "");
      }
    });
  }

  if (inputRelevante) {
    inputRelevante.addEventListener("input", () =>
      mostrarErrorCampo(inputRelevante, "errorRelevante", "")
    );
  }

  if (alertaSmart) {
    alertaSmart.addEventListener("click", (event) => {
      if (event.target.closest("[data-action='close-alert']")) {
        ocultarAlerta();
      }
    });
  }

  /* enviar form */

  if (newTaskForm && inputObjetivo && inputTiempo && inputRelevante) {
    newTaskForm.addEventListener("submit", (event) => {
      event.preventDefault();

      if (!puedeAgregarTarea(taskManager.tasks)) {
        actualizarEstadoLimiteFormulario(newTaskForm, taskManager.tasks);
        return;
      }

      const name = inputObjetivo.value.trim();
      const dueDate = inputTiempo.value.trim();
      const description = inputRelevante.value.trim();

      const { valido, errores } = validarFormularioTarea({
        name,
        dueDate,
        description,
      });

      mostrarErrorCampo(inputObjetivo, "errorObjetivo", errores.name);
      mostrarErrorCampo(inputTiempo, "errorTiempo", errores.dueDate);
      mostrarErrorCampo(inputRelevante, "errorRelevante", errores.description);

      if (!valido) {
        const primerInvalido = errores.name
          ? inputObjetivo
          : errores.dueDate
            ? inputTiempo
            : inputRelevante;

        mostrarAlerta("Revisa los campos marcados antes de agregar la tarea.");
        primerInvalido.focus();
        return;
      }

      ocultarAlerta();

      taskManager.addTask(name, description, dueDate, "PORHACER");
      taskManager.save();

      newTaskForm.reset();
      configurarFechaMinima(inputTiempo);
      pintarTablero();
      cerrarModalNuevaTarea();
    });
  }

  /* acciones en las tarjetas */

  contenedorObjetivos.addEventListener("click", (event) => {
    const btnToggle = event.target.closest("[data-action='toggle-status']");
    if (btnToggle) {
      const id = Number(btnToggle.dataset.taskId);
      taskManager.toggleTaskStatus(id);
      taskManager.save();
      pintarTablero();
      return;
    }

    const btnDelete = event.target.closest("[data-action='delete']");
    if (btnDelete) {
      const taskId = Number(btnDelete.dataset.taskId);
      const removed = taskManager.deleteTask(taskId);
      if (!removed) return;

      taskManager.save();
      pintarTablero();

      if (undoTimer) clearTimeout(undoTimer);
      mostrarToastDeshacer(`Tarea "${removed.task.name}" eliminada.`, () => {
        if (!puedeAgregarTarea(taskManager.tasks)) return;
        taskManager.restoreTask(removed.task, removed.index);
        taskManager.save();
        pintarTablero();
      });
      undoTimer = setTimeout(ocultarToast, 6000);
      return;
    }

    const btnArchivar = event.target.closest("[data-action='archive']");
    if (btnArchivar) {
      const taskId = Number(btnArchivar.dataset.taskId);

      const archivar = () => {
        if (!taskManager.tasks.some((t) => t.id === taskId)) return;
        taskManager.archiveTask(taskId);
        taskManager.save();
        pintarTablero();
        pintarLogros(true);
      };

      if (reducirMovimiento) {
        archivar();
        return;
      }

      const card = btnArchivar.closest(".task-card");
      if (card) card.classList.add("archivando");
      setTimeout(archivar, DURACION_ARCHIVAR);
    }
  });

  /* carga */

  taskManager.load();
  pintarTablero();
  pintarLogros();
});
