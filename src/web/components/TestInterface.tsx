/**
 * @fileoverview Робоча область проходження тесту (`TestInterface`).
 *
 * Поєднує ліву панель (хлібні крихти, вкладки предметів із закладками, потік завдань)
 * та закріплену праву навігаційну сітку номерів завдань, синхронізовану при прокручуванні
 * через `IntersectionObserver`.
 */

import React, { useEffect } from 'react';
import { SUBJECT_META } from '../../trainer';
import type {
  AnswerMap,
  AnswerValue,
  BookmarkMap,
  ExamMode,
  FontSizeLevel,
  NmtTrainerEngine,
  SubjectId,
  TestDefinition,
  TestQuestion,
} from '../../trainer';
import { useNmtWebConfig } from '../config';
import { QuestionCard } from './QuestionCard';

interface TestInterfaceProps {
  engine: NmtTrainerEngine;
  mode: ExamMode;
  blockSubjects: SubjectId[];
  activeSubject: SubjectId;
  activeTest: TestDefinition | null;
  activeQuestionId: string;
  bookmarks: BookmarkMap;
  draftAnswers: AnswerMap;
  isExpanded: boolean;
  fontSizeLevel: FontSizeLevel;
  onSwitchSubject: (subj: SubjectId) => void;
  onSelectQuestion: (qId: string) => void;
  onToggleExpand: () => void;
  onToggleBookmark: () => void;
  onDraftChange: (qId: string, val: AnswerValue) => void;
  onSaveQuestion: (q: TestQuestion) => void;
}

/** Повертає текст інструкції-плашки для відповідного типу завдання. */
function getTypeInstruction(q: TestQuestion, subject: SubjectId): string {
  switch (q.type) {
    case 'radio':
      return 'Завдання мають декілька варіантів відповіді, з яких лише ОДИН правильний. Виберіть правильний варіант та <b>ЗБЕРЕЖІТЬ</b>.';
    case 'match':
      return q.isSequence
        ? 'Установіть послідовність. <b>Перетягуйте</b> (або натискайте на) варіанти у відповідні комірки та <b>ЗБЕРЕЖІТЬ</b>.'
        : 'У завданнях на встановлення відповідності <b>перетягуйте</b> (або натискайте на) варіанти у комірки та <b>ЗБЕРЕЖІТЬ</b>.';
    case 'cloze':
      return 'Оберіть правильні варіанти для всіх пропусків у тексті та натисніть <b>Зберегти відповіді</b>.';
    case 'double_text':
      return 'Введіть <b>дві числові відповіді</b> у відповідні поля та натисніть <b>Зберегти відповідь</b>.';
    case 'triple_text':
      return q.tripleMode === 'inputs' || subject === 'bio'
        ? 'Введіть <b>три цифри</b> у відповідні поля та натисніть <b>Зберегти відповідь</b>.'
        : 'Оберіть <b>три варіанти</b> та натисніть <b>Зберегти відповідь</b>.';
    default:
      return 'Введіть числову відповідь та натисніть <b>Зберегти відповідь</b>.';
  }
}

/** Основний двоколонковий інтерфейс тестування з навігаційною сіткою праворуч. */
export const TestInterface: React.FC<TestInterfaceProps> = ({
  engine,
  mode,
  blockSubjects,
  activeSubject,
  activeTest,
  activeQuestionId,
  bookmarks,
  draftAnswers,
  isExpanded,
  fontSizeLevel,
  onSwitchSubject,
  onSelectQuestion,
  onToggleExpand,
  onToggleBookmark,
  onDraftChange,
  onSaveQuestion,
}) => {
  const config = useNmtWebConfig();
  const questions = activeTest?.questions ?? [];

  // Підсвічуємо в сітці номер того завдання, яке зараз знаходиться у видимій зоні екрана.
  useEffect(() => {
    const slides = Array.from(document.querySelectorAll<HTMLElement>('.question-slide[data-qid]'));
    if (slides.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const qId = entry.target.getAttribute('data-qid');
            if (qId) {
              onSelectQuestion(qId);
            }
          }
        }
      },
      { root: null, rootMargin: '-20% 0px -60% 0px', threshold: 0 },
    );

    for (const slide of slides) {
      observer.observe(slide);
    }

    return () => observer.disconnect();
  }, [activeSubject, activeTest?.id, onSelectQuestion]);

  /** Плавно прокручує сторінку до вибраного завдання по кліку на кнопку сітки. */
  const scrollToQuestion = (qId: string) => {
    onSelectQuestion(qId);
    const el = document.getElementById(`slide-${qId}`);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  const isBookmarked = Boolean(bookmarks[activeSubject]);
  let lastType: string | null = null;

  return (
    <div className={`main-layout font-scale-${fontSizeLevel}`} id="test-area">
      <div className="left-panel">
        <div className="breadcrumbs">
          <span>
            Іспит &gt; <span className="active-bread">{config.breadcrumbTitle}</span> &gt;{' '}
            {activeTest?.title ?? 'НМТ-2026'}
          </span>

          <button
            type="button"
            id="expand-test-btn"
            className="expand-btn"
            title="Розгорнути/Згорнути"
            onClick={onToggleExpand}
          >
            {!isExpanded ? (
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="8 3 3 3 3 8" />
                <line x1="3" y1="3" x2="9" y2="9" />
                <polyline points="16 3 21 3 21 8" />
                <line x1="21" y1="3" x2="15" y2="9" />
                <polyline points="8 21 3 21 3 16" />
                <line x1="3" y1="21" x2="9" y2="15" />
                <polyline points="16 21 21 21 21 16" />
                <line x1="21" y1="21" x2="15" y2="15" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="10 4 10 10 4 10" />
                <line x1="10" y1="10" x2="3" y2="3" />
                <polyline points="14 4 14 10 20 10" />
                <line x1="14" y1="10" x2="21" y2="3" />
                <polyline points="10 20 10 14 4 14" />
                <line x1="10" y1="14" x2="3" y2="21" />
                <polyline points="14 20 14 14 20 14" />
                <line x1="14" y1="14" x2="21" y2="21" />
              </svg>
            )}
          </button>
        </div>

        <div className="subject-tabs">
          {blockSubjects.map((subj) => {
            const meta = SUBJECT_META[subj];
            const isTabActive = subj === activeSubject;
            const isTabBookmarked = Boolean(bookmarks[subj]);
            return (
              <div
                key={subj}
                className={`${isTabActive ? 'active' : ''} ${isTabBookmarked ? 'bookmarked' : ''}`.trim()}
                onClick={() => {
                  onSwitchSubject(subj);
                  window.scrollTo({ top: 0 });
                }}
              >
                {meta.name}
              </div>
            );
          })}
        </div>

        <div className="content-area">
          <h2 className="subject-title" id="main-subject-title">
            {SUBJECT_META[activeSubject]?.name ?? activeTest?.subjectName ?? 'Предмет'}
          </h2>
          {activeTest && (
            <div className="subject-subtitle">{activeTest.title}</div>
          )}

          <button
            type="button"
            className={`bookmark ${isBookmarked ? 'saved' : ''}`}
            id="bookmark-btn"
            onClick={onToggleBookmark}
          >
            <svg width="14" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z" />
            </svg>
            <span id="bm-text">
              {isBookmarked ? 'Видалити із закладок' : 'Додати цю сторінку до закладок'}
            </span>
          </button>

          <div id="questions-container">
            {questions.map((q, index) => {
              const showInstr = lastType !== q.type;
              lastType = q.type;
              const isLast = index === questions.length - 1;

              let nextAction: { label: string; onClick: () => void } | null = null;
              if (isLast && mode === 'full_nmt' && blockSubjects.length > 1) {
                const currentIdx = blockSubjects.indexOf(activeSubject);
                if (currentIdx === 0 && blockSubjects[1]) {
                  const nextSubj = blockSubjects[1];
                  nextAction = {
                    label:
                      nextSubj === 'math'
                        ? 'Вперед до Математики ➔'
                        : 'Вперед до предмета на вибір ➔',
                    onClick: () => {
                      onSwitchSubject(nextSubj);
                      window.scrollTo({ top: 0 });
                    },
                  };
                }
              }

              return (
                <QuestionCard
                  key={q.id}
                  question={q}
                  instructionHtml={showInstr ? getTypeInstruction(q, activeSubject) : null}
                  draftAnswer={draftAnswers[q.id]}
                  saveStatus={engine.getSaveButtonStatus(q)}
                  onDraftChange={(val) => onDraftChange(q.id, val)}
                  onSave={() => onSaveQuestion(q)}
                  nextSubjectAction={nextAction}
                />
              );
            })}
          </div>
        </div>
      </div>

      <div className="right-panel">
        <div className="grid-title">Завдання</div>
        <div className="grid-container" id="nav-grid">
          {questions.map((q) => {
            const isCurrent = q.id === activeQuestionId;
            const isSaved = engine.isQuestionGridSaved(q.id);
            return (
              <div
                key={q.id}
                className={`grid-btn ${isCurrent ? 'current' : ''} ${isSaved ? 'saved' : ''} ${isBookmarked ? 'bookmarked' : ''}`.trim()}
                id={`nav-btn-${q.id}`}
                onClick={() => scrollToQuestion(q.id)}
              >
                {q.num}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
