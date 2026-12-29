/**
 * @fileoverview Двокрокова модалка підтвердження завершення тесту або 1-го блоку (`FinishModal`).
 */

import React from 'react';
import type { ExamMode, NmtTrainerEngine } from '../../trainer';

interface FinishModalProps {
  engine: NmtTrainerEngine;
  /** `0` — закрито, `1` — список незбережених завдань, `2` — остаточне підтвердження. */
  step: 0 | 1 | 2;
  mode: ExamMode;
  currentBlock: 1 | 2;
  onStep2: () => void;
  onFinishBlock1: () => void;
  onFinishExam: () => void;
  onClose: () => void;
}

/** Модальне вікно перевірки незбережених відповідей перед здачею роботи. */
export const FinishModal: React.FC<FinishModalProps> = ({
  engine,
  step,
  mode,
  currentBlock,
  onStep2,
  onFinishBlock1,
  onFinishExam,
  onClose,
}) => {
  if (step === 0) return null;

  const isBlock1OfFull = mode === 'full_nmt' && currentBlock === 1;
  const unanswered = engine.getUnansweredInCurrentBlock();
  const countsSummary = engine.getAnsweredCountsSummary();

  return (
    <div id="finish-modal-overlay" className="modal-overlay">
      <div className="finish-modal" id="finish-modal-content">
        {step === 1 && (
          <div id="finish-step-1">
            <div className="modal-title">
              Ви впевнені, що бажаєте завершити роботу над тестом?
            </div>
            <div className="modal-text">
              Переконайтеся, що Ви натиснули на &quot;Зберегти відповідь&quot; біля кожного виконаного завдання. Ви можете повернутися до будь-якого і надати та/або зберегти відповідь.
            </div>
            <div className="modal-buttons">
              <button
                type="button"
                className="btn-outline"
                id="btn-final-yes"
                onClick={() => {
                  if (isBlock1OfFull) {
                    onFinishBlock1();
                  } else {
                    onStep2();
                  }
                }}
              >
                {isBlock1OfFull
                  ? 'Завершити 1-й блок та перейти до перерви'
                  : 'Завершити іспит та побачити результати'}
              </button>
              <button
                type="button"
                className="big-btn"
                style={{ padding: '10px 20px', fontSize: 14 }}
                onClick={onClose}
              >
                Ні, повернутися до виконання
              </button>
            </div>

            {unanswered.length > 0 && (
              <div className="unanswered-box" id="unanswered-warning">
                <div
                  style={{
                    background: 'var(--primary-red)',
                    color: 'white',
                    borderRadius: '50%',
                    minWidth: 24,
                    height: 24,
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    fontWeight: 'bold',
                  }}
                >
                  !
                </div>
                <div>
                  <b>Не надано та/або не збережено відповіді до таких завдань:</b>
                  <br />
                  <span style={{ marginTop: 5, display: 'block', fontSize: 13 }}>
                    {unanswered.map((u) => (
                      <div key={u.subject}>
                        <b>{u.subjectName}:</b> Завдання {u.questionNums.join(', ')}
                      </div>
                    ))}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div id="finish-step-2">
            <div className="modal-title" style={{ fontSize: 18 }}>
              Для складання іспиту відведена лише одна спроба. Чи дійсно Ви підтверджуєте намір надіслати надані відповіді та завершити роботу над тестом, після чого повернутися до роботи буде не можливо?
            </div>
            <div className="modal-buttons">
              <button type="button" className="btn-outline" onClick={onFinishExam}>
                Так, завершити роботу
              </button>
              <button
                type="button"
                className="big-btn"
                style={{ padding: '10px 20px', fontSize: 14 }}
                onClick={onClose}
              >
                Ні, повернутися до виконання
              </button>
            </div>

            <div className="unanswered-box" style={{ marginTop: 20, alignItems: 'center' }}>
              <div
                style={{
                  background: 'var(--primary-red)',
                  color: 'white',
                  borderRadius: '50%',
                  minWidth: 24,
                  height: 24,
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  fontWeight: 'bold',
                }}
              >
                !
              </div>
              <div style={{ width: '100%' }}>
                <b style={{ fontSize: 16 }}>Кількість наданих відповідей від загальної:</b>
                <br />
                <br />
                {countsSummary.map((item) => (
                  <div key={item.subject} style={{ fontSize: 14, marginBottom: 8 }}>
                    <b>{item.subjectName}:</b> {item.answered} / {item.total}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
