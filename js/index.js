"use strict";

// conecta todo

const taskManager = new TaskManager();

document.addEventListener("DOMContentLoaded", () => {
  const modalNuevaTarea = document.querySelector("#modalNuevaTarea");
  const tituloFormulario = document.querySelector("#tituloFormulario");
  const textoSubmitTarea = document.querySelector("#textoSubmitTarea");
  const newTaskForm = document.querySelector("#newTaskForm");
  const inputObjetivo = document.querySelector("#inputObjetivo");
  const inputTiempo = document.querySelector("#inputTiempo");
  const inputRelevante = document.querySelector("#inputRelevante");
  const alertaSmart = document.querySelector("#alertaSmart");
  const contenedorObjetivos = document.querySelector("#contenedorObjetivos");
  const listaLogros = document.querySelector("#listaLogros");

  const reducirMovimiento = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const DURACION_ARCHIVAR = 240;

  let undoTimer = null;
  let tareaEnEdicionId = null;
  let fechaOriginalEdicion = "";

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
    const editando = tareaEnEdicionId !== null;
    actualizarEstadoLimiteFormulario(newTaskForm, taskManager.tasks, editando);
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

  const limpiarErroresFormulario = () => {
    mostrarErrorCampo(inputObjetivo, "errorObjetivo", "");
    mostrarErrorCampo(inputTiempo, "errorTiempo", "");
    mostrarErrorCampo(inputRelevante, "errorRelevante", "");
    ocultarAlerta();
  };

  const restablecerModalCrear = () => {
    tareaEnEdicionId = null;
    fechaOriginalEdicion = "";
    if (newTaskForm) newTaskForm.reset();
    if (tituloFormulario) tituloFormulario.textContent = "Nueva tarea";
    if (textoSubmitTarea) textoSubmitTarea.textContent = "Agregar tarea";
    configurarFechaMinima(inputTiempo);
    limpiarErroresFormulario();
    actualizarEstadoLimiteFormulario(newTaskForm, taskManager.tasks, false);
  };

  const cerrarModalNuevaTarea = () => {
    if (modalNuevaTarea && modalNuevaTarea.open) {
      modalNuevaTarea.close();
    }
  };

  window.abrirModalNuevaTarea = (fechaISO = "") => {
    if (!modalNuevaTarea || !puedeAgregarTarea(taskManager.tasks)) return;

    restablecerModalCrear();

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

  const abrirModalEditarTarea = (taskId) => {
    if (!modalNuevaTarea || !newTaskForm) return;
    const task = taskManager.getTaskById(taskId);
    if (!task) return;

    tareaEnEdicionId = task.id;
    fechaOriginalEdicion = task.dueDate || "";

    limpiarErroresFormulario();
    actualizarEstadoLimiteFormulario(newTaskForm, taskManager.tasks, true);

    if (tituloFormulario) tituloFormulario.textContent = "Editar tarea";
    if (textoSubmitTarea) textoSubmitTarea.textContent = "Guardar cambios";

    if (inputTiempo) {
      if (fechaOriginalEdicion && !esFechaValidaNoPasada(fechaOriginalEdicion)) {
        inputTiempo.removeAttribute("min");
      } else {
        configurarFechaMinima(inputTiempo);
      }
      inputTiempo.value = fechaOriginalEdicion;
      inputTiempo.dispatchEvent(new Event("input", { bubbles: true }));
    }

    if (inputObjetivo) {
      inputObjetivo.value = task.name || "";
      inputObjetivo.dispatchEvent(new Event("input", { bubbles: true }));
    }

    if (inputRelevante) {
      inputRelevante.value = task.description || "";
      inputRelevante.dispatchEvent(new Event("input", { bubbles: true }));
    }

    if (!modalNuevaTarea.open) {
      modalNuevaTarea.showModal();
    }

    if (inputObjetivo) {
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

    modalNuevaTarea.addEventListener("close", () => {
      restablecerModalCrear();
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
      const esMismaOriginal = Boolean(
        tareaEnEdicionId !== null && fechaOriginalEdicion && valor === fechaOriginalEdicion
      );
      if (valor && !esMismaOriginal && !esFechaValidaNoPasada(valor)) {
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

      const estaEditando = tareaEnEdicionId !== null;

      if (!estaEditando && !puedeAgregarTarea(taskManager.tasks)) {
        actualizarEstadoLimiteFormulario(newTaskForm, taskManager.tasks, false);
        return;
      }

      const name = inputObjetivo.value.trim();
      const dueDate = inputTiempo.value.trim();
      const description = inputRelevante.value.trim();

      const { valido, errores } = validarFormularioTarea(
        { name, dueDate, description },
        { fechaPermitida: estaEditando ? fechaOriginalEdicion : "" }
      );

      mostrarErrorCampo(inputObjetivo, "errorObjetivo", errores.name);
      mostrarErrorCampo(inputTiempo, "errorTiempo", errores.dueDate);
      mostrarErrorCampo(inputRelevante, "errorRelevante", errores.description);

      if (!valido) {
        const primerInvalido = errores.name
          ? inputObjetivo
          : errores.dueDate
            ? inputTiempo
            : inputRelevante;

        mostrarAlerta(
          estaEditando
            ? "Revisa los campos marcados antes de guardar los cambios."
            : "Revisa los campos marcados antes de agregar la tarea."
        );
        primerInvalido.focus();
        return;
      }

      ocultarAlerta();

      if (estaEditando) {
        taskManager.updateTask(tareaEnEdicionId, { name, description, dueDate });
      } else {
        taskManager.addTask(name, description, dueDate, "PORHACER");
      }

      taskManager.save();
      cerrarModalNuevaTarea();
      pintarTablero();
    });
  }

  /* acciones en las tarjetas */

  contenedorObjetivos.addEventListener("click", (event) => {
    const btnEdit = event.target.closest("[data-action='edit']");
    if (btnEdit) {
      const id = Number(btnEdit.dataset.taskId);
      abrirModalEditarTarea(id);
      return;
    }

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

  /* acciones en logros archivados (favoritos y eliminar) */

  if (listaLogros) {
    listaLogros.addEventListener("click", (event) => {
      const btnFav = event.target.closest("[data-action='toggle-favorite']");
      if (btnFav) {
        const achievementId = Number(btnFav.dataset.achievementId);
        const updated = taskManager.toggleAchievementFavorite(achievementId);
        if (!updated) return;
        taskManager.save();
        pintarLogros();
        return;
      }

      const btnDeleteLogro = event.target.closest("[data-action='delete-achievement']");
      if (btnDeleteLogro) {
        const achievementId = Number(btnDeleteLogro.dataset.achievementId);
        const removed = taskManager.deleteAchievement(achievementId);
        if (!removed) return;

        taskManager.save();
        pintarLogros();

        if (undoTimer) clearTimeout(undoTimer);
        mostrarToastDeshacer(`Logro "${removed.achievement.name}" eliminado.`, () => {
          taskManager.restoreAchievement(removed.achievement, removed.index);
          taskManager.save();
          pintarLogros();
        });
        undoTimer = setTimeout(ocultarToast, 6000);
      }
    });
  }

  /* carga */

  taskManager.load();
  pintarTablero();
  pintarLogros();
});
