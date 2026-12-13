"use strict";

const MAX_LOGROS_ARCHIVADOS = 5;

class TaskManager {
  constructor(currentId = 0) {
    this.tasks = [];
    this.achievements = [];
    this.currentId = currentId;
  }

  addTask(name, description, dueDate, status = "PORHACER", extras = {}) {
    this.currentId++;

    const nuevaTarea = {
      id: this.currentId,
      name: name,
      description: description,
      dueDate: dueDate,
      status: status,
      ...extras,
    };

    this.tasks.push(nuevaTarea);
    return nuevaTarea;
  }

  getTaskById(taskId) {
    return this.tasks.find((t) => t.id === taskId) || null;
  }

  updateTask(taskId, { name, description, dueDate } = {}) {
    const task = this.getTaskById(taskId);
    if (!task) return null;

    if (typeof name === "string") task.name = name;
    if (typeof description === "string") task.description = description;
    if (typeof dueDate === "string") task.dueDate = dueDate;

    return task;
  }

  toggleTaskStatus(taskId) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;
    task.status = task.status === "COMPLETADA" ? "PORHACER" : "COMPLETADA";
  }

  deleteTask(taskId) {
    const index = this.tasks.findIndex((t) => t.id === taskId);
    if (index === -1) return null;
    const [removed] = this.tasks.splice(index, 1);
    return { task: removed, index };
  }

  restoreTask(task, index = 0) {
    if (!task) return;
    const pos = Math.max(0, Math.min(index, this.tasks.length));
    this.tasks.splice(pos, 0, task);
  }

  archiveTask(taskId) {
    const removed = this.deleteTask(taskId);
    if (!removed) return null;

    const nuevoLogro = {
      ...removed.task,
      achievedAt: new Date().toISOString(),
      favorite: false,
    };

    this.achievements.unshift(nuevoLogro);

    // Mantiene un máximo de 5 logros archivados borrando los más viejos que no sean favoritos
    const descartados = [];
    while (this.achievements.length > MAX_LOGROS_ARCHIVADOS) {
      let indiceMasViejo = -1;
      for (let i = this.achievements.length - 1; i >= 1; i--) {
        if (!this.achievements[i].favorite) {
          indiceMasViejo = i;
          break;
        }
      }

      if (indiceMasViejo === -1) break;
      const [eliminado] = this.achievements.splice(indiceMasViejo, 1);
      descartados.push(eliminado);
    }

    return { achievement: nuevoLogro, pruned: descartados };
  }

  toggleAchievementFavorite(achievementId) {
    const logro = this.achievements.find((a) => a.id === achievementId);
    if (!logro) return null;
    logro.favorite = !logro.favorite;
    return logro;
  }

  deleteAchievement(achievementId) {
    const index = this.achievements.findIndex((a) => a.id === achievementId);
    if (index === -1) return null;
    const [removed] = this.achievements.splice(index, 1);
    return { achievement: removed, index };
  }

  restoreAchievement(achievement, index = 0) {
    if (!achievement) return;
    const pos = Math.max(0, Math.min(index, this.achievements.length));
    this.achievements.splice(pos, 0, achievement);
  }

  save() {
    localStorage.setItem("tasks", JSON.stringify(this.tasks));
    localStorage.setItem("achievements", JSON.stringify(this.achievements));
    localStorage.setItem("currentId", String(this.currentId));
  }

  load() {
    try {
      const tasks = localStorage.getItem("tasks");
      if (tasks) {
        const parsed = JSON.parse(tasks);
        if (Array.isArray(parsed)) this.tasks = parsed;
      }

      const achievements = localStorage.getItem("achievements");
      if (achievements) {
        const parsed = JSON.parse(achievements);
        if (Array.isArray(parsed)) {
          this.achievements = parsed.map((item) => ({
            ...item,
            favorite: Boolean(item.favorite),
          }));
        }
      }

      const currentId = localStorage.getItem("currentId");
      if (currentId) {
        const num = Number(currentId);
        if (!Number.isNaN(num)) this.currentId = num;
      }
    } catch {
      this.tasks = [];
      this.achievements = [];
      this.currentId = 0;
    }
  }
}
