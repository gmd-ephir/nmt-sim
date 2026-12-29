/**
 * @fileoverview Публічна точка входу веб-інтерфейсу симулятора (`/src/web/`).
 *
 * Інтерфейс можна використовувати двома способами:
 * 1. Готовий компонент `<NmtTrainerRoot tests={...} options={...} config={...} />` — найпростіший спосіб підключити тренажер у сторонній проєкт;
 * 2. `<NmtApp engine={engine} config={...} />` — якщо батьківський проєкт сам створює `NmtTrainerEngine`.
 */

export { NmtApp } from './NmtApp';
export type { NmtAppProps } from './NmtApp';
export { NmtTrainerRoot } from './NmtTrainerRoot';
export type { NmtTrainerRootProps } from './NmtTrainerRoot';
export {
  DEFAULT_NMT_WEB_CONFIG,
  NmtWebConfigContext,
  resolveNmtWebConfig,
  useNmtWebConfig,
} from './config';
export type { NmtWebConfig, ResolvedNmtWebConfig } from './config';
export { REFERENCE_SHEETS } from './data/referenceSheets';
export type { ReferencePdfSheet } from './data/referenceSheets';
