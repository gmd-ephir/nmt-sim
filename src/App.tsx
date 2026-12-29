/**
 * @fileoverview Точка композиції трьох незалежних шарів застосунку та підтримка iframe/URL-конфігурації:
 * 1. `/data/*.json` — автоматично зчитуються на етапі збірки через Vite `import.meta.glob`;
 * 2. `/src/trainer/` — створює каталог тестів та рушій (`NmtTrainerEngine`);
 * 3. `/src/web/` — відображає UI-оболонку (`<NmtTrainerRoot />`).
 *
 * Також підтримує запуск із параметрами URL (наприклад `?tests=/my/test.json&mode=single_subject&screen=testing`)
 * для вбудовування зібраного сайту через `<iframe>` у сторонні системи.
 */

import { useEffect, useMemo, useState } from 'react';
import { loadTestsFromUrls } from './trainer';
import type { ExamMode, ExamResults, SubjectId, TestFormat, TrainerEngineOptions } from './trainer';
import { NmtTrainerRoot } from './web';
import type { NmtWebConfig } from './web';

/**
 * Автоматичне виявлення всіх JSON-тестів у папці `/data/`.
 * Достатньо додати новий `.json`-файл у `/data/`, щоб він потрапив до каталогу без редагування коду.
 */
const dataModules = import.meta.glob('/data/*.json', { eager: true }) as Record<
  string,
  unknown
>;

interface UrlBootConfig {
  testUrls: string[];
  format: TestFormat;
  imageBaseUrl?: string;
  options: TrainerEngineOptions;
  webConfig: NmtWebConfig;
}

function readUrlBootConfig(): UrlBootConfig {
  const params = new URLSearchParams(window.location.search);
  const testsParam = params.get('tests') ?? '';
  const testUrls = testsParam
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const formatParam = params.get('format');
  const format: TestFormat =
    formatParam === 'math-v2' ||
    formatParam === 'physics-v2' ||
    formatParam === 'nmt-v1' ||
    formatParam === 'auto'
      ? formatParam
      : 'auto';
  const imageBaseUrl = params.get('imgBase')?.trim() || undefined;

  const modeParam = params.get('mode');
  const initialMode: ExamMode | undefined =
    modeParam === 'full_nmt' || modeParam === 'single_subject' ? modeParam : undefined;

  const screenParam = params.get('screen');
  const allowedScreens = new Set([
    'login',
    'rules',
    'prestart',
    'subject_selection',
    'pre_test_rules',
    'testing',
  ]);
  const initialScreen =
    screenParam && allowedScreens.has(screenParam)
      ? (screenParam as TrainerEngineOptions['initialScreen'])
      : undefined;

  const subjectParam = params.get('subject') as SubjectId | null;
  const testIdParam = params.get('testId') ?? undefined;
  const nameParam = params.get('name') ?? undefined;
  const titleParam = params.get('title') ?? undefined;
  const hideRefs = params.get('hideRefs') === '1' || params.get('hideRefs') === 'true';

  return {
    testUrls,
    format,
    imageBaseUrl,
    options: {
      strictAntiCheat: false,
      fullNmtBlockDurationMinutes: 120,
      breakDurationMinutes: 20,
      ...(nameParam !== undefined ? { defaultName: nameParam } : {}),
      ...(initialMode ? { initialMode } : {}),
      ...(initialScreen ? { initialScreen } : {}),
      ...(subjectParam ? { initialSingleSubject: subjectParam } : {}),
      ...(testIdParam ? { initialSingleTestId: testIdParam } : {}),
    },
    webConfig: {
      ...(titleParam ? { appTitle: titleParam } : {}),
      ...(hideRefs ? { showReferenceMaterials: false } : {}),
    },
  };
}

/** Кореневий компонент, який ініціалізує тренажер з локальних `/data/*.json` або зовнішніх URL-тестів. */
export default function App() {
  const boot = useMemo(() => readUrlBootConfig(), []);
  const hasRemoteTests = boot.testUrls.length > 0;
  const [remoteTests, setRemoteTests] = useState<unknown[] | null>(null);

  useEffect(() => {
    if (!hasRemoteTests) return;
    let cancelled = false;
    loadTestsFromUrls(boot.testUrls).then((loaded) => {
      if (!cancelled) {
        setRemoteTests(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hasRemoteTests, boot.testUrls]);

  const handleComplete = (results: ExamResults) => {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'nmt-trainer:complete', results }, '*');
    }
  };

  if (hasRemoteTests && remoteTests === null) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
          fontFamily: "'Open Sans', sans-serif",
          color: '#444',
          fontSize: 16,
        }}
      >
        Завантаження тестів...
      </div>
    );
  }

  return (
    <NmtTrainerRoot
      tests={remoteTests && remoteTests.length > 0 ? remoteTests : undefined}
      globModules={remoteTests && remoteTests.length > 0 ? undefined : dataModules}
      format={boot.format}
      imageBaseUrl={boot.imageBaseUrl}
      options={boot.options}
      config={boot.webConfig}
      onComplete={handleComplete}
    />
  );
}
