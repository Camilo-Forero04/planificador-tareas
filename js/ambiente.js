"use strict";

// fondo dinamico segun estacion del anio (primavera, verano, otonio, invierno)
// y momento del dia (dia, tarde, noche)

(function () {
  const ESTACIONES = {
    spring: {
      nombre: "Primavera",
      icono: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="2.1"/><path d="M10 3.2c1.7 0 2.5 1.8 1.4 3.2-.4.5-1 .9-1.4 1.5-.4-.6-1-1-1.4-1.5C7.5 5 8.3 3.2 10 3.2z"/><path d="M16.5 8c.5 1.6-.9 3-2.6 2.5-.6-.2-1.2-.6-1.8-.8.6-.2 1.2-.6 1.8-.8 1.1-.4 2.2-.2 2.6-.9z"/><path d="M14 15.6c-1.4 1-3.1.1-3.2-1.6 0-.6.1-1.3.1-2 .4.5.9 1 1.4 1.4 1.3.9 2.3 1.4 1.7 2.2z"/><path d="M6 15.6c-.6-.8.4-1.3 1.7-2.2.5-.4 1-.9 1.4-1.4 0 .7.1 1.4.1 2-.1 1.7-1.8 2.6-3.2 1.6z"/><path d="M3.5 8c.4.7 1.5.5 2.6.9.6.2 1.2.6 1.8.8-.6.2-1.2.6-1.8.8-1.7.5-3.1-.9-2.6-2.5z"/></svg>`,
    },
    summer: {
      nombre: "Verano",
      icono: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="3.6"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4"/></svg>`,
    },
    autumn: {
      nombre: "Otoño",
      icono: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.8 4.2C10.5 4.2 5.6 6.8 4.6 12.2c-.3 1.7.6 3.2 2.2 3.4 5.4.7 9-3.6 9-11.4z"/><path d="M4.2 15.8L11.5 8.5"/></svg>`,
    },
    winter: {
      nombre: "Invierno",
      icono: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.5v15M3.5 6.25l13 7.5M16.5 6.25l-13 7.5"/><path d="M8.3 4.2L10 5.8l1.7-1.6M8.3 15.8L10 14.2l1.7 1.6"/></svg>`,
    },
  };

  const MOMENTOS = {
    day: {
      nombre: "Día",
      icono: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="3.4"/><path d="M10 3v1.6M10 15.4V17M3 10h1.6M15.4 10H17M5 5l1.1 1.1M13.9 13.9L15 15M15 5l-1.1 1.1M6.1 13.9L5 15"/></svg>`,
    },
    afternoon: {
      nombre: "Tarde",
      icono: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14.5h14"/><path d="M6.2 14.5a3.8 3.8 0 0 1 7.6 0"/><path d="M10 5.5v2M4.8 8.2l1.3 1.2M15.2 8.2l-1.3 1.2"/></svg>`,
    },
    night: {
      nombre: "Noche",
      icono: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.4 12.2A5.8 5.8 0 0 1 7.8 4.6a6 6 0 1 0 7.6 7.6z"/><path d="M14.5 4.2v2M13.5 5.2h2"/></svg>`,
    },
  };

  let timerId = null;

  function obtenerEstacion(fecha) {
    const mes = fecha.getMonth() + 1; // 1-12
    const dia = fecha.getDate();

    if (
      (mes === 3 && dia >= 20) ||
      mes === 4 ||
      mes === 5 ||
      (mes === 6 && dia <= 20)
    ) {
      return "spring";
    }
    if (
      (mes === 6 && dia >= 21) ||
      mes === 7 ||
      mes === 8 ||
      (mes === 9 && dia <= 21)
    ) {
      return "summer";
    }
    if (
      (mes === 9 && dia >= 22) ||
      mes === 10 ||
      mes === 11 ||
      (mes === 12 && dia <= 20)
    ) {
      return "autumn";
    }
    return "winter";
  }

  function obtenerMomentoDelDia(fecha) {
    const hora = fecha.getHours();
    if (hora >= 6 && hora < 17) return "day";
    if (hora >= 17 && hora < 20) return "afternoon";
    return "night";
  }

  function actualizarAmbiente(fecha = new Date()) {
    const estacion = obtenerEstacion(fecha);
    const momento = obtenerMomentoDelDia(fecha);

    document.body.dataset.season = estacion;
    document.body.dataset.time = momento;

    const badge = document.querySelector("#ambienteBadge");
    if (badge) {
      const infoEstacion = ESTACIONES[estacion];
      const infoMomento = MOMENTOS[momento];
      badge.innerHTML = `
        <span class="ambient-chip is-${estacion}">
          <span class="ambient-icon">${infoEstacion.icono}</span>
          <span class="ambient-label">${infoEstacion.nombre}</span>
        </span>
        <span class="ambient-sep" aria-hidden="true"></span>
        <span class="ambient-chip is-${momento}">
          <span class="ambient-icon">${infoMomento.icono}</span>
          <span class="ambient-label">${infoMomento.nombre}</span>
        </span>
      `;
      badge.setAttribute(
        "aria-label",
        `Estación ${infoEstacion.nombre}, ${infoMomento.nombre}`
      );
    }

    return { estacion, momento };
  }

  function iniciarAmbiente() {
    actualizarAmbiente();
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => actualizarAmbiente(), 60 * 1000);
  }

  window.actualizarAmbiente = actualizarAmbiente;
  window.iniciarAmbiente = iniciarAmbiente;
})();
