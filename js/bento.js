"use strict";

function obtenerDiasRestantes(dueDate) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const fechaLimite = new Date(`${dueDate}T00:00:00`);
  return Math.ceil((fechaLimite - hoy) / (1000 * 60 * 60 * 24)); //math ceil redondeo hacia arriba
}

function obtenerNivelUrgencia(task) {
  if (task.status === "COMPLETADA") {
    return "done";
  }

  const dias = obtenerDiasRestantes(task.dueDate);
  if (dias <= 2) return "urgent";
  if (dias <= 7) return "soon";
  return "normal";
}

function calcularClaseBento(task) {
  if (task.status === "COMPLETADA") {
    return "prioridad-baja";
  }

  const diasRestantes = obtenerDiasRestantes(task.dueDate);

  if (diasRestantes <= 2) {
    return task.description.length > 100
      ? "prioridad-maxima"
      : "prioridad-media-ancha";
  }

  if (diasRestantes <= 7 && task.description.length > 120) {
    return "prioridad-media-ancha";
  }

  return "prioridad-baja";
}

function formatearFechaHumana(dueDate) {
  const dias = obtenerDiasRestantes(dueDate);

  if (dias < 0) return `Vencida hace ${Math.abs(dias)} d`;
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  if (dias <= 7) return `Faltan ${dias} días`;

  const fecha = new Date(`${dueDate}T00:00:00`);
  return fecha.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
  });
}
