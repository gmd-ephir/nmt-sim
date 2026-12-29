/**
 * @fileoverview Екран вибору формату тестування, предмета та варіанта тесту за його заголовком (`title`).
 *
 * Автоматично підтягує всі тести з `TestCatalog`: якщо для предмета в `/data/`
 * існує більше одного тесту, відображається `<select>` із заголовками варіантів.
 */

import React from 'react';
import {
  ELECTIVE_SUBJECT_IDS,
  SUBJECT_LIST,
  SUBJECT_META,
  getTestsBySubject,
} from '../../trainer';
import type { ExamMode, SubjectId, TestCatalog } from '../../trainer';
import { useNmtWebConfig } from '../config';

interface SubjectSelectionScreenProps {
  catalog: TestCatalog;
  mode: ExamMode;
  selectedSingleSubject: SubjectId;
  selectedSingleTestId: string;
  selectedSubject4: SubjectId;
  selectedTestIdsBySubject: Partial<Record<SubjectId, string>>;
  onModeChange: (mode: ExamMode) => void;
  onSelectSingleSubject: (subject: SubjectId) => void;
  onSelectSingleTest: (testId: string) => void;
  onSelectSubject4: (subject: SubjectId) => void;
  onSelectTestForSubject: (subject: SubjectId, testId: string) => void;
  onConfirm: () => void;
}

/** Компонент вибору режиму (`Повний НМТ` або `Окремий тест`) і тесту за заголовком. */
export const SubjectSelectionScreen: React.FC<SubjectSelectionScreenProps> = ({
  catalog,
  mode,
  selectedSingleSubject,
  selectedSingleTestId,
  selectedSubject4,
  selectedTestIdsBySubject,
  onModeChange,
  onSelectSingleSubject,
  onSelectSingleTest,
  onSelectSubject4,
  onSelectTestForSubject,
  onConfirm,
}) => {
  const config = useNmtWebConfig();
  const coreSubjects: SubjectId[] = ['math', 'phy', 'ukr', 'hist'];
  const effectiveMode: ExamMode =
    config.allowedModes.includes(mode) ? mode : config.allowedModes[0];

  /**
   * Рендерить селектор тесту за заголовком (коли для предмета > 1 тесту)
   * або інформаційну картку з назвою й описом єдиного наявного тесту.
   */
  const renderVariantSelect = (subject: SubjectId, labelPrefix?: string) => {
    const tests = getTestsBySubject(catalog, subject);
    if (tests.length === 0) return null;

    const currentId =
      subject === selectedSingleSubject && mode === 'single_subject'
        ? selectedSingleTestId
        : selectedTestIdsBySubject[subject] ?? tests[0].id;
    const selectedTest = tests.find((t) => t.id === currentId) ?? tests[0];

    return (
      <div
        key={subject}
        style={{
          marginTop: 8,
          marginBottom: 10,
          padding: '8px 10px',
          background: '#fafafa',
          border: '1px solid #e0e0e0',
          borderRadius: 4,
        }}
      >
        {labelPrefix && (
          <div style={{ fontSize: 12, fontWeight: 600, color: '#555', marginBottom: 4 }}>
            {labelPrefix}
          </div>
        )}
        {tests.length > 1 ? (
          <select
            className="test-variant-select"
            value={selectedTest.id}
            onChange={(e) => {
              if (mode === 'single_subject' && subject === selectedSingleSubject) {
                onSelectSingleTest(e.target.value);
              } else {
                onSelectTestForSubject(subject, e.target.value);
              }
            }}
          >
            {tests.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} ({t.questions.length} завд.)
              </option>
            ))}
          </select>
        ) : (
          <div style={{ fontSize: 13, fontWeight: 600, color: '#333' }}>
            {selectedTest.title} ({selectedTest.questions.length} завд.)
          </div>
        )}
        {selectedTest.description && (
          <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
            {selectedTest.description}
          </div>
        )}
      </div>
    );
  };

  // Показуємо селектор варіантів у повному режимі НМТ для будь-якого з 4 предметів, де > 1 тесту.
  const fullNmtSubjectsWithMultiple = (['ukr', 'math', 'hist', selectedSubject4] as SubjectId[]).filter(
    (subj, idx, arr) =>
      arr.indexOf(subj) === idx && getTestsBySubject(catalog, subj).length > 1,
  );

  return (
    <div id="screen-subject-selection" className="overlay-screen">
      <div
        className="prestart-box"
        style={{
          background: '#fff',
          borderColor: 'var(--border-color)',
          width: '100%',
          maxWidth: 560,
          padding: '22px 30px',
          margin: '0 auto',
          maxHeight: '92vh',
          overflowY: 'auto',
        }}
      >
        <div
          className="prestart-header"
          style={{ marginTop: 0, marginBottom: 15, fontSize: 18 }}
        >
          Вибір тесту та формату проходження
        </div>

        {config.allowedModes.length > 1 && (
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              marginBottom: 16,
              borderBottom: '1px solid var(--border-color)',
              paddingBottom: 12,
            }}
          >
            {config.allowedModes.includes('full_nmt') && (
              <button
                type="button"
                className={effectiveMode === 'full_nmt' ? 'big-btn' : 'btn-outline'}
                style={{
                  flex: '1 1 200px',
                  padding: '9px 12px',
                  fontSize: 14,
                }}
                onClick={() => onModeChange('full_nmt')}
              >
                Повний НМТ (4 предмети)
              </button>
            )}
            {config.allowedModes.includes('single_subject') && (
              <button
                type="button"
                className={effectiveMode === 'single_subject' ? 'big-btn' : 'btn-outline'}
                style={{
                  flex: '1 1 200px',
                  padding: '9px 12px',
                  fontSize: 14,
                }}
                onClick={() => onModeChange('single_subject')}
              >
                Окремий тест (на вибір)
              </button>
            )}
          </div>
        )}

        {effectiveMode === 'full_nmt' ? (
          <>
            <p style={{ lineHeight: 1.4, fontSize: 14, marginBottom: 12 }}>
              Вкажіть <b>один</b> навчальний предмет, який Ви бажаєте складати як 4-й предмет за вибором.
            </p>

            <div
              className="answers-list"
              style={{ marginBottom: 16, fontWeight: 600, gap: 6, fontSize: 15 }}
            >
              {ELECTIVE_SUBJECT_IDS.map((subjId) => {
                const meta = SUBJECT_META[subjId];
                const count = getTestsBySubject(catalog, subjId).length;
                return (
                  <label key={subjId} className="answer-item" style={{ padding: 6 }}>
                    <input
                      type="radio"
                      name="subject4"
                      value={subjId}
                      checked={selectedSubject4 === subjId}
                      onChange={() => onSelectSubject4(subjId)}
                    />
                    <span>
                      {meta.name}
                      {count > 1 ? (
                        <span style={{ color: '#888', fontSize: 12, fontWeight: 400 }}>
                          {' '}
                          ({count} тестів)
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>

            {fullNmtSubjectsWithMultiple.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#333', marginBottom: 6 }}>
                  Вибір варіанта тесту за заголовком:
                </div>
                {fullNmtSubjectsWithMultiple.map((subj) =>
                  renderVariantSelect(subj, SUBJECT_META[subj].name),
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <p style={{ lineHeight: 1.4, fontSize: 14, marginBottom: 10 }}>
              Оберіть навчальний предмет та конкретний тест за його заголовком із папки <code>/data/</code>:
            </p>

            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary-red)', marginBottom: 4 }}>
              ОСНОВНІ ПРЕДМЕТИ
            </div>
            <div
              className="answers-list"
              style={{ marginBottom: 12, fontWeight: 600, gap: 4, fontSize: 15 }}
            >
              {coreSubjects.map((subjId) => {
                const meta = SUBJECT_META[subjId];
                const testsCount = getTestsBySubject(catalog, subjId).length;
                return (
                  <label
                    key={subjId}
                    className="answer-item"
                    style={{ padding: 6, opacity: testsCount === 0 ? 0.5 : 1 }}
                  >
                    <input
                      type="radio"
                      name="singleSubject"
                      value={subjId}
                      disabled={testsCount === 0}
                      checked={selectedSingleSubject === subjId}
                      onChange={() => onSelectSingleSubject(subjId)}
                    />
                    <span>
                      {meta.name}{' '}
                      <span style={{ color: '#888', fontSize: 12, fontWeight: 400 }}>
                        ({testsCount} {testsCount === 1 ? 'тест' : 'тести'})
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#666', marginBottom: 4 }}>
                АБО ІНШИЙ ПРЕДМЕТ З КАТАЛОГУ:
              </label>
              <select
                className="test-variant-select"
                value={selectedSingleSubject}
                onChange={(e) => onSelectSingleSubject(e.target.value as SubjectId)}
              >
                {SUBJECT_LIST.map((meta) => {
                  const count = getTestsBySubject(catalog, meta.id).length;
                  return (
                    <option key={meta.id} value={meta.id} disabled={count === 0}>
                      {meta.name} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            <div style={{ marginBottom: 16 }}>
              {renderVariantSelect(
                selectedSingleSubject,
                `Тест для предмета «${SUBJECT_META[selectedSingleSubject].name}»:`,
              )}
            </div>
          </>
        )}

        <button
          id="btn-final-start"
          type="button"
          className="big-btn"
          style={{ width: '100%', padding: 10, fontSize: 16 }}
          onClick={onConfirm}
        >
          Підтвердити
        </button>
      </div>
    </div>
  );
};
