"use strict";

// iconos.js — iconos vectoriales sobrios y retroalimentación de estado en el formulario.
// Sin animaciones en bucle infinito ni glows decorativos.

(function () {
  const SVGS = {
    nombre: `
      <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="10" cy="10" r="7" />
        <circle cx="10" cy="10" r="3" />
      </svg>`,
    fecha: `
      <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="4.5" width="14" height="12.5" rx="2" />
        <path d="M6.5 2.5v3M13.5 2.5v3M3 8.5h14" />
      </svg>`,
    descripcion: `
      <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 5.5h12M4 10h12M4 14.5h8" />
      </svg>`,
  };

  function montarIcono(nombre) {
    const contenedor = document.querySelector(`[data-icono="${nombre}"]`);
    if (contenedor && SVGS[nombre]) {
      contenedor.innerHTML = SVGS[nombre];
    }
    return contenedor;
  }

  function alResetear(input, callback) {
    if (input && input.form) {
      input.form.addEventListener("reset", () => setTimeout(callback, 0));
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const icNombre = montarIcono("nombre");
    const icFecha = montarIcono("fecha");
    const icDesc = montarIcono("descripcion");

    const inputObjetivo = document.querySelector("#inputObjetivo");
    const inputTiempo = document.querySelector("#inputTiempo");
    const inputDesc = document.querySelector("#inputRelevante");
    const contadorDesc = document.querySelector("#contadorDescripcion");
    const estadoUrgencia = document.querySelector("#estadoUrgencia");

    if (inputObjetivo && icNombre) {
      const actualizarNombre = () => {
        icNombre.classList.toggle("is-active", inputObjetivo.value.trim() !== "");
      };
      inputObjetivo.addEventListener("input", actualizarNombre);
      alResetear(inputObjetivo, actualizarNombre);
      actualizarNombre();
    }

    if (inputDesc && icDesc) {
      const actualizarDesc = () => {
        const len = inputDesc.value.trim().length;
        icDesc.classList.toggle("is-active", len > 0);
        if (contadorDesc) {
          contadorDesc.textContent = `${len} ${len === 1 ? "carácter" : "caracteres"}`;
        }
      };
      inputDesc.addEventListener("input", actualizarDesc);
      alResetear(inputDesc, actualizarDesc);
      actualizarDesc();
    }

    if (inputTiempo && icFecha) {
      const actualizarFecha = () => {
        const valor = inputTiempo.value;
        icFecha.classList.toggle("is-active", valor !== "");
        icFecha.classList.remove("is-urgent");

        if (!estadoUrgencia) return;
        estadoUrgencia.className = "urgency-hint";

        if (!valor || typeof obtenerDiasRestantes !== "function") {
          estadoUrgencia.textContent = "";
          return;
        }

        const dias = obtenerDiasRestantes(valor);
        if (dias <= 2) {
          icFecha.classList.add("is-urgent");
          estadoUrgencia.classList.add("is-urgent");
          estadoUrgencia.textContent =
            dias < 0 ? "Fecha vencida" : "Prioridad alta";
        } else if (dias <= 7) {
          estadoUrgencia.classList.add("is-soon");
          estadoUrgencia.textContent = "Esta semana";
        } else {
          estadoUrgencia.classList.add("is-normal");
          estadoUrgencia.textContent = "Planificada";
        }
      };

      inputTiempo.addEventListener("input", actualizarFecha);
      alResetear(inputTiempo, actualizarFecha);
      actualizarFecha();
    }
  });
})();
