import { Activity } from "../domain/models/Activity.js";

export class CsvLessonImporter {
  async importFile(file) {
    const text = await file.text();
    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(text);
      if (
        parsed &&
        !Array.isArray(parsed) &&
        (parsed.lessons || parsed.rooms || parsed.users)
      )
        return {
          rooms: parsed.rooms || [],
          users: parsed.users || [],
          lessons: parsed.lessons || [],
        };
      if (parsed && !Array.isArray(parsed) && parsed.name && !parsed.title && !parsed.email)
        return { rooms: [parsed], users: [], lessons: [] };
      if (parsed && !Array.isArray(parsed) && parsed.email)
        return { rooms: [], users: [parsed], lessons: [] };
      return Array.isArray(parsed) ? parsed : [parsed];
    }
    return this.parseCsv(text).map((row) => this.normalizeCsvLesson(row));
  }

  parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
      const character = text[index];
      const nextCharacter = text[index + 1];
      if (character === '"' && quoted && nextCharacter === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') quoted = !quoted;
      else if (character === "," && !quoted) {
        row.push(cell);
        cell = "";
      } else if ((character === "\n" || character === "\r") && !quoted) {
        if (character === "\r" && nextCharacter === "\n") index += 1;
        row.push(cell);
        if (row.some((value) => value.trim())) rows.push(row);
        row = [];
        cell = "";
      } else cell += character;
    }
    if (cell || row.length) {
      row.push(cell);
      rows.push(row);
    }
    const headers = rows.shift()?.map((header) => header.trim()) || [];
    return rows.map((values) =>
      Object.fromEntries(
        headers.map((header, index) => [header, (values[index] || "").trim()]),
      ),
    );
  }

  normalizeCsvLesson(row) {
    const activities = row.activitiesJson
      ? JSON.parse(row.activitiesJson)
      : this.activityFromColumns(row);
    return {
      ...row,
      progress: Number(row.progress || 0),
      duration: Number(row.duration || 20),
      activities: activities.map((activity) => Activity.normalize(activity)),
    };
  }

  activityFromColumns(row) {
    if (!row.activityKind) return [];
    const activity = Activity.create(row.activityKind, {
      title: row.activityTitle || "",
      instructions: row.activityInstructions || "",
      points: Number(row.activityPoints || 10),
    });
    if (activity.kind === "Quiz") {
      activity.questions = [
        {
          prompt: row.question || "",
          options: String(row.options || "")
            .split("|")
            .map((text, index) => ({
              text: text.trim(),
              correct: String(row.correctIndexes || "0")
                .split("|")
                .map(Number)
                .includes(index),
            })),
        },
      ];
    }
    if (activity.kind === "Verdadeiro ou falso") {
      activity.statements = [
        {
          prompt: row.question || "",
          answer: ["true", "verdadeiro", "v", "1"].includes(
            String(row.answer || "").toLowerCase(),
          ),
        },
      ];
    }
    if (activity.kind === "Complete a frase") {
      activity.blanks = [
        {
          prompt: row.question || "",
          answers: String(row.answers || row.answer || "")
            .split("|")
            .map((answer) => answer.trim()),
          caseSensitive: false,
        },
      ];
    }
    if (activity.kind === "Caça-palavras") {
      activity.words = String(row.words || "")
        .split("|")
        .map((word) => word.trim())
        .filter(Boolean);
      activity.gridSize = Number(row.gridSize || 10);
    }
    return [Activity.normalize(activity)];
  }
}
