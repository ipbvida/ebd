export class Room {
  constructor(data = {}) {
    this.id = data.id || crypto.randomUUID();
    this.name = data.name?.trim() || "";
    this.description = data.description?.trim() || "";
    this.ageGroup = data.ageGroup || "";
    this.age = data.age || data.ageGroup || "";
    this.image = data.image || "";
    this.icon = data.icon || "bi-people";
    this.teacherIds = Array.isArray(data.teacherIds) ? data.teacherIds : [];
    this.studentIds = Array.isArray(data.studentIds) ? data.studentIds : [];
    this.avatars = Array.isArray(data.avatars) ? data.avatars : [];
    this.status = data.status || "active";
  }
}
