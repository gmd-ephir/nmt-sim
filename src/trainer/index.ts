/**
 * @fileoverview Публічна точка входу незалежного пакета логіки тренажера (`/src/trainer/`).
 * Усі зовнішні модулі (зокрема `/src/web/`) повинні імпортувати типи, рушій та утиліти саме звідси.
 */

export {
  ELECTIVE_SUBJECT_IDS,
  LETTERS_CYRILLIC,
  LETTERS_LATIN,
  SUBJECT_LIST,
  SUBJECT_META,
  createTestCatalog,
  extractTestsFromGlob,
  getQuestionCountDisplay,
  getTestsBySubject,
  hasFullNmtSubjects,
  latinToDisplayLetter,
  loadTestsFromUrls,
  normalizeLetterToLatin,
  parseTestJson,
} from './registry';
export {
  NMT_SUBJECT_SCORE_SPECS,
  estimateNmtScaleScore,
  evaluateQuestion,
  formatCorrectAnswer,
  formatUserAnswer,
  getMinThresholdPoints,
  scoreTest,
} from './scoring';
export { CountdownTimer, formatHms, formatMs } from './timer';
export { NmtTrainerEngine } from './engine';
export type { SaveButtonStatus, TrainerListener } from './engine';
export type {
  AnswerMap,
  AnswerValue,
  BookmarkMap,
  ClozeBlank,
  ExamMode,
  ExamResults,
  FontSizeLevel,
  MatchPair,
  NavView,
  QuestionScoreResult,
  QuestionType,
  ReferenceSubject,
  ScreenStage,
  SubjectId,
  SubjectMeta,
  SubjectScoreResult,
  TestCatalog,
  TestDefinition,
  TestQuestion,
  TrainerEngineOptions,
  TrainerState,
} from './types';
