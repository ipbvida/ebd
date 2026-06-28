import assert from "node:assert/strict";
import { Activity } from "../src/domain/models/Activity.js";
import { Lesson } from "../src/domain/models/Lesson.js";
import { User } from "../src/domain/models/User.js";
import { LessonAccessPolicy } from "../src/domain/policies/LessonAccessPolicy.js";

assert.deepEqual(
  new Lesson({ title: "Aula teste", room: "EBD Jovens" }).validate(),
  [],
);
assert.equal(
  new Lesson({
    title: "",
    room: "",
    openDate: "2026-07-05",
    dueDate: "2026-07-04",
  }).validate().length,
  3,
);
const quiz = Activity.create("Quiz", {
  title: "Revisao",
  questions: [
    {
      prompt: "Onde esta Galatas?",
      options: [
        { text: "Novo Testamento", correct: true },
        { text: "Antigo Testamento", correct: false },
      ],
    },
  ],
});
assert.deepEqual(Activity.validate(quiz), []);
assert.equal(Activity.grade(quiz, { questions: { 0: [0] } }).score, 10);
assert.equal(Activity.grade(quiz, { questions: { 0: [1] } }).score, 0);
const wordSearch = Activity.create("Caça-palavras", {
  title: "Palavras",
  words: ["AMOR", "PAZ"],
  gridSize: 8,
});
const puzzle = Activity.buildWordSearch(wordSearch);
assert.equal(puzzle.grid.length, 8);
assert.equal(puzzle.placements.length, 2);
assert.equal(
  Activity.grade(wordSearch, { words: ["AMOR"] }).score,
  5,
);
assert.deepEqual(Activity.feedback(wordSearch, { words: ["AMOR"] }), [
  "Faltou encontrar: PAZ.",
]);
assert.deepEqual(Activity.feedback(quiz, { questions: { 0: [1] } }), [
  "Pergunta 1: resposta incorreta. Correta(s): Novo Testamento.",
]);
const termo = Activity.create("Termo bíblico", {
  title: "Palavra",
  targetWord: "GRAÇA",
});
assert.equal(Activity.grade(termo, { text: "graca" }).score, 10);
assert.equal(Activity.grade(termo, { text: "obras" }).score, 0);
const contexto = Activity.create("Contexto bíblico", {
  title: "Conceito",
  prompt: "Favor imerecido de Deus.",
  acceptedAnswers: ["graça", "graca"],
});
assert.equal(Activity.grade(contexto, { text: "Graça" }).score, 10);
assert.deepEqual(
  new User({
    name: "Aluno Teste",
    email: "aluno@example.com",
    role: "student",
  }).validate(),
  [],
);
const policy = new LessonAccessPolicy();
assert.equal(
  policy.canView(
    { role: "teacher", id: "teacher-1" },
    { visibility: "private", creatorId: "teacher-2" },
  ),
  false,
);
assert.equal(
  policy.canView(
    { role: "teacher", id: "teacher-1" },
    { visibility: "public", creatorId: "teacher-2" },
  ),
  true,
);
assert.equal(
  policy.canView(
    { role: "student", room: "EBD Jovens" },
    { published: true, room: "EBD Jovens" },
  ),
  true,
);
console.log("Todos os testes de domínio passaram.");
