/**
 * @fileoverview Точка композиції трьох незалежних шарів застосунку:
 * 1. `/data/*.json` — автоматично зчитуються на етапі збірки через Vite `import.meta.glob`;
 * 2. `/src/trainer/` — створює каталог тестів (`createTestCatalog`) і рушій (`NmtTrainerEngine`);
 * 3. `/src/web/` — відображає UI-оболонку (`<NmtApp engine={engine} />`).
 */

import { useEffect, useMemo } from 'react';
import { NmtTrainerEngine, createTestCatalog } from './trainer';
import { NmtApp } from './web';

/**
 * Автоматичне виявлення всіх JSON-тестів у папці `/data/`.
 * Достатньо додати новий `.json`-файл у `/data/`, щоб він потрапив до каталогу без редагування коду.
 */
const dataModules = import.meta.glob('/data/*.json', { eager: true }) as Record<
  string,
  { default?: unknown } | unknown
>;

/** Відфільтровує службову JSON-схему та витягує сирі об'єкти тестів із модулів Vite. */
function extractRawTests(): unknown[] {
  const rawTests: unknown[] = [];
  for (const [filePath, mod] of Object.entries(dataModules)) {
    if (filePath.endsWith('test.schema.json')) continue;
    const payload =
      mod && typeof mod === 'object' && 'default' in mod ? mod.default : mod;
    if (payload) {
      rawTests.push(payload);
    }
  }
  return rawTests;
}

/** Кореневий компонент, який ініціалізує рушій тренажера та очищує його таймери при виході. */
export default function App() {
  const engine = useMemo(() => {
    const catalog = createTestCatalog(extractRawTests());
    return new NmtTrainerEngine(catalog, {
      strictAntiCheat: false,
      fullNmtBlockDurationMinutes: 120,
      breakDurationMinutes: 20,
    });
  }, []);

  useEffect(() => {
    return () => {
      engine.destroy();
    };
  }, [engine]);

  return <NmtApp engine={engine} />;
}
