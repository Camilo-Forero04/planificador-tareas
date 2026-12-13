"use strict";

// limitar a 5 tareas y bloquear form

const MAX_TAREAS_ACTIVAS = 5;

function puedeAgregarTarea(tasks) {
  return Array.isArray(tasks) && tasks.length < MAX_TAREAS_ACTIVAS;
}

function actualizarEstadoLimiteFormulario(form, tasks, estaEditando = false) {
  if (!form) return false;

  const limiteAlcanzado = !estaEditando && !puedeAgregarTarea(tasks);
  const panel = form.closest(".form-panel");
  const controles = form.querySelectorAll(
    "input, textarea, button:not([data-action='close-modal'])"
  );

  controles.forEach((control) => {
    control.disabled = limiteAlcanzado;
  });

  form.setAttribute("aria-disabled", String(limiteAlcanzado));
  if (panel) {
    panel.classList.toggle("is-disabled", limiteAlcanzado);
  }

  const alertaActual = document.querySelector("#alertaSmart .form-alert");
  if (limiteAlcanzado) {
    mostrarAlerta(
      `Alcanzaste el límite de ${MAX_TAREAS_ACTIVAS} tareas activas. Archiva o elimina una para agregar otra.`,
      "limit",
      false
    );
  } else if (alertaActual && alertaActual.classList.contains("is-limit")) {
    ocultarAlerta();
  }

  return limiteAlcanzado;
}
