"use strict"; //habilita el tipado fuerte de js para evitar que js pase cosas que no queremos

// conecta todo

// Instancia central que administra los datos de tareas y logros en memoria y localStorage
const taskManager = new TaskManager();

// Espera a que el HTML termine de construirse para que todos los querySelector encuentren sus elementos
document.addEventListener("DOMContentLoaded", () => {
  // Referencias a los elementos del DOM que este controlador manipula (se cachean una sola vez al inicio)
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

  // Respeta la preferencia del sistema operativo si el usuario desactivó animaciones (accesibilidad)
  const reducirMovimiento = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const DURACION_ARCHIVAR = 240; // milisegundos que dura la animación CSS de salida antes de archivar

  // Estado interno de la interfaz (temporizador del toast y contexto cuando el modal está en modo edición)
  let undoTimer = null; // guarda el ID del setTimeout activo para poder cancelarlo si aparece otro toast
  let tareaEnEdicionId = null; // null = creando tarea nueva; número = ID de la tarea que se está editando
  let fechaOriginalEdicion = ""; // recuerda la fecha original para permitir guardar sin cambiarla aunque ya esté vencida

  // Puentes seguros hacia módulos externos: verifican que la función exista para no romper si falta algún script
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

  // Redibuja las tarjetas activas y mantiene sincronizados el límite del formulario, el calendario y el reloj
  const pintarTablero = () => {
    renderizarTareas(taskManager.tasks);
    const editando = tareaEnEdicionId !== null;
    actualizarEstadoLimiteFormulario(newTaskForm, taskManager.tasks, editando); // bloquea/desbloquea el form según el tope de tareas
    sincronizarCalendario();
    sincronizarReloj();
  };

  // Redibuja la sección de logros archivados (nuevo = true activa la animación de recién archivado)
  const pintarLogros = (nuevo = false) => {
    renderizarLogros(taskManager.achievements, nuevo);
    sincronizarCalendario();
  };

  // Arranca cada módulo auxiliar solo si su archivo JS fue cargado en el HTML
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

  // Limpia todos los mensajes de error por campo y la alerta general del formulario
  const limpiarErroresFormulario = () => {
    mostrarErrorCampo(inputObjetivo, "errorObjetivo", "");
    mostrarErrorCampo(inputTiempo, "errorTiempo", "");
    mostrarErrorCampo(inputRelevante, "errorRelevante", "");
    ocultarAlerta();
  };

  // Devuelve el modal a su estado limpio de "Nueva tarea" (usado al abrir en modo crear y al cerrar el modal)
  const restablecerModalCrear = () => {
    tareaEnEdicionId = null;
    fechaOriginalEdicion = "";
    if (newTaskForm) newTaskForm.reset();
    if (tituloFormulario) tituloFormulario.textContent = "Nueva tarea";
    if (textoSubmitTarea) textoSubmitTarea.textContent = "Agregar tarea";
    configurarFechaMinima(inputTiempo); // vuelve a exigir fecha >= hoy
    limpiarErroresFormulario();
    actualizarEstadoLimiteFormulario(newTaskForm, taskManager.tasks, false);
  };

  // Cierra el elemento nativo <dialog> solo si realmente está abierto
  const cerrarModalNuevaTarea = () => {
    if (modalNuevaTarea && modalNuevaTarea.open) {
      modalNuevaTarea.close();
    }
  };

  // Se expone en 'window' para que otros módulos (como calendario.js al pulsar "+ Agendar") puedan abrir el modal con una fecha prellenada
  window.abrirModalNuevaTarea = (fechaISO = "") => {
    if (!modalNuevaTarea || !puedeAgregarTarea(taskManager.tasks)) return; // no abre si ya se alcanzó el límite

    restablecerModalCrear();

    // Si viene una fecha desde el calendario, la precarga y dispara el evento 'input' manualmente para actualizar validaciones/iconos
    if (inputTiempo && fechaISO && !inputTiempo.disabled) {
      inputTiempo.value = fechaISO;
      inputTiempo.dispatchEvent(new Event("input", { bubbles: true }));
    }

    if (!modalNuevaTarea.open) {
      modalNuevaTarea.showModal(); // showModal() abre el <dialog> con backdrop y captura de foco/Escape
    }

    if (inputObjetivo && !inputObjetivo.disabled) {
      inputObjetivo.focus(); // lleva el cursor directo al primer campo para escribir de inmediato
    }
  };

  // Reutiliza el mismo modal en modo edición cargando los datos actuales de la tarea elegida
  const abrirModalEditarTarea = (taskId) => {
    if (!modalNuevaTarea || !newTaskForm) return;
    const task = taskManager.getTaskById(taskId);
    if (!task) return;

    tareaEnEdicionId = task.id;
    fechaOriginalEdicion = task.dueDate || "";

    limpiarErroresFormulario();
    actualizarEstadoLimiteFormulario(newTaskForm, taskManager.tasks, true); // editando = true habilita los campos aunque haya 5 tareas activas

    if (tituloFormulario) tituloFormulario.textContent = "Editar tarea";
    if (textoSubmitTarea) textoSubmitTarea.textContent = "Guardar cambios";

    if (inputTiempo) {
      // Si la tarea ya venció, quita el atributo 'min' para que el usuario pueda editar título/descripción sin ser obligado a cambiar la fecha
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

  // Configura el cierre del <dialog> al hacer clic en el fondo oscuro (backdrop) o en botones de cerrar, y limpia al cerrarse
  if (modalNuevaTarea) {
    modalNuevaTarea.addEventListener("click", (event) => {
      // En un <dialog>, hacer clic fuera del contenido hace que event.target sea el propio elemento <dialog>
      if (
        event.target === modalNuevaTarea ||
        event.target.closest("[data-action='close-modal']")
      ) {
        cerrarModalNuevaTarea();
      }
    });

    // El evento 'close' también se dispara al presionar la tecla Escape, garantizando que siempre se limpie el estado de edición
    modalNuevaTarea.addEventListener("close", () => {
      restablecerModalCrear();
    });
  }

  configurarFechaMinima(inputTiempo);

  /* limpiar y validar */

  // Limpia el error de cada campo en cuanto el usuario empieza a corregir lo escrito
  if (inputObjetivo) {
    inputObjetivo.addEventListener("input", () =>
      mostrarErrorCampo(inputObjetivo, "errorObjetivo", "")
    );
  }

  // En el campo de fecha valida en tiempo real que no sea pasada, excepto si conserva la fecha original al editar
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

  // Permite cerrar manualmente la alerta de validación haciendo clic en su botón de cierre
  if (alertaSmart) {
    alertaSmart.addEventListener("click", (event) => {
      if (event.target.closest("[data-action='close-alert']")) {
        ocultarAlerta();
      }
    });
  }

  /* enviar form */

  // Maneja tanto la creación de una tarea nueva como el guardado de cambios al editar
  if (newTaskForm && inputObjetivo && inputTiempo && inputRelevante) {
    newTaskForm.addEventListener("submit", (event) => {
      event.preventDefault(); // evita que el navegador recargue la página al enviar el formulario

      const estaEditando = tareaEnEdicionId !== null;

      // Doble verificación del límite al enviar (protege contra envíos por teclado o scripts externos)
      if (!estaEditando && !puedeAgregarTarea(taskManager.tasks)) {
        actualizarEstadoLimiteFormulario(newTaskForm, taskManager.tasks, false);
        return;
      }

      // trim() elimina espacios sobrantes al inicio y al final antes de validar y guardar
      const name = inputObjetivo.value.trim();
      const dueDate = inputTiempo.value.trim();
      const description = inputRelevante.value.trim();

      const { valido, errores } = validarFormularioTarea(
        { name, dueDate, description },
        { fechaPermitida: estaEditando ? fechaOriginalEdicion : "" } // autoriza la fecha vencida original solo en edición
      );

      mostrarErrorCampo(inputObjetivo, "errorObjetivo", errores.name);
      mostrarErrorCampo(inputTiempo, "errorTiempo", errores.dueDate);
      mostrarErrorCampo(inputRelevante, "errorRelevante", errores.description);

      // Si hay errores, avisa con la alerta y enfoca el primer campo inválido para agilizar la corrección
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

  // Delegación de eventos sobre el tablero: un solo listener atiende editar, completar, eliminar y archivar en cualquier tarjeta
  contenedorObjetivos.addEventListener("click", (event) => {
    // Abrir modal en modo edición
    const btnEdit = event.target.closest("[data-action='edit']");
    if (btnEdit) {
      const id = Number(btnEdit.dataset.taskId); // los atributos data-* siempre llegan como string, por eso se convierte a Number
      abrirModalEditarTarea(id);
      return;
    }

    // Alternar entre "Por hacer" y "Completada"
    const btnToggle = event.target.closest("[data-action='toggle-status']");
    if (btnToggle) {
      const id = Number(btnToggle.dataset.taskId);
      taskManager.toggleTaskStatus(id);
      taskManager.save();
      pintarTablero();
      return;
    }

    // Eliminar tarea y ofrecer 6 segundos para deshacer mediante un toast
    const btnDelete = event.target.closest("[data-action='delete']");
    if (btnDelete) {
      const taskId = Number(btnDelete.dataset.taskId);
      const removed = taskManager.deleteTask(taskId);
      if (!removed) return;

      taskManager.save();
      pintarTablero();

      if (undoTimer) clearTimeout(undoTimer); // cancela el temporizador anterior para que no cierre prematuramente este nuevo toast
      mostrarToastDeshacer(`Tarea "${removed.task.name}" eliminada.`, () => {
        if (!puedeAgregarTarea(taskManager.tasks)) return; // evita superar el límite si agregó otra tarea antes de pulsar Deshacer
        taskManager.restoreTask(removed.task, removed.index);
        taskManager.save();
        pintarTablero();
      });
      undoTimer = setTimeout(ocultarToast, 6000);
      return;
    }

    // Archivar tarea completada moviéndola a logros (con animación de salida si está permitida)
    const btnArchivar = event.target.closest("[data-action='archive']");
    if (btnArchivar) {
      const taskId = Number(btnArchivar.dataset.taskId);

      const archivar = () => {
        if (!taskManager.tasks.some((t) => t.id === taskId)) return; // evita doble archivado si el usuario hizo clic dos veces rápido
        taskManager.archiveTask(taskId);
        taskManager.save();
        pintarTablero();
        pintarLogros(true);
      };

      // Si el usuario prefiere menos movimiento, archiva de inmediato sin esperar la animación
      if (reducirMovimiento) {
        archivar();
        return;
      }

      const card = btnArchivar.closest(".task-card");
      if (card) card.classList.add("archivando"); // dispara la transición CSS de salida
      setTimeout(archivar, DURACION_ARCHIVAR); // espera a que termine la animación antes de quitar la tarjeta del DOM
    }
  });

  /* acciones en logros archivados (favoritos y eliminar) */

  // Delegación de eventos en la lista de logros archivados (mismo patrón que el tablero de tareas)
  if (listaLogros) {
    listaLogros.addEventListener("click", (event) => {
      // Marcar o desmarcar un logro como favorito para protegerlo de la purga automática
      const btnFav = event.target.closest("[data-action='toggle-favorite']");
      if (btnFav) {
        const achievementId = Number(btnFav.dataset.achievementId);
        const updated = taskManager.toggleAchievementFavorite(achievementId);
        if (!updated) return;
        taskManager.save();
        pintarLogros();
        return;
      }

      // Eliminar un logro archivado con opción de deshacer durante 6 segundos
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

  // Hidrata los datos guardados en localStorage y realiza el primer render completo de la app
  taskManager.load();
  pintarTablero();
  pintarLogros();
});
