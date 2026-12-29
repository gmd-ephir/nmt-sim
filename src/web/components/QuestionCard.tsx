/**
 * @fileoverview Картка одного тестового завдання (`QuestionCard`).
 *
 * Відображає інструкцію (для першого завдання кожного типу), умову, інтерактивні
 * елементи відповіді для всіх 6 типів завдань НМТ, кнопку збереження та необов'язкову
 * кнопку переходу до наступного предмета в блоці.
 */

import React, { useState } from 'react';
import {
  LETTERS_CYRILLIC,
  LETTERS_LATIN,
} from '../../trainer';
import type { AnswerValue, SaveButtonStatus, TestQuestion } from '../../trainer';
import { MathHtml } from './MathHtml';

interface QuestionCardProps {
  /** Дані поточного завдання. */
  question: TestQuestion;
  /** HTML-підказка над першим завданням певного типу (або `null`). */
  instructionHtml: string | null;
  /** Незбережена чернетка відповіді користувача. */
  draftAnswer: AnswerValue | undefined;
  /** Візуальний стан кнопки збереження (`'idle' | 'ready' | 'saved'`). */
  saveStatus: SaveButtonStatus;
  /** Викликається при будь-якій зміні чернетки відповіді. */
  onDraftChange: (value: AnswerValue) => void;
  /** Викликається при натисканні на «Зберегти відповідь». */
  onSave: () => void;
  /** Кнопка швидкого переходу до наступного предмета після останнього завдання. */
  nextSubjectAction?: { label: string; onClick: () => void } | null;
}

/** Дозволяє вводити лише числа (включно з мінусом на початку та одним розділювачем `,` або `.`). */
function sanitizeNumericInput(raw: string): string {
  let val = raw.replace(/[^0-9.,-]/g, '');
  if (val.indexOf('-') > 0) val = val.replace(/-/g, '');
  const parts = val.split(/[.,]/);
  if (parts.length > 2) {
    val = parts[0] + '.' + parts.slice(1).join('');
  }
  return val;
}

/** Компонент рендерингу та взаємодії з окремим завданням тесту. */
export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  instructionHtml,
  draftAnswer,
  saveStatus,
  onDraftChange,
  onSave,
  nextSubjectAction,
}) => {
  const [dragVal, setDragVal] = useState<string | null>(null);
  const [touchSelectedVal, setTouchSelectedVal] = useState<string | null>(null);
  const [overZone, setOverZone] = useState<number | null>(null);

  const letters = question.letters ?? [...LETTERS_CYRILLIC];

  /** Прив'язує перетягнуту літеру до номера рядка і прибирає її дубль з інших рядків. */
  const handleMatchAssign = (pairNum: number, val: string) => {
    const current =
      draftAnswer && typeof draftAnswer === 'object' && !Array.isArray(draftAnswer)
        ? { ...draftAnswer }
        : {};
    for (const key of Object.keys(current)) {
      if (current[key] === val) {
        delete current[key];
      }
    }
    current[String(pairNum)] = val;
    onDraftChange(current);
  };

  /** Повертає перетягнуту картку з комірки відповіді назад до правого списку. */
  const handleMatchRemove = (pairNum: number) => {
    const current =
      draftAnswer && typeof draftAnswer === 'object' && !Array.isArray(draftAnswer)
        ? { ...draftAnswer }
        : {};
    delete current[String(pairNum)];
    onDraftChange(current);
  };

  /** Рендерить механіку Drag & Drop для завдань на відповідність / послідовність. */
  const renderMatch = () => {
    const matchMap =
      draftAnswer && typeof draftAnswer === 'object' && !Array.isArray(draftAnswer)
        ? draftAnswer
        : {};
    const assignedValues = new Set(Object.values(matchMap));
    const opts = question.opts ?? [];
    const pairs = question.pairs ?? [];

    return (
      <div>
        {touchSelectedVal && (
          <div
            style={{
              fontSize: 13,
              color: 'var(--primary-red)',
              fontWeight: 600,
              marginBottom: 10,
              padding: '6px 10px',
              background: '#fdf5f6',
              border: '1px solid #f5c2c7',
              borderRadius: 4,
            }}
          >
            Обрано варіант «{letters[LETTERS_LATIN.indexOf(touchSelectedVal as (typeof LETTERS_LATIN)[number])] ?? touchSelectedVal}» — натисніть на порожню комірку, щоб вставити.
          </div>
        )}
        <div className="match-wrapper">
          <div className="match-left-col">
            {pairs.map((p) => {
              const assignedVal = matchMap[String(p.n)];
              const optIdx = assignedVal
                ? LETTERS_LATIN.indexOf(assignedVal as (typeof LETTERS_LATIN)[number])
                : -1;
              const assignedText = optIdx >= 0 ? opts[optIdx] : null;
              const assignedLetter = optIdx >= 0 ? letters[optIdx] ?? LETTERS_CYRILLIC[optIdx] : '';

              return (
                <div className="match-row" key={p.n}>
                  <div className="match-q-block">
                    {p.n}. <MathHtml html={p.t} />
                  </div>
                  <div className="match-arrow">➔</div>
                  <div
                    className={`drop-zone ${overZone === p.n ? 'over' : ''} ${touchSelectedVal && !assignedVal ? 'touch-target' : ''}`.trim()}
                    data-q={question.id}
                    data-num={p.n}
                    onClick={() => {
                      if (touchSelectedVal) {
                        handleMatchAssign(p.n, touchSelectedVal);
                        setTouchSelectedVal(null);
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setOverZone(p.n);
                    }}
                    onDragLeave={() => setOverZone((prev) => (prev === p.n ? null : prev))}
                    onDrop={(e) => {
                      e.preventDefault();
                      setOverZone(null);
                      const dropped = e.dataTransfer?.getData('text/plain') || dragVal;
                      if (dropped && !assignedVal) {
                        handleMatchAssign(p.n, dropped);
                      }
                      setDragVal(null);
                      setTouchSelectedVal(null);
                    }}
                  >
                    {assignedVal && assignedText !== null ? (
                      <div
                        className="drag-item"
                        draggable
                        onDragStart={(e) => {
                          setDragVal(assignedVal);
                          e.dataTransfer?.setData('text/plain', assignedVal);
                        }}
                      >
                        {assignedLetter}. <MathHtml html={assignedText} />
                        <div
                          className="remove-match-btn"
                          title="Скасувати"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMatchRemove(p.n);
                          }}
                        >
                          ×
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className="match-right-col"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer?.getData('text/plain') || dragVal;
              if (dropped) {
                const current = { ...matchMap };
                for (const key of Object.keys(current)) {
                  if (current[key] === dropped) delete current[key];
                }
                onDraftChange(current);
              }
              setDragVal(null);
              setTouchSelectedVal(null);
            }}
          >
            {opts.map((opt, idx) => {
              const val = LETTERS_LATIN[idx] ?? String(idx + 1);
              const letter = letters[idx] ?? LETTERS_CYRILLIC[idx] ?? val;
              const isUsed = assignedValues.has(val);
              const isTouchSelected = touchSelectedVal === val;

              return (
                <div className="drag-slot" key={val} data-val={val}>
                  {!isUsed && (
                    <div
                      className={`drag-item ${isTouchSelected ? 'touch-selected' : ''}`.trim()}
                      draggable
                      data-val={val}
                      onClick={() =>
                        setTouchSelectedVal((prev) => (prev === val ? null : val))
                      }
                      onDragStart={(e) => {
                        setDragVal(val);
                        setTouchSelectedVal(null);
                        e.dataTransfer?.setData('text/plain', val);
                      }}
                      onDragEnd={() => {
                        setDragVal(null);
                        setOverZone(null);
                      }}
                    >
                      {letter}. <MathHtml html={opt} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  /** Обирає контрол введення залежно від `question.type`. */
  const renderBody = () => {
    if (question.type === 'radio') {
      const selected = typeof draftAnswer === 'string' ? draftAnswer : '';
      return (
        <div className="answers-list">
          {(question.opts ?? []).map((opt, idx) => {
            const val = LETTERS_LATIN[idx] ?? String(idx + 1);
            const letter = letters[idx] ?? LETTERS_CYRILLIC[idx] ?? val;
            return (
              <label key={val} className="answer-item">
                <input
                  type="radio"
                  name={`q${question.id}`}
                  value={val}
                  checked={selected === val}
                  onChange={() => onDraftChange(val)}
                />
                <span className="marker">{letter}</span>
                <span>
                  <MathHtml html={opt} />
                </span>
              </label>
            );
          })}
        </div>
      );
    }

    if (question.type === 'match') {
      return renderMatch();
    }

    if (question.type === 'double_text') {
      const map =
        draftAnswer && typeof draftAnswer === 'object' && !Array.isArray(draftAnswer)
          ? draftAnswer
          : {};
      return (
        <div
          style={{
            display: 'flex',
            gap: 16,
            alignItems: 'center',
            flexWrap: 'wrap',
            marginBottom: 15,
          }}
        >
          <b>1.</b>
          <input
            type="text"
            className="short-answer-input"
            style={{ marginBottom: 0, width: 70 }}
            autoComplete="off"
            value={map['1'] ?? ''}
            onChange={(e) =>
              onDraftChange({ ...map, '1': sanitizeNumericInput(e.target.value) })
            }
          />
          <b>2.</b>
          <input
            type="text"
            className="short-answer-input"
            style={{ marginBottom: 0, width: 70 }}
            autoComplete="off"
            value={map['2'] ?? ''}
            onChange={(e) =>
              onDraftChange({ ...map, '2': sanitizeNumericInput(e.target.value) })
            }
          />
        </div>
      );
    }

    if (question.type === 'triple_text') {
      if (question.tripleMode === 'inputs') {
        const map =
          draftAnswer && typeof draftAnswer === 'object' && !Array.isArray(draftAnswer)
            ? draftAnswer
            : {};
        const handleBioChange = (slot: '1' | '2' | '3', raw: string) => {
          const clean = raw.replace(/[^1-3]/g, '').substring(0, 1);
          onDraftChange({ ...map, [slot]: clean });
        };

        return (
          <div
            style={{
              display: 'flex',
              gap: 14,
              alignItems: 'center',
              flexWrap: 'wrap',
              marginBottom: 15,
            }}
          >
            <b>1.</b>
            <input
              type="text"
              className="short-answer-input"
              style={{ marginBottom: 0, width: 60, textAlign: 'center' }}
              autoComplete="off"
              value={map['1'] ?? ''}
              onChange={(e) => handleBioChange('1', e.target.value)}
            />
            <b>2.</b>
            <input
              type="text"
              className="short-answer-input"
              style={{ marginBottom: 0, width: 60, textAlign: 'center' }}
              autoComplete="off"
              value={map['2'] ?? ''}
              onChange={(e) => handleBioChange('2', e.target.value)}
            />
            <b>3.</b>
            <input
              type="text"
              className="short-answer-input"
              style={{ marginBottom: 0, width: 60, textAlign: 'center' }}
              autoComplete="off"
              value={map['3'] ?? ''}
              onChange={(e) => handleBioChange('3', e.target.value)}
            />
          </div>
        );
      }

      const selectedList = Array.isArray(draftAnswer)
        ? draftAnswer
        : draftAnswer && typeof draftAnswer === 'object'
          ? Object.values(draftAnswer).filter(Boolean)
          : [];

      // Обмеження: максимум 3 вибрані прапорці з 7 (як на реальному НМТ з історії/географії).
      const toggleOption = (idxStr: string) => {
        if (selectedList.includes(idxStr)) {
          onDraftChange(selectedList.filter((v) => v !== idxStr));
        } else if (selectedList.length < 3) {
          onDraftChange([...selectedList, idxStr]);
        }
      };

      return (
        <div
          className="task-options-container"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            marginTop: 15,
            marginBottom: 20,
          }}
        >
          {(question.opts ?? []).map((opt, idx) => {
            const val = String(idx + 1);
            const checked = selectedList.includes(val);
            return (
              <label
                key={val}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  cursor: 'pointer',
                  fontSize: 15,
                  lineHeight: 1.4,
                }}
              >
                <input
                  type="checkbox"
                  name={`q${question.id}`}
                  value={val}
                  className="task-checkbox"
                  checked={checked}
                  onChange={() => toggleOption(val)}
                  style={{ marginTop: 4, width: 16, height: 16, flexShrink: 0 }}
                />
                <span>
                  {val}. <MathHtml html={opt} />
                </span>
              </label>
            );
          })}
        </div>
      );
    }

    if (question.type === 'cloze') {
      // У завданнях cloze випадаючі списки вбудовані безпосередньо в текст через MathHtml.
      return null;
    }

    if (question.isOpen) {
      return (
        <textarea
          className="short-answer-input"
          rows={4}
          style={{
            width: '100%',
            maxWidth: 640,
            padding: '10px 12px',
            fontFamily: 'inherit',
            fontSize: 15,
            lineHeight: 1.5,
            resize: 'vertical',
            textAlign: 'left',
          }}
          placeholder="Введіть розгорнуту відповідь для подальшої самоперевірки"
          value={typeof draftAnswer === 'string' ? draftAnswer : ''}
          onChange={(e) => onDraftChange(e.target.value)}
        />
      );
    }

    return (
      <input
        type="text"
        className="short-answer-input"
        placeholder="Введіть число"
        autoComplete="off"
        value={typeof draftAnswer === 'string' ? draftAnswer : ''}
        onChange={(e) => onDraftChange(sanitizeNumericInput(e.target.value))}
      />
    );
  };

  const isCloze = question.type === 'cloze';
  const clozeValues =
    isCloze && draftAnswer && typeof draftAnswer === 'object' && !Array.isArray(draftAnswer)
      ? draftAnswer
      : {};

  const btnClass =
    saveStatus === 'saved'
      ? 'btn-save saved'
      : saveStatus === 'ready'
        ? 'btn-save ready'
        : 'btn-save';

  const btnLabel =
    saveStatus === 'saved'
      ? 'Збережено'
      : isCloze
        ? 'Зберегти відповіді'
        : 'Зберегти відповідь';

  return (
    <div className="question-slide" id={`slide-${question.id}`} data-qid={question.id}>
      {instructionHtml && (
        <div
          style={{
            background: '#fdf5f6',
            borderLeft: '4px solid var(--primary-red)',
            padding: '10px 15px',
            marginBottom: 15,
            fontSize: 14,
            color: '#555',
          }}
        >
          <MathHtml html={instructionHtml} />
        </div>
      )}

      <div className="question-number">
        Завдання {question.num}
        {question.isOpen && (
          <span
            style={{
              marginLeft: 10,
              fontSize: 13,
              fontWeight: 600,
              color: '#666',
            }}
          >
            (відкрита відповідь{question.points ? `, до ${question.points} б.` : ''})
          </span>
        )}
      </div>

      <div className="question-text">
        <MathHtml
          html={question.text}
          blanks={question.blanks}
          clozeValues={isCloze ? clozeValues : undefined}
          onClozeChange={
            isCloze
              ? (subId, val) => {
                  onDraftChange({ ...clozeValues, [subId]: val });
                }
              : undefined
          }
        />
      </div>

      {renderBody()}

      <button
        type="button"
        className={btnClass}
        id={`btn-save-${question.id}`}
        disabled={isCloze && saveStatus === 'idle'}
        onClick={onSave}
      >
        {btnLabel}
      </button>

      {saveStatus === 'saved' && (
        <div className="saved-msg" id={`msg-save-${question.id}`}>
          {isCloze ? 'Відповіді збережено.' : 'Відповідь збережено.'}
        </div>
      )}

      {nextSubjectAction && (
        <div style={{ marginTop: 30, textAlign: 'right' }}>
          <button
            type="button"
            className="nav-btn"
            style={{
              background: 'var(--primary-red)',
              color: 'white',
              border: 'none',
              padding: '10px 20px',
              fontSize: 16,
              cursor: 'pointer',
              borderRadius: 4,
            }}
            onClick={nextSubjectAction.onClick}
          >
            {nextSubjectAction.label}
          </button>
        </div>
      )}
    </div>
  );
};
