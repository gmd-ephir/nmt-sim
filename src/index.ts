/**
 * @fileoverview Єдина публічна точка входу тренажера НМТ для підключення як підпроєкту.
 *
 * Дозволяє іншим проєктам імпортувати одночасно:
 * - готовий компонент із вебінтерфейсом (`/src/web/`): `NmtTrainerRoot`, `NmtApp`, `NmtWebConfig`;
 * - незалежне headless-ядро (`/src/trainer/`): `NmtTrainerEngine`, `createTestCatalog`, `parseTestJson`, `scoreTest`.
 */

export * from './trainer';
export * from './web';
