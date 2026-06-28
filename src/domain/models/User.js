export class User {
  constructor(data = {}) {
    this.id = data.id || crypto.randomUUID();
    this.name = data.name?.trim() || "";
    this.email = data.email?.trim().toLowerCase() || "";
    this.role = data.role || "student";
    this.room = data.room || "";
    this.avatar = data.avatar || "";
    this.ageGroup = data.ageGroup || "";
    this.country = data.country || "Brasil";
  }

  validate() {
    const errors = [];
    if (!this.name) errors.push("Informe o nome do usuário.");
    if (!/^\S+@\S+\.\S+$/.test(this.email))
      errors.push("Informe um e-mail válido.");
    if (!["admin", "teacher", "student"].includes(this.role))
      errors.push("Perfil inválido.");
    return errors;
  }
}
