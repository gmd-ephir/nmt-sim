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
  convertMathV2MarkupToHtml,
  isMathV2Data,
  isMathV2Item,
  isMathV2Wrapped,
  parseMathV2Tests,
} from './mathV2';
export type { MathV2QuestionKind } from './mathV2';
export {
  convertPhysicsV2MarkupToHtml,
  isPhysicsV2Data,
  isPhysicsV2Item,
  isPhysicsV2Wrapped,
  parsePhysicsV2Tests,
} from './physicsV2';
export type { PhysicsV2QuestionKind } from './physicsV2';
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
  ParseTestOptions,
  QuestionScoreResult,
  QuestionType,
  ReferenceSubject,
  ScreenStage,
  SubjectId,
  SubjectMeta,
  SubjectScoreResult,
  TestCatalog,
  TestDefinition,
  TestFormat,
  TestQuestion,
  TrainerEngineOptions,
  TrainerState,
} from './types';
