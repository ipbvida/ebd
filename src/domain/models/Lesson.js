import { Activity } from "./Activity.js";

export class Lesson {
  constructor(data = {}) {
    this.id = data.id || crypto.randomUUID();
    this.title = data.title?.trim() || "";
    this.description = data.description?.trim() || "";
    this.room = data.room || "";
    this.type = data.type || "home";
    this.visibility = data.visibility || "public";
    this.activities = Array.isArray(data.activities) ? data.activities : [];
    this.published = Boolean(data.published);
    this.openDate = data.openDate || "";
    this.dueDate = data.dueDate || "";
    this.creatorId = data.creatorId || "";
    this.creatorName = data.creatorName || "";
    this.image = data.image || "";
    this.videoUrl = data.videoUrl || "";
    this.videoStart = data.videoStart || "00:00";
    this.videoEnd = data.videoEnd || "";
  }

  validate() {
    const errors = [];
    if (!this.title) errors.push("Informe o título da aula.");
    if (!this.room) errors.push("Selecione uma sala.");
    if (!["live", "home"].includes(this.type))
      errors.push("Formato de aula inválido.");
    if (!["public", "private"].includes(this.visibility))
      errors.push("Visibilidade inválida.");
    if (this.dueDate && this.openDate && this.dueDate < this.openDate)
      errors.push("O prazo final deve ser posterior à data de abertura.");
    this.activities.forEach((activity, index) => {
      Activity.validate(activity).forEach((error) =>
        errors.push(`Atividade ${index + 1}: ${error}`),
      );
    });
    return errors;
  }
}
