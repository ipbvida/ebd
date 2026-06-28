const normalize = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const randomLetter = () =>
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[Math.floor(Math.random() * 26)];

export const ACTIVITY_TYPES = [
  {
    kind: "Quiz",
    icon: "bi-list-check",
    description: "Perguntas com alternativas e uma ou mais respostas corretas.",
  },
  {
    kind: "Verdadeiro ou falso",
    icon: "bi-toggle2-on",
    description: "Afirmações marcadas como verdadeiras ou falsas.",
  },
  {
    kind: "Complete a frase",
    icon: "bi-input-cursor-text",
    description: "Lacunas com respostas aceitas customizáveis.",
  },
  {
    kind: "Caça-palavras",
    icon: "bi-grid-3x3",
    description: "Palavras bíblicas embaralhadas em uma grade interativa.",
  },
  {
    kind: "Caça-versículo",
    icon: "bi-search-heart",
    description: "Referência bíblica, pistas e resposta esperada.",
  },
  {
    kind: "Ordenar eventos",
    icon: "bi-sort-numeric-down",
    description: "Eventos que o aluno coloca na ordem correta.",
  },
  {
    kind: "Relacionar colunas",
    icon: "bi-arrow-left-right",
    description: "Pares de conceitos, personagens, textos ou aplicações.",
  },
  {
    kind: "Resposta com imagem",
    icon: "bi-image",
    description: "Entrega textual com evidência por imagem.",
  },
  {
    kind: "Reflexão aberta",
    icon: "bi-chat-square-text",
    description: "Resposta discursiva com rubrica de avaliação.",
  },
  {
    kind: "Missão prática",
    icon: "bi-flag",
    description: "Desafio da semana com evidência e feedback.",
  },
  {
    kind: "Termo bíblico",
    icon: "bi-type",
    description: "Jogo no estilo termo.ooo com palavra bíblica secreta.",
  },
  {
    kind: "Contexto bíblico",
    icon: "bi-chat-quote",
    description: "Descobrir conceito, personagem ou texto por contexto.",
  },
];

export class Activity {
  static create(kind, overrides = {}) {
    const base = {
      id: crypto.randomUUID(),
      kind,
      title: "",
      instructions: "",
      points: 10,
      required: true,
      shuffle: true,
    };
    return this.normalize({ ...base, ...this.defaults(kind), ...overrides });
  }

  static defaults(kind) {
    const defaults = {
      Quiz: {
        questions: [
          {
            prompt: "",
            explanation: "",
            options: [
              { text: "", correct: true },
              { text: "", correct: false },
            ],
          },
        ],
      },
      "Verdadeiro ou falso": {
        statements: [{ prompt: "", answer: true, explanation: "" }],
      },
      "Complete a frase": {
        blanks: [{ prompt: "", answers: [""], caseSensitive: false }],
      },
      "Caça-palavras": {
        words: [""],
        gridSize: 10,
        allowDiagonal: true,
        allowReverse: false,
      },
      "Caça-versículo": {
        reference: "",
        clue: "",
        expectedText: "",
        acceptedAnswers: [""],
      },
      "Ordenar eventos": {
        items: [{ text: "", order: 1 }],
      },
      "Relacionar colunas": {
        pairs: [{ left: "", right: "" }],
      },
      "Resposta com imagem": {
        prompt: "",
        evidenceRequired: true,
        rubric: "Clareza, relação com a aula e evidência enviada.",
      },
      "Reflexão aberta": {
        prompt: "",
        minWords: 30,
        rubric: "Compreensão bíblica, aplicação pessoal e clareza.",
      },
      "Missão prática": {
        challenge: "",
        evidenceType: "text_or_image",
        rubric: "Cumprimento da missão, sinceridade e aplicação prática.",
      },
      "Termo bíblico": {
        prompt: "Descubra a palavra bíblica.",
        targetWord: "",
        maxAttempts: 6,
        hints: [""],
      },
      "Contexto bíblico": {
        prompt: "",
        target: "",
        contextClues: [""],
        acceptedAnswers: [""],
      },
    };
    return structuredClone(defaults[kind] || {});
  }

  static normalize(activity = {}) {
    const kind = activity.kind || "Reflexão aberta";
    const normalized = {
      ...this.defaults(kind),
      ...activity,
      kind,
      id: activity.id || crypto.randomUUID(),
      title: activity.title || "",
      instructions: activity.instructions || "",
      points: Number(activity.points || 10),
      required: activity.required !== false,
      shuffle: activity.shuffle !== false,
    };

    if (kind === "Quiz") {
      normalized.questions = (normalized.questions || []).map((question) => ({
        prompt: question.prompt || "",
        explanation: question.explanation || "",
        options: (question.options || []).map((option, index) =>
          typeof option === "string"
            ? { text: option, correct: question.correctIndex === index }
            : { text: option.text || "", correct: Boolean(option.correct) },
        ),
      }));
    }
    if (kind === "Verdadeiro ou falso") {
      normalized.statements = (normalized.statements || []).map((statement) => ({
        prompt: statement.prompt || statement.question || "",
        answer:
          typeof statement.answer === "boolean"
            ? statement.answer
            : Boolean(statement.correct ?? statement.isTrue),
        explanation: statement.explanation || "",
      }));
    }
    if (kind === "Complete a frase") {
      normalized.blanks = (normalized.blanks || []).map((blank) => ({
        prompt: blank.prompt || "",
        answers: Array.isArray(blank.answers)
          ? blank.answers
          : String(blank.answer || "")
              .split("|")
              .map((item) => item.trim()),
        caseSensitive: Boolean(blank.caseSensitive),
      }));
    }
    if (kind === "Caça-palavras") {
      normalized.words = (normalized.words || [])
        .flatMap((word) => String(word).split("|"))
        .map((word) => word.trim().toUpperCase())
        .filter(Boolean);
      normalized.gridSize = Math.max(8, Number(normalized.gridSize || 10));
    }
    if (kind === "Ordenar eventos") {
      normalized.items = (normalized.items || []).map((item, index) => ({
        text: item.text || "",
        order: Number(item.order || index + 1),
      }));
    }
    if (kind === "Termo bíblico") {
      normalized.targetWord = String(normalized.targetWord || "").trim().toUpperCase();
      normalized.maxAttempts = Number(normalized.maxAttempts || 6);
      normalized.hints = (normalized.hints || []).map((hint) => String(hint));
    }
    if (kind === "Contexto bíblico") {
      normalized.acceptedAnswers = (normalized.acceptedAnswers || [])
        .flatMap((answer) => String(answer).split("|"))
        .map((answer) => answer.trim())
        .filter(Boolean);
      normalized.contextClues = (normalized.contextClues || []).map((clue) => String(clue));
    }
    return normalized;
  }

  static validate(activity = {}) {
    const item = this.normalize(activity);
    const errors = [];
    if (!item.title.trim()) errors.push("Informe o titulo da atividade.");
    if (item.points <= 0) errors.push("Informe uma pontuacao maior que zero.");

    if (item.kind === "Quiz") {
      item.questions.forEach((question, index) => {
        if (!question.prompt.trim())
          errors.push(`Quiz ${index + 1}: informe a pergunta.`);
        if (question.options.filter((option) => option.text.trim()).length < 2)
          errors.push(`Quiz ${index + 1}: informe pelo menos duas respostas.`);
        if (!question.options.some((option) => option.correct))
          errors.push(`Quiz ${index + 1}: marque a resposta correta.`);
      });
    }
    if (item.kind === "Verdadeiro ou falso") {
      if (!item.statements.some((statement) => statement.prompt.trim()))
        errors.push("Informe ao menos uma afirmacao.");
    }
    if (item.kind === "Complete a frase") {
      item.blanks.forEach((blank, index) => {
        if (!blank.prompt.includes("___"))
          errors.push(`Lacuna ${index + 1}: use ___ no texto da frase.`);
        if (!blank.answers.some((answer) => answer.trim()))
          errors.push(`Lacuna ${index + 1}: informe a resposta aceita.`);
      });
    }
    if (item.kind === "Caça-palavras") {
      if (!item.words.length) errors.push("Informe as palavras do caca-palavras.");
      if (item.words.some((word) => word.length > item.gridSize))
        errors.push("Nenhuma palavra pode ser maior que a grade.");
    }
    if (item.kind === "Caça-versículo" && !item.reference.trim())
      errors.push("Informe a referencia biblica.");
    if (item.kind === "Ordenar eventos" && item.items.length < 2)
      errors.push("Informe pelo menos dois eventos.");
    if (item.kind === "Relacionar colunas" && item.pairs.length < 2)
      errors.push("Informe pelo menos dois pares.");
    if (item.kind === "Termo bíblico" && !item.targetWord)
      errors.push("Informe a palavra secreta do Termo.");
    if (item.kind === "Contexto bíblico" && !item.acceptedAnswers.length)
      errors.push("Informe ao menos uma resposta aceita para Contexto.");

    return errors;
  }

  static grade(activity, answer = {}) {
    const item = this.normalize(activity);
    let score = 0;
    let total = 1;

    if (item.kind === "Quiz") {
      total = item.questions.length;
      score = item.questions.filter((question, index) => {
        const selected = new Set(answer.questions?.[index] || []);
        return question.options.every(
          (option, optionIndex) => option.correct === selected.has(optionIndex),
        );
      }).length;
    } else if (item.kind === "Verdadeiro ou falso") {
      total = item.statements.length;
      score = item.statements.filter(
        (statement, index) => answer.statements?.[index] === statement.answer,
      ).length;
    } else if (item.kind === "Complete a frase") {
      total = item.blanks.length;
      score = item.blanks.filter((blank, index) => {
        const given = blank.caseSensitive
          ? String(answer.blanks?.[index] || "").trim()
          : normalize(answer.blanks?.[index]);
        return blank.answers.some((accepted) => {
          const expected = blank.caseSensitive
            ? String(accepted).trim()
            : normalize(accepted);
          return given === expected;
        });
      }).length;
    } else if (item.kind === "Caça-palavras") {
      total = item.words.length;
      const found = new Set((answer.words || []).map((word) => word.toUpperCase()));
      score = item.words.filter((word) => found.has(word)).length;
    } else if (item.kind === "Termo bíblico") {
      total = 1;
      const attempts = Array.isArray(answer.attempts)
        ? answer.attempts
        : [answer.text || answer.word || ""];
      score = attempts.some((attempt) => normalize(attempt) === normalize(item.targetWord))
        ? 1
        : 0;
    } else if (item.kind === "Contexto bíblico") {
      total = 1;
      score = item.acceptedAnswers.some(
        (accepted) => normalize(accepted) === normalize(answer.text || answer.answer || ""),
      )
        ? 1
        : 0;
    } else {
      return {
        score: null,
        maxScore: item.points,
        percent: null,
        manual: true,
      };
    }

    const percent = total ? score / total : 0;
    return {
      score: Number((percent * item.points).toFixed(2)),
      maxScore: item.points,
      percent: Math.round(percent * 100),
      manual: false,
    };
  }

  static feedback(activity, answer = {}) {
    const item = this.normalize(activity);
    const messages = [];

    if (item.kind === "Quiz") {
      item.questions.forEach((question, index) => {
        const selected = new Set(answer.questions?.[index] || []);
        const correct = question.options
          .map((option, optionIndex) => ({ ...option, optionIndex }))
          .filter((option) => option.correct);
        const ok = question.options.every(
          (option, optionIndex) => option.correct === selected.has(optionIndex),
        );
        if (!ok)
          messages.push(
            `Pergunta ${index + 1}: resposta incorreta. Correta(s): ${correct
              .map((option) => option.text)
              .join(", ")}.`,
          );
      });
    } else if (item.kind === "Verdadeiro ou falso") {
      item.statements.forEach((statement, index) => {
        if (answer.statements?.[index] !== statement.answer)
          messages.push(
            `Afirmação ${index + 1}: o correto é ${
              statement.answer ? "verdadeira" : "falsa"
            }.`,
          );
      });
    } else if (item.kind === "Complete a frase") {
      item.blanks.forEach((blank, index) => {
        const given = blank.caseSensitive
          ? String(answer.blanks?.[index] || "").trim()
          : normalize(answer.blanks?.[index]);
        const ok = blank.answers.some((accepted) => {
          const expected = blank.caseSensitive
            ? String(accepted).trim()
            : normalize(accepted);
          return given === expected;
        });
        if (!ok)
          messages.push(
            `Lacuna ${index + 1}: resposta esperada: ${blank.answers.join(
              " ou ",
            )}.`,
          );
      });
    } else if (item.kind === "Caça-palavras") {
      const found = new Set((answer.words || []).map((word) => word.toUpperCase()));
      const missing = item.words.filter((word) => !found.has(word));
      if (missing.length)
        messages.push(`Faltou encontrar: ${missing.join(", ")}.`);
    } else if (item.kind === "Termo bíblico") {
      const attempts = Array.isArray(answer.attempts)
        ? answer.attempts
        : [answer.text || answer.word || ""];
      if (!attempts.some((attempt) => normalize(attempt) === normalize(item.targetWord)))
        messages.push(`A palavra correta era ${item.targetWord}.`);
    } else if (item.kind === "Contexto bíblico") {
      if (
        !item.acceptedAnswers.some(
          (accepted) => normalize(accepted) === normalize(answer.text || answer.answer || ""),
        )
      )
        messages.push(`Resposta aceita: ${item.acceptedAnswers.join(" ou ")}.`);
    }

    return messages;
  }

  static buildWordSearch(activity) {
    const item = this.normalize(activity);
    const size = item.gridSize;
    const grid = Array.from({ length: size }, () => Array(size).fill(""));
    const directions = [
      [1, 0],
      [0, 1],
      ...(item.allowDiagonal ? [[1, 1], [1, -1]] : []),
    ];
    const placements = [];

    for (const sourceWord of item.words) {
      const word =
        item.allowReverse && Math.random() > 0.5
          ? sourceWord.split("").reverse().join("")
          : sourceWord;
      let placed = false;
      for (let attempt = 0; attempt < 120 && !placed; attempt += 1) {
        const [dx, dy] = directions[Math.floor(Math.random() * directions.length)];
        const row = Math.floor(Math.random() * size);
        const col = Math.floor(Math.random() * size);
        const endRow = row + dy * (word.length - 1);
        const endCol = col + dx * (word.length - 1);
        if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size)
          continue;
        const cells = [];
        let fits = true;
        for (let index = 0; index < word.length; index += 1) {
          const r = row + dy * index;
          const c = col + dx * index;
          if (grid[r][c] && grid[r][c] !== word[index]) {
            fits = false;
            break;
          }
          cells.push({ row: r, col: c });
        }
        if (!fits) continue;
        cells.forEach(({ row: r, col: c }, index) => {
          grid[r][c] = word[index];
        });
        placements.push({ word: sourceWord, cells });
        placed = true;
      }
    }

    for (let row = 0; row < size; row += 1)
      for (let col = 0; col < size; col += 1)
        if (!grid[row][col]) grid[row][col] = randomLetter();

    return { grid, placements };
  }
}
