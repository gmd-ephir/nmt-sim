/**
 * @fileoverview Головний рушій тренажера НМТ (`NmtTrainerEngine`).
 *
 * Реалізує кінцевий автомат екранів (`login → rules → prestart → subject_selection →
 * pre_test_rules → testing → [break → testing] → results`), керує вибором тестів
 * за заголовком, чернетками/збереженими відповідями, таймерами блоків та підрахунком балів.
 *
 * Побудований за патерном Observer (`subscribe` + `getState`), щоб будь-який UI-шар
 * міг реагувати на зміни стану без прямого зв'язку рушія з React.
 */

import {
  ELECTIVE_SUBJECT_IDS,
  SUBJECT_META,
  getQuestionCountDisplay,
  getTestsBySubject,
  hasFullNmtSubjects,
} from './registry';
import { scoreTest } from './scoring';
import { CountdownTimer } from './timer';
import type {
  AnswerValue,
  ExamMode,
  ExamResults,
  FontSizeLevel,
  NavView,
  ReferenceSubject,
  SubjectId,
  SubjectScoreResult,
  TestCatalog,
  TestDefinition,
  TestQuestion,
  TrainerEngineOptions,
  TrainerState,
} from './types';

/** Функція-підписник, яка викликається після кожного оновлення стану рушія. */
export type TrainerListener = (state: TrainerState) => void;

/** Стан кнопки збереження відповіді під конкретним завданням. */
export type SaveButtonStatus = 'idle' | 'ready' | 'saved';

/** Дозволені символи українського ПІБ (включно з дефісом та різними апострофами). */
const UKRAINIAN_NAME_REGEX = /^[А-ЩЬЮЯҐЄІЇа-щьюяґєії'’ʼ`‘\-\s]+$/i;

function deepEqualAnswer(a: AnswerValue | undefined, b: AnswerValue | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

function hasAnyDraftContent(q: TestQuestion, draft: AnswerValue | undefined): boolean {
  if (draft === undefined || draft === null) return false;
  if (typeof draft === 'string') return draft.trim() !== '';
  if (Array.isArray(draft)) return draft.some((v) => String(v).trim() !== '');
  return Object.values(draft).some((v) => String(v ?? '').trim() !== '');
}

/** Для завдань `cloze` зберегти відповідь можна лише коли заповнені всі пропуски групи. */
function isClozeComplete(q: TestQuestion, draft: AnswerValue | undefined): boolean {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) return false;
  const subIds = q.subIds ?? q.blanks?.map((b) => b.id) ?? [];
  if (subIds.length === 0) return false;
  return subIds.every((sid) => Boolean(draft[sid] && String(draft[sid]).trim() !== ''));
}

/**
 * Центральний незалежний контролер логіки тренажера НМТ.
 */
export class NmtTrainerEngine {
  private readonly catalog: TestCatalog;
  private readonly options: {
    strictAntiCheat: boolean;
    fullNmtBlockDurationMinutes: number;
    breakDurationMinutes: number;
    defaultName: string;
    onComplete?: (results: ExamResults) => void;
  };
  private readonly mainTimer = new CountdownTimer();
  private readonly breakTimer = new CountdownTimer();
  private readonly listeners = new Set<TrainerListener>();
  private state: TrainerState;

  /**
   * Ініціалізує рушій тренажера на основі завантаженого каталогу тестів.
   * Автоматично обирає перший доступний тест для кожного предмета та підтримує
   * перевизначення стартового екрана/режиму/тесту при вбудовуванні як підпроєкту.
   */
  constructor(catalog: TestCatalog, options: TrainerEngineOptions = {}) {
    this.catalog = catalog;
    this.options = {
      strictAntiCheat: options.strictAntiCheat ?? false,
      fullNmtBlockDurationMinutes: options.fullNmtBlockDurationMinutes ?? 120,
      breakDurationMinutes: options.breakDurationMinutes ?? 20,
      defaultName: options.defaultName ?? '',
      onComplete: options.onComplete,
    };

    const defaultSelections: Partial<Record<SubjectId, string>> = {};
    for (const subj of Object.keys(catalog.bySubject) as SubjectId[]) {
      const list = catalog.bySubject[subj];
      if (list && list.length > 0) {
        defaultSelections[subj] = list[0].id;
      }
    }

    if (options.initialTestIdsBySubject) {
      for (const [subj, testId] of Object.entries(options.initialTestIdsBySubject) as Array<
        [SubjectId, string | undefined]
      >) {
        if (testId && catalog.byId[testId]) {
          defaultSelections[subj] = testId;
        }
      }
    }

    const explicitSingleTest = options.initialSingleTestId
      ? catalog.byId[options.initialSingleTestId]
      : undefined;

    if (explicitSingleTest) {
      defaultSelections[explicitSingleTest.subject] = explicitSingleTest.id;
    }

    const firstCatalogSubject = catalog.tests[0]?.subject;
    const defaultSingleSubject: SubjectId =
      explicitSingleTest?.subject ??
      (options.initialSingleSubject && catalog.bySubject[options.initialSingleSubject]?.length > 0
        ? options.initialSingleSubject
        : catalog.bySubject.math.length > 0
          ? 'math'
          : catalog.bySubject.ukr.length > 0
            ? 'ukr'
            : firstCatalogSubject ?? 'math');

    const firstElectiveWithTests = ELECTIVE_SUBJECT_IDS.find(
      (id) => catalog.bySubject[id]?.length > 0,
    );
    const defaultSubject4: SubjectId =
      options.initialSubject4 && catalog.bySubject[options.initialSubject4]?.length > 0
        ? options.initialSubject4
        : catalog.bySubject.phy.length > 0
          ? 'phy'
          : catalog.bySubject.eng.length > 0
            ? 'eng'
            : firstElectiveWithTests ?? 'phy';

    const resolvedMode: ExamMode =
      options.initialMode ?? (hasFullNmtSubjects(catalog) ? 'full_nmt' : 'single_subject');
    const resolvedScreen = options.initialScreen ?? 'login';
    const initialStudentName =
      resolvedScreen === 'login'
        ? this.options.defaultName
        : this.options.defaultName.trim() || 'ПІБ';

    this.state = {
      screen: resolvedScreen === 'testing' ? 'pre_test_rules' : resolvedScreen,
      navView: 'exam',
      studentName: initialStudentName,
      nameError: null,
      mode: resolvedMode,
      selectedSingleSubject: defaultSingleSubject,
      selectedSingleTestId:
        explicitSingleTest?.id ?? defaultSelections[defaultSingleSubject] ?? '',
      selectedSubject4: defaultSubject4,
      selectedTestIdsBySubject: defaultSelections,
      currentBlock: 1,
      block1Subjects:
        resolvedMode === 'single_subject' ? [defaultSingleSubject] : ['ukr', 'math'],
      block2Subjects:
        resolvedMode === 'single_subject' ? [] : ['hist', defaultSubject4],
      activeSubject: resolvedMode === 'single_subject' ? defaultSingleSubject : 'ukr',
      activeQuestionId: '',
      timeLeftSeconds: this.options.fullNmtBlockDurationMinutes * 60,
      breakTimeLeftSeconds: this.options.breakDurationMinutes * 60,
      isBreakReady: false,
      isTimerVisible: true,
      isPlashkaVisible: true,
      isExpanded: false,
      isTestActive: false,
      strictAntiCheat: this.options.strictAntiCheat,
      strikeCount: 0,
      isCheatWarningOpen: false,
      isOffline: false,
      fontSizeLevel: 0,
      draftAnswers: {},
      savedAnswers: {},
      bookmarks: {},
      finishModalStep: 0,
      referenceSubject: null,
      referenceZoom: 1,
      watermarkId: Math.floor(Math.random() * 90000) + 10000,
      results: null,
    };

    if (resolvedScreen === 'testing') {
      this.startTesting();
    }
  }

  /** Повертає повний каталог тестів (для побудови списків предметів і варіантів). */
  getCatalog(): TestCatalog {
    return this.catalog;
  }

  /** Повертає актуальний незмінний знімок стану. */
  getState(): TrainerState {
    return this.state;
  }

  /** Підписує слухача на всі оновлення стану. Повертає функцію відписки. */
  subscribe(listener: TrainerListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  private setState(partial: Partial<TrainerState>): void {
    this.state = { ...this.state, ...partial };
    this.emit();
  }

  /**
   * Повертає конкретний обраний тест для заданого предмета
   * з урахуванням поточного режиму (`full_nmt` чи `single_subject`).
   */
  getTestForSubject(subject: SubjectId): TestDefinition | null {
    if (this.state.mode === 'single_subject' && subject === this.state.selectedSingleSubject) {
      const explicit = this.catalog.byId[this.state.selectedSingleTestId];
      if (explicit) return explicit;
    }
    const chosenId = this.state.selectedTestIdsBySubject[subject];
    if (chosenId && this.catalog.byId[chosenId]) {
      return this.catalog.byId[chosenId];
    }
    const list = getTestsBySubject(this.catalog, subject);
    return list[0] ?? null;
  }

  /** Повертає перелік предметів, активних у поточному екзаменаційному блоці. */
  getCurrentBlockSubjects(): SubjectId[] {
    if (this.state.mode === 'single_subject') {
      return [this.state.selectedSingleSubject];
    }
    return this.state.currentBlock === 1 ? this.state.block1Subjects : this.state.block2Subjects;
  }

  /** Повертає всі предмети поточної сесії (4 для повного НМТ або 1 для окремого тесту). */
  getSessionSubjects(): SubjectId[] {
    if (this.state.mode === 'single_subject') {
      return [this.state.selectedSingleSubject];
    }
    return [...this.state.block1Subjects, ...this.state.block2Subjects];
  }

  // ---------------------------------------------------------------------------
  // Крок 1–3: Вхід, ознайомлення з правилами та вибір тесту
  // ---------------------------------------------------------------------------

  setStudentName(name: string): void {
    this.setState({ studentName: name, nameError: null });
  }

  /**
   * Перевіряє ПІБ за правилами НМТ (українські літери, щонайменше 2 слова по ≥2 літери;
   * порожнє поле замінюється на `"ПІБ"`), скидає старий прогрес і відкриває екран правил.
   */
  submitLogin(): boolean {

    const raw = this.state.studentName.trim();
    let formattedName = 'ПІБ';

    if (raw !== '') {
      if (!UKRAINIAN_NAME_REGEX.test(raw)) {
        this.setState({ nameError: 'ПІБ має містити лише українські літери!' });
        return false;
      }
      const words = raw.split(/\s+/);
      if (words.length < 2) {
        this.setState({
          nameError: "Введіть коректне ПІБ (хоча б Прізвище та Ім'я) або залиште поле порожнім.",
        });
        return false;
      }
      if (!words.every((w) => w.length >= 2)) {
        this.setState({ nameError: 'Кожне слово має містити щонайменше 2 літери.' });
        return false;
      }
      formattedName = words
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
    }

    this.mainTimer.stop();
    this.breakTimer.stop();

    this.setState({
      studentName: formattedName,
      nameError: null,
      screen: 'rules',
      currentBlock: 1,
      timeLeftSeconds: this.options.fullNmtBlockDurationMinutes * 60,
      breakTimeLeftSeconds: this.options.breakDurationMinutes * 60,
      isBreakReady: false,
      strikeCount: 0,
      isCheatWarningOpen: false,
      isTestActive: false,
      draftAnswers: {},
      savedAnswers: {},
      bookmarks: {},
      finishModalStep: 0,
      referenceSubject: null,
      results: null,
    });
    return true;
  }

  acceptRules(): void {
    this.setState({ screen: 'prestart' });
  }

  goToSubjectSelection(): void {
    this.setState({ screen: 'subject_selection' });
  }

  setMode(mode: ExamMode): void {
    this.setState({ mode });
  }

  /** Обирає предмет у режимі окремого тесту й підставляє перший тест цього предмета. */
  setSelectedSingleSubject(subject: SubjectId): void {
    const tests = getTestsBySubject(this.catalog, subject);
    const chosenId =
      this.state.selectedTestIdsBySubject[subject] &&
      this.catalog.byId[this.state.selectedTestIdsBySubject[subject]!]
        ? this.state.selectedTestIdsBySubject[subject]!
        : tests[0]?.id ?? '';
    this.setState({
      selectedSingleSubject: subject,
      selectedSingleTestId: chosenId,
    });
  }

  /** Фіксує вибір конкретного тесту за його `id` (у списку за заголовками). */
  setSelectedSingleTestId(testId: string): void {
    const test = this.catalog.byId[testId];
    if (!test) return;
    this.setState({
      selectedSingleSubject: test.subject,
      selectedSingleTestId: test.id,
      selectedTestIdsBySubject: {
        ...this.state.selectedTestIdsBySubject,
        [test.subject]: test.id,
      },
    });
  }

  /** Обирає 4-й предмет за вибором у повному режимі НМТ. */
  setSelectedSubject4(subject: SubjectId): void {
    const tests = getTestsBySubject(this.catalog, subject);
    const existing = this.state.selectedTestIdsBySubject[subject];
    const nextIds = { ...this.state.selectedTestIdsBySubject };
    if ((!existing || !this.catalog.byId[existing]) && tests[0]) {
      nextIds[subject] = tests[0].id;
    }
    this.setState({
      selectedSubject4: subject,
      block2Subjects: ['hist', subject],
      selectedTestIdsBySubject: nextIds,
    });
  }

  /** Призначає конкретний варіант тесту (за `id`) для предмета у повному режимі НМТ. */
  setSelectedTestForSubject(subject: SubjectId, testId: string): void {
    if (!this.catalog.byId[testId]) return;
    this.setState({
      selectedTestIdsBySubject: {
        ...this.state.selectedTestIdsBySubject,
        [subject]: testId,
      },
      ...(subject === this.state.selectedSingleSubject
        ? { selectedSingleTestId: testId }
        : {}),
    });
  }

  confirmSubjectSelection(): void {
    this.setState({ screen: 'pre_test_rules' });
  }

  backToSubjectSelection(): void {
    this.setState({ screen: 'subject_selection' });
  }

  // ---------------------------------------------------------------------------
  // Крок 4: Запуск тестування, навігація, закладки та таймер
  // ---------------------------------------------------------------------------

  /** Запускає 1-й блок (або окремий предметний тест), скидає відповіді та запускає таймер. */
  startTesting(): void {
    const isSingle = this.state.mode === 'single_subject';
    const firstSubject: SubjectId = isSingle ? this.state.selectedSingleSubject : 'ukr';
    const firstTest = this.getTestForSubject(firstSubject);
    const firstQuestionId = firstTest?.questions[0]?.id ?? '';

    const durationSeconds = isSingle
      ? (firstTest?.durationMinutes ?? SUBJECT_META[firstSubject].defaultDurationMinutes) * 60
      : this.options.fullNmtBlockDurationMinutes * 60;

    this.setState({
      screen: 'testing',
      navView: 'exam',
      currentBlock: 1,
      block1Subjects: isSingle ? [firstSubject] : ['ukr', 'math'],
      block2Subjects: isSingle ? [] : ['hist', this.state.selectedSubject4],
      activeSubject: firstSubject,
      activeQuestionId: firstQuestionId,
      timeLeftSeconds: durationSeconds,
      isTestActive: true,
      isPlashkaVisible: true,
      finishModalStep: 0,
      referenceSubject: null,
      draftAnswers: {},
      savedAnswers: {},
      bookmarks: {},
      results: null,
    });

    this.startBlockTimer();
  }

  private startBlockTimer(): void {
    this.mainTimer.start(
      this.state.timeLeftSeconds,
      (secondsLeft) => {
        this.setState({ timeLeftSeconds: secondsLeft });
      },
      () => {
        if (this.state.mode === 'full_nmt' && this.state.currentBlock === 1) {
          this.startBreakPhase();
        } else {
          this.finishExam(false);
        }
      },
    );
  }

  switchSubject(subject: SubjectId): void {
    const test = this.getTestForSubject(subject);
    const firstQ = test?.questions[0]?.id ?? '';
    this.setState({
      activeSubject: subject,
      activeQuestionId: firstQ,
      navView: 'exam',
    });
  }

  selectQuestion(questionId: string): void {
    this.setState({ activeQuestionId: questionId });
  }

  setNavView(navView: NavView): void {
    this.setState({ navView });
  }

  toggleTimerVisibility(): void {
    this.setState({ isTimerVisible: !this.state.isTimerVisible });
  }

  hidePlashka(): void {
    this.setState({ isPlashkaVisible: false });
  }

  toggleExpanded(): void {
    this.setState({ isExpanded: !this.state.isExpanded });
  }

  toggleBookmark(subject?: SubjectId): void {
    const target = subject ?? this.state.activeSubject;
    const next = {
      ...this.state.bookmarks,
      [target]: !this.state.bookmarks[target],
    };
    this.setState({ bookmarks: next });
  }

  setFontSizeLevel(level: FontSizeLevel): void {
    this.setState({ fontSizeLevel: level });
  }

  stepFontSize(delta: -1 | 1 | 0): void {
    if (delta === 0) {
      this.setState({ fontSizeLevel: 0 });
      return;
    }
    const next = Math.max(-1, Math.min(1, this.state.fontSizeLevel + delta)) as FontSizeLevel;
    this.setState({ fontSizeLevel: next });
  }

  // ---------------------------------------------------------------------------
  // Крок 5: Чернетки та явне збереження відповідей ("Зберегти відповідь")
  // ---------------------------------------------------------------------------

  /** Оновлює чернетку відповіді без зарахування її у фінальний результат. */
  setDraftAnswer(questionId: string, value: AnswerValue): void {
    this.setState({
      draftAnswers: {
        ...this.state.draftAnswers,
        [questionId]: value,
      },
    });
  }

  /**
   * Зараховує поточну чернетку завдання до `savedAnswers`.
   * Лише після виклику цього методу кнопка стає червоною («Збережено») і комірка на сітці підсвічується.
   */
  saveQuestionAnswer(q: TestQuestion): boolean {
    const draft = this.state.draftAnswers[q.id];
    if (q.type === 'cloze') {
      if (!isClozeComplete(q, draft)) {
        return false;
      }
    } else if (!hasAnyDraftContent(q, draft)) {
      return false;
    }

    const normalizedValue = this.normalizeBeforeSave(q, draft!);
    this.setState({
      draftAnswers: {
        ...this.state.draftAnswers,
        [q.id]: normalizedValue,
      },
      savedAnswers: {
        ...this.state.savedAnswers,
        [q.id]: normalizedValue,
      },
    });
    return true;
  }

  private normalizeBeforeSave(q: TestQuestion, draft: AnswerValue): AnswerValue {
    if (q.type === 'text' && typeof draft === 'string') {
      if (q.isOpen) {
        return draft.trim();
      }
      const cleaned = draft.trim().replace(',', '.');
      const num = Number(cleaned);
      if (cleaned !== '' && !Number.isNaN(num)) {
        return String(num);
      }
      return cleaned;
    }

    if (q.type === 'double_text' && typeof draft === 'object' && !Array.isArray(draft)) {
      const norm = (val: string | undefined) => {
        const cleaned = (val ?? '').trim().replace(',', '.');
        const num = Number(cleaned);
        return cleaned !== '' && !Number.isNaN(num) ? String(num) : cleaned;
      };
      return {
        '1': norm(draft['1']),
        '2': norm(draft['2']),
      };
    }

    if (
      q.type === 'triple_text' &&
      q.tripleMode !== 'inputs' &&
      Array.isArray(draft)
    ) {
      return [...draft].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
    }

    return typeof draft === 'object' && !Array.isArray(draft)
      ? { ...draft }
      : Array.isArray(draft)
        ? [...draft]
        : draft;
  }

  /**
   * Повертає стан кнопки збереження:
   * - `'idle'`: відповідь ще не введена (або не заповнені всі пропуски cloze);
   * - `'ready'`: чернетка відрізняється від останньої збереженої відповіді;
   * - `'saved'`: поточний вибір збігається зі збереженою відповіддю.
   */
  getSaveButtonStatus(q: TestQuestion): SaveButtonStatus {
    const draft = this.state.draftAnswers[q.id];
    const saved = this.state.savedAnswers[q.id];

    if (q.type === 'cloze') {
      if (!isClozeComplete(q, draft)) {
        return 'idle';
      }
      if (saved && deepEqualAnswer(draft, saved)) {
        return 'saved';
      }
      return 'ready';
    }

    if (saved && (!draft || deepEqualAnswer(draft, saved))) {
      return 'saved';
    }

    if (hasAnyDraftContent(q, draft)) {
      return 'ready';
    }

    return 'idle';
  }

  /** Повертає `true`, якщо завдання збережене й має підсвічуватися в правій сітці навігації. */
  isQuestionGridSaved(questionId: string): boolean {
    const val = this.state.savedAnswers[questionId];
    if (!val) return false;
    if (typeof val === 'string') return val.trim() !== '';
    if (Array.isArray(val)) return val.length > 0;
    return Object.values(val).some((v) => Boolean(v && String(v).trim() !== ''));
  }

  // ---------------------------------------------------------------------------
  // Крок 6: Завершення блоку, перерва 20 хв, другий блок та фінальні результати
  // ---------------------------------------------------------------------------

  openFinishModal(): void {
    this.setState({ finishModalStep: 1 });
  }

  goToFinishStep2(): void {
    if (this.state.mode === 'full_nmt' && this.state.currentBlock === 1) {
      this.startBreakPhase();
      return;
    }
    this.setState({ finishModalStep: 2 });
  }

  closeFinishModal(): void {
    this.setState({ finishModalStep: 0 });
  }

  /** Формує перелік незбережених завдань у поточному блоці для попередження у модалці. */
  getUnansweredInCurrentBlock(): Array<{
    subject: SubjectId;
    subjectName: string;
    questionNums: Array<number | string>;
  }> {
    const subjects = this.getCurrentBlockSubjects();
    const out: Array<{
      subject: SubjectId;
      subjectName: string;
      questionNums: Array<number | string>;
    }> = [];

    for (const subj of subjects) {
      const test = this.getTestForSubject(subj);
      if (!test) continue;
      const missing: Array<number | string> = [];
      for (const q of test.questions) {
        if (!this.isQuestionGridSaved(q.id)) {
          missing.push(q.num);
        }
      }
      if (missing.length > 0) {
        out.push({
          subject: subj,
          subjectName: test.subjectName,
          questionNums: missing,
        });
      }
    }

    return out;
  }

  /** Рахує зведену кількість збережених відповідей для фінального підтвердження (крок 2). */
  getAnsweredCountsSummary(): Array<{
    subject: SubjectId;
    subjectName: string;
    answered: number;
    total: number;
  }> {
    const subjects = this.getSessionSubjects();
    return subjects
      .map((subj) => {
        const test = this.getTestForSubject(subj);
        if (!test) return null;
        let answered = 0;
        for (const q of test.questions) {
          if (this.isQuestionGridSaved(q.id)) {
            if (q.type === 'cloze') {
              answered += q.subIds?.length ?? q.blanks?.length ?? 1;
            } else {
              answered += 1;
            }
          }
        }
        const total = getQuestionCountDisplay(test.questions) || test.questions.length;
        return {
          subject: subj,
          subjectName: test.subjectName,
          answered,
          total,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }

  /** Завершує 1-й блок і запускає 20-хвилинну перерву між блоками повного НМТ. */
  startBreakPhase(): void {
    this.mainTimer.stop();
    this.breakTimer.stop();
    const breakSeconds = this.options.breakDurationMinutes * 60;

    this.setState({
      screen: 'break',
      isTestActive: false,
      finishModalStep: 0,
      referenceSubject: null,
      breakTimeLeftSeconds: breakSeconds,
      isBreakReady: false,
    });

    this.breakTimer.start(
      breakSeconds,
      (secondsLeft) => {
        this.setState({ breakTimeLeftSeconds: secondsLeft });
      },
      () => {
        this.setState({ breakTimeLeftSeconds: 0, isBreakReady: true });
      },
    );
  }

  /** Дозволяє пропустити очікування під час перерви й відкрити кнопку переходу до 2-го блоку. */
  endBreakEarly(): void {
    this.breakTimer.stop();
    this.setState({
      breakTimeLeftSeconds: 0,
      isBreakReady: true,
    });
  }

  /** Переводить користувача до 2-го блоку (Історія України + предмет за вибором) з новим таймером. */
  startBlock2(): void {
    this.breakTimer.stop();
    const firstBlock2Subj = this.state.block2Subjects[0] ?? 'hist';
    const firstTest = this.getTestForSubject(firstBlock2Subj);

    this.setState({
      screen: 'testing',
      navView: 'exam',
      currentBlock: 2,
      activeSubject: firstBlock2Subj,
      activeQuestionId: firstTest?.questions[0]?.id ?? '',
      timeLeftSeconds: this.options.fullNmtBlockDurationMinutes * 60,
      isTestActive: true,
      finishModalStep: 0,
      referenceSubject: null,
      isBreakReady: false,
    });

    this.startBlockTimer();
  }

  /** Завершує тестування, обчислює результати з поясненнями та відкриває екран підсумків. */
  finishExam(isEarly: boolean): void {
    this.mainTimer.stop();
    this.breakTimer.stop();

    const subjects: SubjectScoreResult[] = [];
    for (const subj of this.getSessionSubjects()) {
      const test = this.getTestForSubject(subj);
      if (test) {
        subjects.push(scoreTest(test, this.state.savedAnswers));
      }
    }

    const results: ExamResults = {
      completedAt: new Date().toISOString(),
      isEarlyFinish: isEarly,
      studentName: this.state.studentName,
      mode: this.state.mode,
      subjects,
    };

    this.setState({
      screen: 'results',
      isTestActive: false,
      finishModalStep: 0,
      referenceSubject: null,
      results,
    });

    this.options.onComplete?.(results);
  }

  // ---------------------------------------------------------------------------
  // Довідкові матеріали, контроль фокусу, вихід і очищення ресурсів
  // ---------------------------------------------------------------------------

  openReference(subj: ReferenceSubject): void {
    this.setState({
      referenceSubject: subj,
      referenceZoom: 1,
    });
  }

  closeReference(): void {
    this.setState({ referenceSubject: null });
  }

  zoomReference(delta: number): void {
    const next = Math.max(0.5, Math.min(3, Math.round((this.state.referenceZoom + delta) * 100) / 100));
    this.setState({ referenceZoom: next });
  }

  recordStrike(): void {
    if (!this.state.strictAntiCheat || !this.state.isTestActive || this.state.screen === 'failed') {
      return;
    }
    const nextStrikes = this.state.strikeCount + 1;
    if (nextStrikes >= 3) {
      this.mainTimer.stop();
      this.breakTimer.stop();
      this.setState({
        strikeCount: nextStrikes,
        isTestActive: false,
        isCheatWarningOpen: false,
        referenceSubject: null,
        screen: 'failed',
      });
    } else {
      this.setState({
        strikeCount: nextStrikes,
        referenceSubject: null,
        isCheatWarningOpen: true,
      });
    }
  }

  dismissCheatWarning(): void {
    this.setState({ isCheatWarningOpen: false });
  }

  setOffline(isOffline: boolean): void {
    this.setState({ isOffline });
  }

  logout(): void {
    this.mainTimer.stop();
    this.breakTimer.stop();
    this.setState({
      screen: 'logged_out',
      isTestActive: false,
      finishModalStep: 0,
      referenceSubject: null,
    });
  }

  restartToLogin(): void {
    this.mainTimer.stop();
    this.breakTimer.stop();
    this.setState({
      screen: 'login',
      navView: 'exam',
      studentName:
        this.state.studentName === 'ПІБ' ? this.options.defaultName : this.state.studentName,
      nameError: null,
      currentBlock: 1,
      timeLeftSeconds: this.options.fullNmtBlockDurationMinutes * 60,
      breakTimeLeftSeconds: this.options.breakDurationMinutes * 60,
      isBreakReady: false,
      isTestActive: false,
      strikeCount: 0,
      isCheatWarningOpen: false,
      draftAnswers: {},
      savedAnswers: {},
      bookmarks: {},
      finishModalStep: 0,
      referenceSubject: null,
      results: null,
    });
  }

  /** Зупиняє всі таймери та відписує слухачів при розмонтуванні застосунку. */
  destroy(): void {
    this.mainTimer.stop();
    this.breakTimer.stop();
    this.listeners.clear();
  }
}
