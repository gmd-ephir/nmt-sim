/**
 * @fileoverview Фінальне попередження про ліміт часу перед запуском таймера (`PreTestRulesScreen`).
 */

import React from 'react';
import { SUBJECT_META } from '../../trainer';
import type { ExamMode, SubjectId, TestDefinition } from '../../trainer';
import { useNmtWebConfig } from '../config';

interface PreTestRulesScreenProps {
  mode: ExamMode;
  selectedSubject4: SubjectId;
  selectedSingleSubject: SubjectId;
  singleTest: TestDefinition | null;
  onStart: () => void;
  onBack: () => void;
}

/** Екран фінальної перевірки вибраного тесту/режиму перед запуском таймера. */
export const PreTestRulesScreen: React.FC<PreTestRulesScreenProps> = ({
  mode,
  selectedSubject4,
  selectedSingleSubject,
  singleTest,
  onStart,
  onBack,
}) => {
  const config = useNmtWebConfig();
  const subj4Genitive = SUBJECT_META[selectedSubject4]?.genitive ?? 'предмета на вибір';
  const singleDuration = singleTest?.durationMinutes ?? SUBJECT_META[selectedSingleSubject].defaultDurationMinutes;

  return (
    <div id="screen-rules" className="overlay-screen">
      <div className="prestart-box" style={{ background: '#f0f7f4', borderColor: '#cce3d8' }}>
        {mode === 'full_nmt' ? (
          <>
            <h2 style={{ marginTop: 0 }}>
              Тест &quot;{config.preTestTitle}&quot; обмежений у часі (4 години).
            </h2>
            <p style={{ lineHeight: 1.6 }}>
              Національний мультипредметний тест (НМТ) містить завдання з навчальних предметів, а саме української мови, математики, історії України та{' '}
              <span id="chosen-subject-display">{subj4Genitive}</span>. На виконання відведено 240 хвилин (4 години). Слідкуйте за таймером.
              <br />
              <br />
              Як тільки Ви натиснете на кнопку «Розпочати роботу над тестом»,{' '}
              <strong>автоматично розпочнеться відлік часу.</strong>
              <br />
              <br />
              <b>ЗАБОРОНЕНО:</b> перемикати вкладинки, згортати вікно, відкривати сторонні програми.
            </p>
          </>
        ) : (
          <>
            <h2 style={{ marginTop: 0 }}>
              Тест «{singleTest?.title ?? SUBJECT_META[selectedSingleSubject].name}» обмежений у часі ({singleDuration} хв).
            </h2>
            <p style={{ lineHeight: 1.6 }}>
              Ви обрали окремий предметний тест з <b>{SUBJECT_META[selectedSingleSubject].genitive}</b>. Загальна кількість завдань у тесті: <b>{singleTest?.questions.length ?? 0}</b>. На виконання відведено {singleDuration} хвилин.
              <br />
              <br />
              Після завершення тесту Ви отримаєте підсумкову таблицю результатів та детальні пояснення до кожного завдання.
            </p>
          </>
        )}

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 10 }}>
          <button id="btn-start-test" type="button" className="big-btn" onClick={onStart}>
            Розпочати роботу над тестом ➔
          </button>
          <button type="button" className="btn-outline" onClick={onBack}>
            ← Змінити тест
          </button>
        </div>
      </div>
    </div>
  );
};
