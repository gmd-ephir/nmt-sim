/**
 * @fileoverview Екран результатів тестування (`ResultsScreen`) та детального розбору з поясненнями.
 *
 * Відображає зведену таблицю балів НМТ, орієнтовну оцінку за шкалою 100–200,
 * а нижче — фільтрований список усіх завдань із відповідями користувача, ключем і полем «пояснення».
 */

import React, { useState } from 'react';
import type { ExamResults, QuestionScoreResult } from '../../trainer';
import { Header } from './Header';
import { MathHtml } from './MathHtml';

interface ResultsScreenProps {
  /** Сформований рушієм підсумковий звіт за сесію. */
  results: ExamResults;
  /** Повертає користувача на екран вибору іншого предмета або варіанта тесту. */
  onChooseAnotherTest: () => void;
  /** Завершує сесію та виходить на початковий екран. */
  onLogout: () => void;
}

type ReviewFilter = 'all' | 'incorrect' | 'unanswered';

/** Сторінка підсумків тестування та детального аналізу відповідей із поясненнями. */
export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  results,
  onChooseAnotherTest,
  onLogout,
}) => {
  const [selectedSubjectIdx, setSelectedSubjectIdx] = useState(0);
  const [filter, setFilter] = useState<ReviewFilter>('all');

  const activeSubjectResult = results.subjects[selectedSubjectIdx] ?? results.subjects[0];
  const headerText = results.isEarlyFinish
    ? 'Ви дочасно завершили роботу над тестом.'
    : 'Час тестування вичерпано. Тест завершено.';

  const filteredQuestions: QuestionScoreResult[] = activeSubjectResult
    ? activeSubjectResult.questions.filter((item) => {
        if (filter === 'incorrect') return item.hasAnswerKey && item.isCorrect === false;
        if (filter === 'unanswered') return !item.isAnswered;
        return true;
      })
    : [];

  return (
    <div style={{ background: '#fff', minHeight: '100vh' }}>
      <Header studentName={results.studentName} onLogout={onLogout} />

      <div
        style={{
          background: 'white',
          padding: 20,
          maxWidth: 960,
          margin: '32px auto',
          border: '1px solid #ccc',
          boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
        }}
      >
        <div
          style={{
            padding: 20,
            background: '#f8f9fa',
            borderRadius: 4,
            marginBottom: 20,
            fontSize: 18,
            fontWeight: 'bold',
            color: '#333',
          }}
        >
          {headerText}
        </div>

        <div
          style={{
            border: '2px solid #c61036',
            padding: 15,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 15,
          }}
        >
          <div
            style={{
              background: '#c61036',
              color: 'white',
              borderRadius: '50%',
              minWidth: 24,
              height: 24,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              fontWeight: 'bold',
              marginTop: 10,
            }}
          >
            !
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr>
                <th
                  style={{
                    padding: 10,
                    border: '1px solid #ddd',
                    background: '#fff',
                    textAlign: 'left',
                  }}
                >
                  Назва навчального предмета
                </th>
                <th
                  style={{
                    padding: 10,
                    border: '1px solid #ddd',
                    background: '#fff',
                    textAlign: 'left',
                  }}
                >
                  Надано та збережено відповідей
                </th>
                <th
                  style={{
                    padding: 10,
                    border: '1px solid #ddd',
                    background: '#fff',
                    textAlign: 'left',
                  }}
                >
                  Тестовий бал
                </th>
                <th
                  style={{
                    padding: 10,
                    border: '1px solid #ddd',
                    background: '#fff',
                    textAlign: 'left',
                  }}
                >
                  Орієнтовно (100–200)
                </th>
              </tr>
            </thead>
            <tbody>
              {results.subjects.map((subj) => (
                <tr key={subj.testId}>
                  <td style={{ padding: 10, border: '1px solid #ddd' }}>
                    <b>{subj.subjectName}</b>
                    <div style={{ fontSize: 12, color: '#666' }}>{subj.testTitle}</div>
                  </td>
                  <td style={{ padding: 10, border: '1px solid #ddd' }}>
                    {subj.answeredCount} з {subj.totalQuestions}
                  </td>
                  <td
                    style={{
                      padding: 10,
                      border: '1px solid #ddd',
                      background: '#a8f0a8',
                      fontWeight: 'bold',
                      color: '#333',
                      textAlign: 'center',
                    }}
                  >
                    {subj.maxPoints > 0
                      ? `${subj.earnedPoints} / ${subj.maxPoints}`
                      : subj.earnedPoints}
                  </td>
                  <td
                    style={{
                      padding: 10,
                      border: '1px solid #ddd',
                      textAlign: 'center',
                      fontWeight: 'bold',
                    }}
                  >
                    {subj.nmtScaleScore === null ? (
                      '—'
                    ) : subj.nmtScaleScore === 0 ? (
                      <span style={{ color: '#c61036' }}>
                        Не склав
                        <div style={{ fontSize: 11, fontWeight: 'normal', color: '#666' }}>
                          Поріг: {subj.minThresholdPoints} б.
                        </div>
                      </span>
                    ) : (
                      <span>
                        ~{subj.nmtScaleScore}
                        <div style={{ fontSize: 11, fontWeight: 'normal', color: '#666' }}>
                          Поріг: {subj.minThresholdPoints} б.
                        </div>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div
          style={{
            textAlign: 'center',
            marginTop: 20,
            fontWeight: 'bold',
            color: 'var(--primary-red)',
            fontSize: 16,
          }}
        >
          Нижче наведено розбір завдань, правильні відповіді та детальні пояснення.
        </div>

        <div style={{ textAlign: 'center', marginTop: 18 }}>
          <button
            type="button"
            className="big-btn"
            style={{ padding: '10px 28px', fontSize: 15 }}
            onClick={onChooseAnotherTest}
          >
            Обрати інший тест ➔
          </button>
        </div>
      </div>

      {activeSubjectResult && (
        <div
          style={{
            background: 'white',
            padding: 24,
            maxWidth: 960,
            margin: '0 auto 40px auto',
            border: '1px solid #dcdcdc',
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
          }}
        >
          <h3 style={{ marginTop: 0, marginBottom: 14, fontSize: 20, color: '#222' }}>
            Детальний розбір та пояснення
          </h3>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 20,
              borderBottom: '1px solid #e0e0e0',
              paddingBottom: 12,
            }}
          >
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {results.subjects.map((subj, idx) => (
                <button
                  key={subj.testId}
                  type="button"
                  onClick={() => setSelectedSubjectIdx(idx)}
                  style={{
                    padding: '8px 14px',
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: 'pointer',
                    borderRadius: 4,
                    border:
                      idx === selectedSubjectIdx
                        ? '1px solid var(--primary-red)'
                        : '1px solid #ccc',
                    background:
                      idx === selectedSubjectIdx ? 'var(--primary-red)' : '#fff',
                    color: idx === selectedSubjectIdx ? '#fff' : '#333',
                  }}
                >
                  {subj.subjectName}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={filter === 'all' ? 'btn-outline' : 'nav-btn'}
                style={{ padding: '6px 12px', fontSize: 13 }}
                onClick={() => setFilter('all')}
              >
                Усі ({activeSubjectResult.questions.length})
              </button>
              <button
                type="button"
                className={filter === 'incorrect' ? 'btn-outline' : 'nav-btn'}
                style={{ padding: '6px 12px', fontSize: 13 }}
                onClick={() => setFilter('incorrect')}
              >
                Помилкові
              </button>
              <button
                type="button"
                className={filter === 'unanswered' ? 'btn-outline' : 'nav-btn'}
                style={{ padding: '6px 12px', fontSize: 13 }}
                onClick={() => setFilter('unanswered')}
              >
                Без відповіді
              </button>
            </div>
          </div>

          {filteredQuestions.length === 0 ? (
            <div style={{ padding: 20, color: '#666', textAlign: 'center' }}>
              За обраним фільтром завдань не знайдено.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {filteredQuestions.map((item) => {
                const statusColor =
                  item.isCorrect === true
                    ? '#28a745'
                    : item.isCorrect === false
                      ? '#c61036'
                      : '#666';

                const statusLabel =
                  item.isCorrect === true
                    ? `Правильно (+${item.earnedPoints}/${item.maxPoints} б.)`
                    : item.isCorrect === false
                      ? `Неправильно / частково (${item.earnedPoints}/${item.maxPoints} б.)`
                      : item.isAnswered
                        ? 'Відповідь зафіксовано'
                        : 'Без відповіді';

                return (
                  <div
                    key={item.question.id}
                    style={{
                      border: '1px solid #e0e0e0',
                      borderLeft: `5px solid ${statusColor}`,
                      borderRadius: 4,
                      padding: 18,
                      background: '#fff',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 10,
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <strong style={{ fontSize: 16 }}>
                        Завдання {item.question.num}
                      </strong>
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: statusColor,
                        }}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <div className="question-text" style={{ marginBottom: 12, fontSize: 15 }}>
                      <MathHtml html={item.question.text} />
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                        gap: 12,
                        fontSize: 14,
                        marginBottom: 12,
                      }}
                    >
                      <div
                        style={{
                          padding: '10px 12px',
                          background:
                            item.isCorrect === false && item.isAnswered
                              ? '#fff5f5'
                              : item.isCorrect === true
                                ? '#f2fbf4'
                                : '#f8f9fa',
                          border:
                            item.isCorrect === false && item.isAnswered
                              ? '1px solid #f5c2c7'
                              : item.isCorrect === true
                                ? '1px solid #badbcc'
                                : '1px solid #e2e6ea',
                          borderRadius: 4,
                          lineHeight: 1.5,
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            marginBottom: 4,
                            color:
                              item.isCorrect === false && item.isAnswered
                                ? '#c61036'
                                : item.isCorrect === true
                                  ? '#1e7e34'
                                  : '#333',
                          }}
                        >
                          Ваша відповідь:
                        </div>
                        <MathHtml html={item.userAnswerDisplay} />
                      </div>

                      <div
                        style={{
                          padding: '10px 12px',
                          background: '#f2fbf4',
                          border: '1px solid #badbcc',
                          borderRadius: 4,
                          lineHeight: 1.5,
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            marginBottom: 4,
                            color: '#1e7e34',
                          }}
                        >
                          Правильна відповідь:
                        </div>
                        <MathHtml html={item.correctAnswerDisplay} />
                      </div>
                    </div>

                    <div
                      style={{
                        background: '#fdf5f6',
                        borderLeft: '4px solid var(--primary-red)',
                        padding: '10px 14px',
                        fontSize: 14,
                        lineHeight: 1.55,
                        color: '#333',
                      }}
                    >
                      <b>Пояснення: </b>
                      <MathHtml html={item.explanation} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
