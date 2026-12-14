"use strict";

// validar campos y fecha

function obtenerFechaHoyISO() {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function esFechaValidaNoPasada(dueDate) {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    return false;
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const fechaIngresada = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(fechaIngresada.getTime())) {
    return false;
  }

  return fechaIngresada >= hoy;
}

function configurarFechaMinima(inputTiempo) {
  if (!inputTiempo) return;
  inputTiempo.min = obtenerFechaHoyISO();
}

function validarFormularioTarea({ name, dueDate, description }, opciones = {}) {
  const { fechaPermitida = "" } = opciones;
  const errores = {
    name: "",
    dueDate: "",
    description: "",
  };

  if (!name || !name.trim()) {
    errores.name = "Escribe un nombre claro para el objetivo.";
  }

  const fechaLimpia = dueDate ? dueDate.trim() : "";
  const esMismaFechaOriginal = Boolean(fechaPermitida && fechaLimpia === fechaPermitida);

  if (!fechaLimpia) {
    errores.dueDate = "Selecciona una fecha límite.";
  } else if (!esMismaFechaOriginal && !esFechaValidaNoPasada(fechaLimpia)) {
    errores.dueDate = "La fecha límite no puede ser anterior a hoy.";
  }

  if (!description || !description.trim()) {
    errores.description = "Describe el primer paso concreto para empezar.";
  }

  const valido = !errores.name && !errores.dueDate && !errores.description;
  return { valido, errores };
}
