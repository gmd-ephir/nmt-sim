/**
 * @fileoverview Доменні типи та інтерфейси стану для незалежного ядра тренажера НМТ.
 *
 * Цей модуль не має жодних залежностей від React або браузерного DOM API,
 * тому його можна повторно використовувати у Node.js, тестах чи інших UI-фреймворках.
 */

/**
 * Коди навчальних предметів, які підтримує тренажер НМТ.
 * Основні 4 предмети: `ukr`, `math`, `hist`, `phy` (+ інші предмети НМТ на вибір).
 */
export type SubjectId =
  | 'ukr'
  | 'math'
  | 'hist'
  | 'phy'
  | 'bio'
  | 'che'
  | 'ukl'
  | 'geo'
  | 'eng'
  | 'ger'
  | 'fra'
  | 'spa';

/**
 * Підтримувані формати тестових завдань НМТ:
 * - `radio`: вибір одного правильного варіанта;
 * - `match`: встановлення відповідності (логічні пари або хронологічна послідовність);
 * - `text`: коротка числова або текстова відповідь;
 * - `double_text`: два короткі числові поля (`1`, `2`);
 * - `triple_text`: три відповіді (або 3 цифри `inputs`, або вибір 3 із 7 `checkboxes`);
 * - `cloze`: текст із випадаючими пропусками (іноземні мови).
 */
export type QuestionType =
  | 'radio'
  | 'match'
  | 'text'
  | 'double_text'
  | 'triple_text'
  | 'cloze';

/** Елемент лівого стовпчика у завданнях типу `match`. */
export interface MatchPair {
  /** Порядковий номер рядка (1, 2, 3, ...). */
  n: number;
  /** Текст або HTML/LaTeX умови для цього рядка. */
  t: string;
}

/** Опис одного пропуску в структурованому завданні типу `cloze`. */
export interface ClozeBlank {
  /** Унікальний ідентифікатор пропуску (напр. `"e17"`). */
  id: string;
  /** Номер пропуску, який відповідає маркеру `{{num}}` у тексті завдання. */
  num: number;
  /** Список варіантів у випадаючому списку (мапиться на літери A, B, C, ...). */
  opts: string[];
  /** Правильна літера відповіді (напр. `"A"` або `"Г"`). */
  correct?: string;
}

/**
 * Підтримувані схеми JSON-файлів тестів:
 * - `'nmt-v1'`: стандартна схема `/data/test.schema.json` (один об'єкт тесту на файл);
 * - `'math-v2'`: альтернативна схема математики (масив завдань `{ testId, kind, q, ... }` або обгортка `{ format: "math-v2", tests: [...] }`);
 * - `'physics-v2'`: альтернативна схема фізики (масив завдань `{ testId, qid, kind, q, ... }` або обгортка `{ format: "physics-v2", tests: [...] }`);
 * - `'auto'`: автоматичне розпізнавання схеми за структурою JSON.
 */
export type TestFormat = 'nmt-v1' | 'math-v2' | 'physics-v2' | 'auto';

/** Налаштування розбору JSON-тестів при створенні каталогу. */
export interface ParseTestOptions {
  /** Явний ідентифікатор формату файлів (`'nmt-v1'`, `'math-v2'`, `'physics-v2'` або `'auto'`). */
  format?: TestFormat;
  /** Необов'язковий базовий URL для відносних шляхів до зображень (зокрема в `math-v2` і `physics-v2`). */
  imageBaseUrl?: string;
  /** Тривалість тесту у хвилинах за замовчуванням (для `math-v2` і `physics-v2`). */
  durationMinutes?: number;
}

/**
 * Повна модель одного тестового завдання.
 */
export interface TestQuestion {
  /** Унікальний ідентифікатор завдання в межах тесту (напр. `"m1"`). */
  id: string;
  /** Відображуваний номер завдання (число або діапазон для cloze, напр. `"17-22"`). */
  num: number | string;
  /** Тип інтерактивної механіки завдання. */
  type: QuestionType;
  /** Текст умови (підтримує HTML-розмітку, формули LaTeX `\\(...\\)` та маркери `{{num}}`). */
  text: string;
  /** Власний набір літер варіантів (за замовчуванням використовуються українські `А–Д`). */
  letters?: string[];
  /** Варіанти відповіді для `radio`, `match` (правий стовпчик) та `triple_text` (`checkboxes`). */
  opts?: string[];
  /** Лівий стовпчик для завдань типу `match`. */
  pairs?: MatchPair[];
  /** Якщо `true`, у завданні типу `match` показується інструкція про встановлення послідовності. */
  isSequence?: boolean;
  /** Якщо `true`, це відкрите завдання з розгорнутою відповіддю (для самоперевірки). */
  isOpen?: boolean;
  /** Очікувана відповідь для відкритих завдань (`isOpen: true`), показується на екрані результатів. */
  openAnswer?: string;
  /** Режим роботи `triple_text`: `'checkboxes'` (3 із 7) або `'inputs'` (3 цифри 1–3). */
  tripleMode?: 'checkboxes' | 'inputs';
  /** Список ID підзавдань для `cloze` (заповнюється автоматично з `blanks`, якщо не задано). */
  subIds?: string[];
  /** Структурований список пропусків для `cloze`. */
  blanks?: ClozeBlank[];
  /** Максимальна кількість балів за завдання (якщо не задано, визначається за правилами НМТ). */
  points?: number;
  /**
   * Ключ правильної відповіді:
   * - `radio`/`text`: рядок (`"А"`, `"A"`, `"4.5"`);
   * - `match`/`double_text`/`cloze`: словник `{ "1": "В", "2": "А" }`;
   * - `triple_text` (`checkboxes`): масив номерів `["1", "2", "4"]`.
   */
  correct?: string | number | string[] | Record<string, string>;
  /** Обов'язкове детальне пояснення розв'язання, що показується на екрані результатів. */
  пояснення: string;
  /** Внутрішній код предмета, до якого належить завдання. */
  subj?: SubjectId;
}

/**
 * Нормалізоване представлення одного тесту, завантаженого з `/data/*.json`.
 */
export interface TestDefinition {
  /** Унікальний ідентифікатор тесту. */
  id: string;
  /** Заголовок тесту, за яким користувач обирає варіант у селекторі. */
  title: string;
  /** Код навчального предмета. */
  subject: SubjectId;
  /** Локалізована назва предмета (напр. `"Математика"`). */
  subjectName: string;
  /** Тривалість тесту у хвилинах при проходженні в режимі окремого тесту. */
  durationMinutes: number;
  /** Необов'язкова інформація про автора або джерело тесту. */
  author?: string;
  /** Короткий опис тесту для підказки при виборі. */
  description?: string;
  /** Упорядкований масив завдань тесту. */
  questions: TestQuestion[];
}

/** Довідкові метадані про предмет НМТ. */
export interface SubjectMeta {
  /** Код предмета. */
  id: SubjectId;
  /** Назва у називному відмінку (`"Математика"`). */
  name: string;
  /** Назва у родовому відмінку (`"математики"`). */
  genitive: string;
  /** Стандартна тривалість тесту у хвилинах. */
  defaultDurationMinutes: number;
  /** Ознака одного з 4 ключових предметів у інтерфейсі вибору. */
  isCoreHighlight?: boolean;
}

/** Індексований каталог усіх доступних тестів із `/data/`. */
export interface TestCatalog {
  /** Плоский список усіх валідних тестів. */
  tests: TestDefinition[];
  /** Швидкий пошук тесту за `id`. */
  byId: Record<string, TestDefinition>;
  /** Тести, згруповані за кодом предмета (відсортовані для зручного вибору за `title`). */
  bySubject: Record<SubjectId, TestDefinition[]>;
}

/** Значення відповіді користувача (для одного завдання). */
export type AnswerValue = string | string[] | Record<string, string>;

/** Карта відповідей, де ключ — `question.id`. */
export type AnswerMap = Record<string, AnswerValue>;

/** Карта закладок за предметами (`true`, якщо сторінку предмета додано в закладки). */
export type BookmarkMap = Record<string, boolean>;

/**
 * Режим проходження тестування:
 * - `full_nmt`: класичний НМТ із 2 блоків (4 предмети, перерва 20 хв між блоками);
 * - `single_subject`: окремий предметний тест із вибором конкретного заголовка тесту.
 */
export type ExamMode = 'full_nmt' | 'single_subject';

/** Поточний екран (етап життєвого циклу сесії тренажера). */
export type ScreenStage =
  | 'login'
  | 'rules'
  | 'prestart'
  | 'subject_selection'
  | 'pre_test_rules'
  | 'testing'
  | 'break'
  | 'results'
  | 'failed'
  | 'logged_out';

/** Активна вкладка верхньої навігації під час тестування. */
export type NavView = 'exam' | 'instruction';

/** Рівень масштабування тексту (`Ctrl +`, `Ctrl -`, `Ctrl 0`). */
export type FontSizeLevel = -1 | 0 | 1;

/** Предмети, для яких доступні вбудовані довідкові матеріали. */
export type ReferenceSubject = 'math' | 'phy' | 'che';

/** Результат перевірки одного завдання після завершення тесту. */
export interface QuestionScoreResult {
  /** Вихідний об'єкт завдання. */
  question: TestQuestion;
  /** Відформатована відповідь користувача з текстом варіанта (HTML/LaTeX) для показу в UI. */
  userAnswerDisplay: string;
  /** Відформатована еталонна відповідь із ключа з текстом правильного варіанта (HTML/LaTeX). */
  correctAnswerDisplay: string;
  /** Чи зберіг користувач хоч якусь відповідь на це завдання. */
  isAnswered: boolean;
  /** `true` — повний бал, `false` — помилка/частковий бал, `null` — у тесті не вказано ключ. */
  isCorrect: boolean | null;
  /** Нараховані тестові бали за завдання. */
  earnedPoints: number;
  /** Максимально можливі тестові бали за завдання. */
  maxPoints: number;
  /** Чи містить завдання ключ `correct` для автоматичної перевірки. */
  hasAnswerKey: boolean;
  /** Текст пояснення до завдання (`question.пояснення`). */
  explanation: string;
}

/** Підсумок оцінювання по одному предмету (одному тесту). */
export interface SubjectScoreResult {
  testId: string;
  testTitle: string;
  subject: SubjectId;
  subjectName: string;
  answeredCount: number;
  totalQuestions: number;
  earnedPoints: number;
  maxPoints: number;
  /** Мінімальний пороговий тестовий бал (~15%) для переходу в шкалу 100–200. */
  minThresholdPoints: number;
  hasFullAnswerKey: boolean;
  /** Орієнтовний бал за шкалою 100–200 (або `0` до порогу, або `null` без ключів). */
  nmtScaleScore: number | null;
  questions: QuestionScoreResult[];
}

/** Фінальний звіт після завершення тестування. */
export interface ExamResults {
  completedAt: string;
  isEarlyFinish: boolean;
  studentName: string;
  mode: ExamMode;
  subjects: SubjectScoreResult[];
}

/** Налаштування поведінки при ініціалізації `NmtTrainerEngine`. */
export interface TrainerEngineOptions {
  /** Чи вмикати суворий античит (анулювання при 3 виходах із вкладки/вікна). */
  strictAntiCheat?: boolean;
  /** Тривалість кожного з 2 блоків у режимі повного НМТ (хв). */
  fullNmtBlockDurationMinutes?: number;
  /** Тривалість перерви між 1 і 2 блоком (хв). */
  breakDurationMinutes?: number;
  /** Необов'язкове початкове значення поля ПІБ на екрані входу (за замовчуванням порожнє). */
  defaultName?: string;
  /** Початковий режим проходження (`full_nmt` або `single_subject`). Якщо не задано, визначається за наявністю 4 предметів. */
  initialMode?: ExamMode;
  /** Початковий екран при запуску (наприклад `'subject_selection'` або `'testing'` для пропуску входу). */
  initialScreen?: Extract<
    ScreenStage,
    'login' | 'rules' | 'prestart' | 'subject_selection' | 'pre_test_rules' | 'testing'
  >;
  /** Початковий предмет для режиму окремого тесту (`single_subject`). */
  initialSingleSubject?: SubjectId;
  /** Початковий ID тесту для режиму окремого тесту (задає також `initialSingleSubject`, якщо тест знайдено). */
  initialSingleTestId?: string;
  /** Початковий 4-й предмет за вибором у режимі `full_nmt`. */
  initialSubject4?: SubjectId;
  /** Початкові ID вибраних варіантів тестів для окремих предметів. */
  initialTestIdsBySubject?: Partial<Record<SubjectId, string>>;
  /** Коллбек, що викликається автоматично при завершенні тестування з підсумковими результатами. */
  onComplete?: (results: ExamResults) => void;
}

/**
 * Повний знімок реактивного стану рушія тренажера (`NmtTrainerEngine`).
 * Веб-шар підписується на зміни цього об'єкта і лише відображає його.
 */
export interface TrainerState {
  screen: ScreenStage;
  navView: NavView;
  studentName: string;
  nameError: string | null;
  mode: ExamMode;
  selectedSingleSubject: SubjectId;
  selectedSingleTestId: string;
  selectedSubject4: SubjectId;
  selectedTestIdsBySubject: Partial<Record<SubjectId, string>>;
  currentBlock: 1 | 2;
  block1Subjects: SubjectId[];
  block2Subjects: SubjectId[];
  activeSubject: SubjectId;
  activeQuestionId: string;
  timeLeftSeconds: number;
  breakTimeLeftSeconds: number;
  isBreakReady: boolean;
  isTimerVisible: boolean;
  isPlashkaVisible: boolean;
  isExpanded: boolean;
  isTestActive: boolean;
  strictAntiCheat: boolean;
  strikeCount: number;
  isCheatWarningOpen: boolean;
  isOffline: boolean;
  fontSizeLevel: FontSizeLevel;
  /** Чернетки відповідей (змінюються одразу при кліку/введенні, ще до натискання "Зберегти"). */
  draftAnswers: AnswerMap;
  /** Підтверджені відповіді (записуються лише після натискання "Зберегти відповідь"). */
  savedAnswers: AnswerMap;
  bookmarks: BookmarkMap;
  finishModalStep: 0 | 1 | 2;
  referenceSubject: ReferenceSubject | null;
  referenceZoom: number;
  watermarkId: number;
  results: ExamResults | null;
}
