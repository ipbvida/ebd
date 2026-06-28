# Contrato de atividades

Todas as atividades ficam dentro de `payload_json.activities[]` em `public.ebd_records`, nos registros com `kind = 'lesson'`. O banco usa um registro flexivel, mas cada item de atividade tem contrato proprio.

Campos comuns:

- `id`: UUID.
- `kind`: tipo da atividade.
- `title`: título exibido ao aluno.
- `instructions`: instruções da atividade.
- `points`: pontuação máxima.
- `required`: se a atividade é obrigatória.

Tipos objetivos com correção automática:

- `Quiz`: `questions[].prompt`, `questions[].options[].text`, `questions[].options[].correct`.
- `Verdadeiro ou falso`: `statements[].prompt`, `statements[].answer`.
- `Complete a frase`: `blanks[].prompt` com `___`, `blanks[].answers[]`.
- `Caça-palavras`: `words[]`, `gridSize`, `allowDiagonal`, `allowReverse`.

Tipos com avaliação manual:

- `Caça-versículo`: `reference`, `clue`, `expectedText`, `acceptedAnswers[]`.
- `Ordenar eventos`: `items[].text`, `items[].order`.
- `Relacionar colunas`: `pairs[].left`, `pairs[].right`.
- `Resposta com imagem`: `prompt`, `evidenceRequired`, `rubric`.
- `Reflexão aberta`: `prompt`, `minWords`, `rubric`.
- `Missão prática`: `challenge`, `evidenceType`, `rubric`.

Use `samples/aula-exemplo.json` e `samples/aulas-template.csv` como modelos de importação.
