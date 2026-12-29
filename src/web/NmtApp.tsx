/**
 * @fileoverview Головний оркестратор веб-інтерфейсу (`NmtApp`).
 *
 * Підписується на стан незалежного рушія `NmtTrainerEngine` та маршрутизує відображення
 * відповідних екранів і модальних вікон тренажера НМТ.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'katex/dist/katex.min.css';
import './styles/nmt.css';
import type { ExamResults, NmtTrainerEngine, TrainerState } from '../trainer';
import { NmtWebConfigContext, resolveNmtWebConfig } from './config';
import type { NmtWebConfig } from './config';
import { BreakScreen } from './components/BreakScreen';
import { FinishModal } from './components/FinishModal';
import { Header } from './components/Header';
import { InfoPlashka } from './components/InfoPlashka';
import { InstructionArea } from './components/InstructionArea';
import { LoginScreen } from './components/LoginScreen';
import { PreTestRulesScreen } from './components/PreTestRulesScreen';
import { PrestartScreen } from './components/PrestartScreen';
import { ReferenceModal } from './components/ReferenceModal';
import { ResultsScreen } from './components/ResultsScreen';
import { RulesScreen } from './components/RulesScreen';
import { SubjectSelectionScreen } from './components/SubjectSelectionScreen';
import { TestInterface } from './components/TestInterface';
import { TopNav } from './components/TopNav';
import { Watermarks } from './components/Watermarks';

/** Вхідні параметри кореневого компонента `NmtApp`. */
export interface NmtAppProps {
  /** Екземпляр незалежного рушія тренажера. */
  engine: NmtTrainerEngine;
  /** Необов'язкова конфігурація оформлення та модулів вебінтерфейсу. */
  config?: NmtWebConfig;
  /** Коллбек, що викликається при завершенні іспиту з об'єктом результатів. */
  onComplete?: (results: ExamResults) => void;
  /** Коллбек при натисканні «Вийти» (наприклад для закриття вбудованого тренажера у батьківському проєкті). */
  onExit?: () => void;
}

/**
 * Кореневий UI-компонент, що синхронізується з `NmtTrainerEngine` і обробляє глобальні події браузера
 * (мережевий статус, гарячі клавіші масштабу шрифту `Ctrl +/-/0` та повноекранний режим).
 */
export const NmtApp: React.FC<NmtAppProps> = ({
  engine,
  config,
  onComplete,
  onExit,
}) => {
  const [state, setState] = useState<TrainerState>(() => engine.getState());
  const resolvedConfig = useMemo(() => resolveNmtWebConfig(config), [config]);
  const lastReportedResultsRef = useRef<ExamResults | null>(null);

  useEffect(() => {
    setState(engine.getState());
    return engine.subscribe(setState);
  }, [engine]);

  useEffect(() => {
    if (
      state.screen === 'results' &&
      state.results &&
      lastReportedResultsRef.current !== state.results
    ) {
      lastReportedResultsRef.current = state.results;
      onComplete?.(state.results);
    }
  }, [state.screen, state.results, onComplete]);

  useEffect(() => {
    if (
      resolvedConfig.allowedModes.length === 1 &&
      state.mode !== resolvedConfig.allowedModes[0]
    ) {
      engine.setMode(resolvedConfig.allowedModes[0]);
    }
  }, [engine, resolvedConfig.allowedModes, state.mode]);

  useEffect(() => {
    const onOffline = () => engine.setOffline(true);
    const onOnline = () => engine.setOffline(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        state.screen === 'testing' &&
        e.ctrlKey &&
        (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '0')
      ) {
        e.preventDefault();
        if (e.key === '+' || e.key === '=') engine.stepFontSize(1);
        else if (e.key === '-') engine.stepFontSize(-1);
        else engine.stepFontSize(0);
      }
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [engine, state.screen]);

  const handleToggleExpand = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
    engine.toggleExpanded();
  };

  const handleLogout = () => {
    engine.logout();
    onExit?.();
  };

  if (state.screen === 'logged_out') {
    return (
      <NmtWebConfigContext.Provider value={resolvedConfig}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100vh',
            flexDirection: 'column',
            textAlign: 'center',
            padding: 20,
            background: '#f9f9f9',
          }}
        >
          <h1 style={{ fontSize: 36, color: '#333', fontWeight: 'normal', marginBottom: 20 }}>
            Ви вийшли.
          </h1>
          <p style={{ fontSize: 14, color: '#555' }}>
            <button
              type="button"
              onClick={() => engine.restartToLogin()}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--primary-red)',
                cursor: 'pointer',
                fontSize: 14,
                textDecoration: 'underline',
                padding: 0,
              }}
            >
              Натисніть тут, щоб перейти на домашню сторінку.
            </button>
          </p>
        </div>
      </NmtWebConfigContext.Provider>
    );
  }

  if (state.screen === 'failed') {
    return (
      <NmtWebConfigContext.Provider value={resolvedConfig}>
        <div id="cheat-warning" className="overlay-screen">
          <h1 style={{ fontSize: 60, marginBottom: 10 }}>❌ ТЕСТ АНУЛЬОВАНО ❌</h1>
          <h2 style={{ marginBottom: 20 }}>Ліміт порушень вичерпано</h2>
          <p style={{ fontSize: 24, fontWeight: 'bold', color: '#fff', marginBottom: 40 }}>
            Ваш результат: 0 балів.
          </p>
          <button
            type="button"
            className="big-btn"
            style={{ background: 'white', color: 'var(--primary-red)' }}
            onClick={() => engine.restartToLogin()}
          >
            Спробувати ще раз
          </button>
        </div>
      </NmtWebConfigContext.Provider>
    );
  }

  if (state.screen === 'results' && state.results) {
    return (
      <NmtWebConfigContext.Provider value={resolvedConfig}>
        <ResultsScreen
          results={state.results}
          onChooseAnotherTest={() => engine.goToSubjectSelection()}
          onLogout={handleLogout}
        />
      </NmtWebConfigContext.Provider>
    );
  }

  const catalog = engine.getCatalog();
  const showWatermarks =
    resolvedConfig.showWatermarks &&
    state.screen !== 'login' &&
    state.screen !== 'rules' &&
    state.screen !== 'results';

  const activeTest = engine.getTestForSubject(state.activeSubject);
  const blockSubjects = engine.getCurrentBlockSubjects();
  const singleTest = engine.getTestForSubject(state.selectedSingleSubject);

  return (
    <NmtWebConfigContext.Provider value={resolvedConfig}>
      {showWatermarks && <Watermarks watermarkId={state.watermarkId} />}

      {state.isOffline && state.isTestActive && (
        <div id="offline-screen" className="overlay-screen" style={{ zIndex: 9999999 }}>
          <h1 style={{ fontSize: 50, color: '#ff4444' }}>Втрачено з&apos;єднання!</h1>
          <p style={{ fontSize: 24 }}>Тест призупинено. Відновіть підключення до Інтернету.</p>
        </div>
      )}

      {state.isCheatWarningOpen && (
        <div id="cheat-warning" className="overlay-screen" style={{ zIndex: 9999999 }}>
          <h1 style={{ fontSize: 60, marginBottom: 10 }}>🛑 УВАГА! 🛑</h1>
          <h2 style={{ marginBottom: 20 }}>
            Порушення правил! Попередження {state.strikeCount} з 3
          </h2>
          <p style={{ fontSize: 20, marginBottom: 40 }}>
            Негайно поверніться до виконання завдань.
          </p>
          <button
            type="button"
            className="big-btn"
            style={{ background: 'white', color: 'var(--primary-red)' }}
            onClick={() => engine.dismissCheatWarning()}
          >
            Повернутися до виконання
          </button>
        </div>
      )}

      {state.screen === 'login' && (
        <LoginScreen
          studentName={state.studentName}
          nameError={state.nameError}
          onNameChange={(name) => engine.setStudentName(name)}
          onSubmit={() => engine.submitLogin()}
        />
      )}

      {state.screen === 'rules' && (
        <RulesScreen
          studentName={state.studentName}
          onAccept={() => engine.acceptRules()}
          onLogout={handleLogout}
        />
      )}

      {state.screen === 'prestart' && (
        <PrestartScreen onNext={() => engine.goToSubjectSelection()} />
      )}

      {state.screen === 'subject_selection' && (
        <SubjectSelectionScreen
          catalog={catalog}
          mode={state.mode}
          selectedSingleSubject={state.selectedSingleSubject}
          selectedSingleTestId={state.selectedSingleTestId}
          selectedSubject4={state.selectedSubject4}
          selectedTestIdsBySubject={state.selectedTestIdsBySubject}
          onModeChange={(mode) => engine.setMode(mode)}
          onSelectSingleSubject={(subj) => engine.setSelectedSingleSubject(subj)}
          onSelectSingleTest={(testId) => engine.setSelectedSingleTestId(testId)}
          onSelectSubject4={(subj) => engine.setSelectedSubject4(subj)}
          onSelectTestForSubject={(subj, testId) =>
            engine.setSelectedTestForSubject(subj, testId)
          }
          onConfirm={() => engine.confirmSubjectSelection()}
        />
      )}

      {state.screen === 'pre_test_rules' && (
        <PreTestRulesScreen
          mode={state.mode}
          selectedSubject4={state.selectedSubject4}
          selectedSingleSubject={state.selectedSingleSubject}
          singleTest={singleTest}
          onStart={() => engine.startTesting()}
          onBack={() => engine.backToSubjectSelection()}
        />
      )}

      {state.screen === 'break' && (
        <BreakScreen
          breakTimeLeftSeconds={state.breakTimeLeftSeconds}
          isBreakReady={state.isBreakReady}
          onSkipBreak={() => engine.endBreakEarly()}
          onStartBlock2={() => engine.startBlock2()}
        />
      )}

      {state.screen === 'testing' && (
        <div id="main-test-interface">
          <Header studentName={state.studentName} onLogout={handleLogout} />

          <TopNav
            navView={state.navView}
            activeReference={state.referenceSubject}
            onSelectNav={(view) => engine.setNavView(view)}
            onOpenReference={(subj) => engine.openReference(subj)}
          />

          <InfoPlashka
            isPlashkaVisible={state.isPlashkaVisible}
            timeLeftSeconds={state.timeLeftSeconds}
            isTimerVisible={state.isTimerVisible}
            onHidePlashka={() => engine.hidePlashka()}
            onToggleTimerVisibility={() => engine.toggleTimerVisibility()}
            onOpenFinishModal={() => engine.openFinishModal()}
          />

          {state.navView === 'instruction' ? (
            <InstructionArea />
          ) : (
            <TestInterface
              engine={engine}
              mode={state.mode}
              blockSubjects={blockSubjects}
              activeSubject={state.activeSubject}
              activeTest={activeTest}
              activeQuestionId={state.activeQuestionId}
              bookmarks={state.bookmarks}
              draftAnswers={state.draftAnswers}
              isExpanded={state.isExpanded}
              fontSizeLevel={state.fontSizeLevel}
              onSwitchSubject={(subj) => engine.switchSubject(subj)}
              onSelectQuestion={(qId) => engine.selectQuestion(qId)}
              onToggleExpand={handleToggleExpand}
              onToggleBookmark={() => engine.toggleBookmark()}
              onDraftChange={(qId, val) => engine.setDraftAnswer(qId, val)}
              onSaveQuestion={(q) => engine.saveQuestionAnswer(q)}
            />
          )}

          <FinishModal
            engine={engine}
            step={state.finishModalStep}
            mode={state.mode}
            currentBlock={state.currentBlock}
            onStep2={() => engine.goToFinishStep2()}
            onFinishBlock1={() => engine.startBreakPhase()}
            onFinishExam={() => engine.finishExam(true)}
            onClose={() => engine.closeFinishModal()}
          />

          <ReferenceModal
            subject={state.referenceSubject}
            zoom={state.referenceZoom}
            onZoom={(delta) => engine.zoomReference(delta)}
            onClose={() => engine.closeReference()}
          />
        </div>
      )}
    </NmtWebConfigContext.Provider>
  );
};
