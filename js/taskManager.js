"use strict";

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
    if (!removed) return;
    this.achievements.unshift({
      ...removed.task,
      achievedAt: new Date().toISOString(),
    });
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
        if (Array.isArray(parsed)) this.achievements = parsed;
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
