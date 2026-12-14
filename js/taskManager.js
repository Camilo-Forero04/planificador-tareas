"use strict";

const MAX_LOGROS_ARCHIVADOS = 5; //limitar a 5 tareas en simulateno para mas focus

class TaskManager {
  constructor(currentId = 0) { //flexibilidad al iniciar, al instanciar, vendra con ID 0, se puede instanciar desde cualquier id por lo que facilita pruebas, ademas, se puede sincronizar facilmente con una API
    this.tasks = [];
    this.achievements = [];
    this.currentId = currentId;
  }

  addTask(name, description, dueDate, status = "PORHACER", extras = {}) { //se inicializa siempre en PORHACER por defecto. en extras prioridad...
    this.currentId++; // autoincremental

    const nuevaTarea = { 
      id: this.currentId, 
      name: name,
      description: description,
      dueDate: dueDate,
      status: status,
      ...extras, // Operador Spread o de propagacion, desempacan todas las propiedades que vienen del objeto extras
    };

    this.tasks.push(nuevaTarea); // se agrega al array 
    return nuevaTarea; //devuelve la tarea
  }

  getTaskById(taskId) {
    return this.tasks.find((t) => t.id === taskId) || null;
  } // R de read

  updateTask(taskId, { name, description, dueDate } = {}) {
    const task = this.getTaskById(taskId);
    if (!task) return null;

    if (typeof name === "string") task.name = name;
    if (typeof description === "string") task.description = description;
    if (typeof dueDate === "string") task.dueDate = dueDate;

    return task;
  } // U de update

  toggleTaskStatus(taskId) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return; // guard clause
    task.status = task.status === "COMPLETADA" ? "PORHACER" : "COMPLETADA"; // task.status va a ser igual a Completada si task.status esta en Por hacer, o Por hacer si task status esta en completada
  } 

  deleteTask(taskId) {
    const index = this.tasks.findIndex((t) => t.id === taskId); //devuelve la posicion del arrego
    if (index === -1) return null; // si devuelve -1 (no existe) y se hace un guard clause
    const [removed] = this.tasks.splice(index, 1); // extrae 1 elemento en esa posicion y desestructura el array resultante (aunque solo se borre un elemento splice devuelve el elemento eliminado siempre en array)
    return { task: removed, index }; // devuelve la tarea borrada y su posicion original para poder hacer "Undo"
  } // D de delete

  restoreTask(task, index = 0) {
    if (!task) return;
    const pos = Math.max(0, Math.min(index, this.tasks.length)); // clamping (encerrar index en un rango valido) Math.min evita pasarse del largo del array y Math.max evita índices negativos
    this.tasks.splice(pos, 0, task); // el '0' significa que no elimina nada, solo inserta la tarea en la posición 'pos'
  } // undo

  archiveTask(taskId) {
    const removed = this.deleteTask(taskId);
    if (!removed) return null;

    const nuevoLogro = {
      ...removed.task,
      achievedAt: new Date().toISOString(),
      favorite: false,
    };

    this.achievements.unshift(nuevoLogro); //empuja todos los elementos anteriores una posicion adelante y el nuevo queda primero 

    // Mantiene un máximo de 5 logros archivados borrando los más viejos que no sean favoritos
    const descartados = [];
    while (this.achievements.length > MAX_LOGROS_ARCHIVADOS) {
      let indiceMasViejo = -1;
      // Recorre de atrás hacia adelante (los más viejos están al final) y se detiene en i >= 1 para no tocar el índice 0 recién agregado
      for (let i = this.achievements.length - 1; i >= 1; i--) { 
        if (!this.achievements[i].favorite) { 
          indiceMasViejo = i; // guarda la posición del primer logro viejo que NO es favorito
          break; // corta el ciclo for apenas encuentra uno
        }
      }

      if (indiceMasViejo === -1) break; // guard clause: si todos los anteriores son favoritos, rompe el while para evitar bucle infinito
      const [eliminado] = this.achievements.splice(indiceMasViejo, 1); // extrae y desestructura el logro viejo seleccionado
      descartados.push(eliminado); // lo guarda en la lista de descartados
    }

    return { achievement: nuevoLogro, pruned: descartados }; // devuelve el nuevo logro y los que se tuvieron que purgar
  }

  // Marca o desmarca un logro como favorito (los favoritos nunca se purgan automáticamente al superar el límite)
  toggleAchievementFavorite(achievementId) {
    const logro = this.achievements.find((a) => a.id === achievementId);
    if (!logro) return null;
    logro.favorite = !logro.favorite; // invierte el booleano actual (true <-> false)
    return logro;
  }

  // Elimina un logro archivado y devuelve su copia + posición original para poder deshacer (mismo patrón que deleteTask)
  deleteAchievement(achievementId) {
    const index = this.achievements.findIndex((a) => a.id === achievementId);
    if (index === -1) return null;
    const [removed] = this.achievements.splice(index, 1);
    return { achievement: removed, index };
  }

  // Reemplaza un logro eliminado en su posición original al pulsar "Deshacer" (mismo clamping que restoreTask)
  restoreAchievement(achievement, index = 0) {
    if (!achievement) return;
    const pos = Math.max(0, Math.min(index, this.achievements.length));
    this.achievements.splice(pos, 0, achievement);
  }

  // Persiste tareas, logros y el contador de IDs en localStorage para no perder datos al recargar la página
  save() {
    localStorage.setItem("tasks", JSON.stringify(this.tasks)); // localStorage solo guarda texto, por eso se serializa a JSON
    localStorage.setItem("achievements", JSON.stringify(this.achievements));
    localStorage.setItem("currentId", String(this.currentId)); // guarda el último ID usado para que al recargar no se repitan IDs
  }

  // Recupera los datos guardados al iniciar la app, validando cada valor para que datos corruptos no rompan la interfaz
  load() {
    try {
      const tasks = localStorage.getItem("tasks");
      if (tasks) {
        const parsed = JSON.parse(tasks); // convierte el texto JSON de vuelta a estructura JS
        if (Array.isArray(parsed)) this.tasks = parsed; // verifica que realmente sea un array antes de asignarlo
      }

      const achievements = localStorage.getItem("achievements");
      if (achievements) {
        const parsed = JSON.parse(achievements);
        if (Array.isArray(parsed)) {
          // Normaliza cada logro antiguo asegurando que 'favorite' exista siempre como booleano
          this.achievements = parsed.map((item) => ({
            ...item,
            favorite: Boolean(item.favorite),
          }));
        }
      }

      const currentId = localStorage.getItem("currentId");
      if (currentId) {
        const num = Number(currentId);
        if (!Number.isNaN(num)) this.currentId = num; // evita guardar NaN si el valor en localStorage fue alterado
      }
    } catch {
      // Si el JSON está dañado o localStorage falla (ej. modo privado restringido), arranca limpio sin crashear
      this.tasks = [];
      this.achievements = [];
      this.currentId = 0;
    }
  }
}
