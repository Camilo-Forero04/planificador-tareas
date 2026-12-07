"use strict";

// notas rapidas persistidas en localStorage dentro del aside

(function () {
  const STORAGE_KEY = "camiPlansQuickNotes";

  function leerNotas() {
    try {
      return localStorage.getItem(STORAGE_KEY) || "";
    } catch {
      return "";
    }
  }

  function guardarNotas(texto) {
    try {
      localStorage.setItem(STORAGE_KEY, texto);
      return true;
    } catch {
      return false;
    }
  }

  function iniciarNotas() {
    const textarea = document.querySelector("#notasRapidas");
    const estadoEl = document.querySelector("#notasEstado");
    const contadorEl = document.querySelector("#notasContador");
    const btnLimpiar = document.querySelector("#btnLimpiarNotas");

    if (!textarea) return;

    let saveTimer = null;

    const actualizarUI = (mensajeEstado) => {
      const len = textarea.value.length;
      if (contadorEl) {
        contadorEl.textContent = `${len} ${len === 1 ? "carácter" : "caracteres"}`;
      }
      if (btnLimpiar) {
        btnLimpiar.disabled = len === 0;
      }
      if (estadoEl && typeof mensajeEstado === "string") {
        estadoEl.textContent = mensajeEstado;
      }
    };

    const inicial = leerNotas();
    textarea.value = inicial;
    actualizarUI(inicial ? "Guardado" : "Listo para escribir");

    textarea.addEventListener("input", () => {
      actualizarUI("Guardando...");
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        const ok = guardarNotas(textarea.value);
        actualizarUI(ok ? "Guardado" : "No se pudo guardar");
      }, 220);
    });

    if (btnLimpiar) {
      btnLimpiar.addEventListener("click", () => {
        if (saveTimer) clearTimeout(saveTimer);
        textarea.value = "";
        guardarNotas("");
        actualizarUI("Notas limpiadas");
        textarea.focus();
      });
    }
  }

  window.iniciarNotas = iniciarNotas;
})();
