# CAMI PLANS

Aplicación web de productividad diseñada para vencer la procrastinación: cada tarea requiere definir un objetivo claro, una fecha límite válida y un primer paso concreto, integrando calendario, tablero bento por urgencia, temporizador Pomodoro, notas rápidas y fondos ambientales dinámicos.

**[Ver demo en vivo](https://camilo-forero04.github.io/planificador-tareas/)** · **[Diseño en Figma](https://www.figma.com/design/xV8xQt5cKzCTx0WfKWUUy9/Cami-Plans?node-id=8-154&t=HoyVpSDu2jnYHoBJ-1)** · **[Tablero en Trello](https://trello.com/invite/b/6ae24fd015cfe270225c0b1e/ATTIa5189eb13b17fea677979ce70790aeccAB709F40/planificador-tareas)**

---

## Qué hace

- **Calendario sincronizado:** vistas **semanal, mensual y anual** con indicadores por estado (*Urgente*, *Activa*, *Completada*) y panel de detalle diario para consultar o agendar tareas en cualquier fecha futura.
- **Tablero bento por urgencia (máx. 5 tareas activas):** ordena automáticamente las tareas por cercanía de vencimiento, adapta la composición del grid según la cantidad de pendientes (1 a 5) y bloquea el formulario al alcanzar el límite de enfoque.
- **Reloj multifunción en el panel lateral:** cuenta regresiva hacia la **próxima tarea**, cuenta regresiva al **próximo año** y temporizador **Pomodoro** (Enfoque 25 min, Descanso 5 min y Descanso largo 15 min) con aviso sonoro suave y contador diario de sesiones.
- **Archivo de logros y notas rápidas:** permite completar, reabrir, archivar logros en el historial lateral, deshacer eliminaciones accidentales mediante toast y guardar apuntes rápidos automáticamente.
- **Fondos dinámicos por estación y hora del día:** cambia automáticamente entre 12 ilustraciones optimizadas en WebP (*Primavera*, *Verano*, *Otoño*, *Invierno* × *Día*, *Tarde*, *Noche*) con overlay de legibilidad adaptativo, interfaz en glassmorfismo e indicador SVG en el navbar.
- **Persistencia 100% local:** guarda tareas, logros, preferencias del reloj, sesiones Pomodoro y notas rápidas en `localStorage`, sin backend ni dependencias externas.

## Estructura

```text
planificador-tareas/
├── index.html
├── assets/
│   └── og-image.png            # Imagen de vista previa Open Graph (1200×630)
├── public/
│   └── backgrounds/            # 12 fondos WebP ({season}-{timeOfDay}.webp)
├── css/
│   └── styles.css              # Diseño responsive, glassmorfismo y temas dinámicos
└── js/
    ├── taskManager.js          # Estado de tareas/logros y persistencia en localStorage
    ├── bento.js                # Cálculo de urgencia, fechas humanas y clases del tablero
    ├── calendario.js           # Calendario semanal, mensual y anual sincronizado
    ├── reloj.js                # Cuenta regresiva (tarea / año) y temporizador Pomodoro
    ├── notas.js                # Bloc de notas rápidas con autoguardado local
    ├── ambiente.js             # Detección de estación y hora del día + indicador SVG
    ├── validaciones-form.js    # Validación de campos y fecha mínima (hoy)
    ├── validaciones-tareas.js  # Límite de 5 tareas activas y bloqueo del formulario
    ├── ui.js                   # Render de tablero bento, logros, alertas y toast
    ├── iconos.js               # Iconos SVG y retroalimentación del formulario
    └── index.js                # Eventos y coordinación general
```

## Tecnologías

- HTML5 semántico y accesible (ARIA, `<dialog>`, landmarks)
- CSS3 (CSS Grid, variables personalizadas, glassmorfismo con `backdrop-filter`, diseño responsive)
- JavaScript (Vanilla ES6+, Web Audio API, `localStorage`)

## Uso local

Abre `index.html` directamente en tu navegador o levanta un servidor estático local:

```bash
python3 -m http.server 8000
```

## Autor

**Camilo Alexander Forero Mancilla**
