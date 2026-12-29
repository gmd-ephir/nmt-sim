# Тренажер НМТ (Національний мультипредметний тест)

Вебзастосунок-симулятор Національного мультипредметного тесту з інтерфейсом, що відтворює реальне середовище тестування, підтримкою двох режимів проходження (повний НМТ 2+2 або окремий предметний тест), вибором конкретних варіантів тестів за заголовком та розбором результатів із поясненнями до кожного завдання.

---

## Зміст

1. [Технологічний стек](#технологічний-стек)
2. [Тришарова архітектура та межі залежностей](#тришарова-архітектура-та-межі-залежностей)
3. [Структура проєкту (карта файлів)](#структура-проєкту-карта-файлів)
4. [Як працюють дані та як додати новий тест](#як-працюють-дані-та-як-додати-новий-тест)
5. [Використання як підпроєкту в інших проєктах](#використання-як-підпроєкту-в-інших-проєктах)
6. [Внутрішня будова рушія (`/src/trainer/`)](#внутрішня-будова-рушія-srctrainer)
7. [Життєвий цикл інтерфейсу (`/src/web/`)](#життєвий-цикл-інтерфейсу-srcweb)
8. [Команди для розробки та перевірки](#команди-для-розробки-та-перевірки)

---

## Технологічний стек

- **Мова:** TypeScript (`strict` сумісний, `noEmit` перевірка через `tsc --noEmit`).
- **UI-фреймворк:** React 19 + Vite 8.
- **Стилізація:** Tailwind CSS v4 + точний кастомний шар стилів [`src/web/styles/nmt.css`](src/web/styles/nmt.css) (шрифт `Open Sans`, акцентний колір `#c61036`).
- **Математичні формули:** KaTeX (`katex`) із підтримкою LaTeX-розмітки `\\( ... \\)` всередині HTML-рядків.
- **Дані тестів:** JSON-файли у `/data/` + JSON Schema ([`data/test.schema.json`](data/test.schema.json)).

---

## Тришарова архітектура та межі залежностей

Кодова база суворо поділена на **три незалежні компоненти**, зв'язані лише у точці композиції [`src/App.tsx`](src/App.tsx):

```text
  /data/*.json                 (1) Дані та специфікація тестів
        │
        ▼  import.meta.glob (у src/App.tsx)
  /src/trainer/                (2) Headless-рушій: таймери, стани, перевірка, бали
        │                          ⚠️ Жодного імпорту React, DOM або /src/web/
        ▼  engine: NmtTrainerEngine
  /src/web/                    (3) Презентаційний UI на React
                                   Імпортує тільки публічний API з /src/trainer/
```

### Золоті правила для мейнтейнерів

1. **`/src/trainer/` — повністю автономний TypeScript-пакет.** У ньому заборонено використовувати `react`, `react-dom`, `window`, `document` або імпорти з `/src/web/`. Завдяки цьому всю бізнес-логіку можна тестувати чи перевикористовувати у Node.js / CLI / іншому UI.
2. **`/src/web/` — лише відображення та взаємодія з користувачем.** Компоненти підписуються на знімки стану `engine.getState()` через `engine.subscribe(...)` і викликають методи рушія (`engine.login()`, `engine.saveQuestionAnswer()`, `engine.finishCurrentBlock()` тощо).
3. **`/data/` — єдине джерело тестового контенту.** Додавання чи редагування тесту не потребує змін у TypeScript-коді.

---

## Структура проєкту (карта файлів)

### Кореневі точки входу
- [`index.html`](index.html) — HTML-шаблон із підключенням шрифту `Open Sans` (Google Fonts) та метаданих сторінки.
- [`src/main.tsx`](src/main.tsx) — монтує React-дерево у `#root` та підключає глобальні стилі.
- [`src/index.css`](src/index.css) — точка підключення Tailwind CSS, `katex/dist/katex.min.css` та `src/web/styles/nmt.css`.
- [`src/index.ts`](src/index.ts) — єдина точка входу при підключенні як підпроєкту (реекспортує `/src/trainer/` і `/src/web/`).
- [`src/App.tsx`](src/App.tsx) — композиція трьох шарів: збирає `/data/*.json` (або зовнішні JSON із `?tests=...`), передає їх у `<NmtTrainerRoot />` та підтримує `postMessage` для `<iframe>`.

### 1. Ядро тренажера (`/src/trainer/`)
Публічний реекспорт: [`src/trainer/index.ts`](src/trainer/index.ts).

| Файл | Призначення |
| :--- | :--- |
| [`types.ts`](src/trainer/types.ts) | Усі доменні типи та контракти: режими іспиту (`ExamMode`), стадії (`ScreenStage`), структура питання (`TestQuestion`), тесту (`TestDefinition`), каталогу (`TestCatalog`), знімку стану (`TrainerState`) і результатів (`ExamResults`). |
| [`registry.ts`](src/trainer/registry.ts) | Метадані 12 предметів НМТ (`SUBJECT_META`, `SUBJECT_LIST`), нормалізація кириличних/латинських літер (`А–Д` ↔ `A–E`), парсинг і валідація JSON-тесту (`parseTestJson`), побудова каталогу (`createTestCatalog` із підтримкою `format: 'nmt-v1' | 'math-v2' | 'physics-v2' | 'auto'`), витяг із Vite glob (`extractTestsFromGlob`) та URL-завантажувач (`loadTestsFromUrls`). |
| [`mathV2.ts`](src/trainer/mathV2.ts) | Детектор і парсер альтернативної схеми `math-v2` (масив або `{ format: "math-v2", tests: [...] }`), конвертер `$...$` / `$$...$$` / Markdown, підтримка `imgs`, `optImgs`, `matchRowImgs`, `imgExps` та відкритих завдань (`open`). |
| [`physicsV2.ts`](src/trainer/physicsV2.ts) | Детектор і парсер альтернативної схеми `physics-v2` (масив або `{ format: "physics-v2", tests: [...] }`): 0-based `ans`, `matchRows`/`matchCols` як `{ k, t, img? }`, словник `matchAns`, `exp`, `kind: "info"`, pipe-таблиці й HTML-сутності. |
| [`timer.ts`](src/trainer/timer.ts) | Незалежний зворотний таймер `CountdownTimer` (на `setInterval` із callback-ами тику та завершення) + форматувальники часу `formatHms` та `formatMs`. |
| [`scoring.ts`](src/trainer/scoring.ts) | Перевірка відповідей усіх 6 типів (`evaluateQuestion`, включно з колізією колонок `match`, 0–3 б. за послідовність `isSequence` та самоперевіркою `isOpen`), підрахунок балів (`scoreTest`), переведення у приблизну шкалу НМТ 100–200 за порогами 15% (`estimateNmtScaleScore`) та форматування відповідей із текстом варіантів. |
| [`engine.ts`](src/trainer/engine.ts) | Головний контролер `NmtTrainerEngine`: машина станів екранів, керування таймерами блоку і перерви, чернетки vs збережені відповіді (`draftAnswers` / `savedAnswers`), закладки, розмір шрифту, активне питання й фіналізація блоків. |
| [`index.ts`](src/trainer/index.ts) | Публічна точка входу модуля `/src/trainer/`. |

### 2. Веб-інтерфейс (`/src/web/`)
Публічний реекспорт: [`src/web/index.ts`](src/web/index.ts).

| Файл | Призначення |
| :--- | :--- |
| [`NmtTrainerRoot.tsx`](src/web/NmtTrainerRoot.tsx) | Готова plug-and-play обгортка для зовнішніх проєктів: приймає власні `tests` або `globModules`, `options` і `config`, самостійно створює `NmtTrainerEngine` та відкриває інтерфейс `/src/web/`. |
| [`config.ts`](src/web/config.ts) | Конфігурація `NmtWebConfig` та React-контекст для налаштування назви, логотипа, режимів (`allowedModes`), довідкових PDF-ів, водяних знаків і показу пояснень. |
| [`NmtApp.tsx`](src/web/NmtApp.tsx) | Кореневий React-компонент UI: автоматично підключає стилі (`katex` + `nmt.css`), підписується на `NmtTrainerEngine`, керує модальними вікнами та викликає `onComplete` / `onExit`. |
| [`styles/nmt.css`](src/web/styles/nmt.css) | Повні CSS-стилі 1-в-1 із оригінального тренажера: палітра, типографіка, водяні знаки, панель навігації, сітка кнопок, картки питань, drag-and-drop комірки, стилі результатів та адаптивність. |
| [`data/referenceSheets.ts`](src/web/data/referenceSheets.ts) | Реєстр офіційних PDF-довідників із `/data/dodmats/` (`math.pdf`, `phy.pdf`, `che.pdf`), підключених через Vite `?url`. |
| [`components/Header.tsx`](src/web/components/Header.tsx) | Верхня червона смуга на екранах до старту тестування та на фінальних результатах. |
| [`components/Watermarks.tsx`](src/web/components/Watermarks.tsx) | Фоновий шар діагональних водяних знаків із ПІБ учасника на білих екранах. |
| [`components/LoginScreen.tsx`](src/web/components/LoginScreen.tsx) | Авторизація учасника (введення ПІБ та кнопка «Підтвердити»). |
| [`components/RulesScreen.tsx`](src/web/components/RulesScreen.tsx) | Екран загального інструктажу перед налаштуванням тесту. |
| [`components/PrestartScreen.tsx`](src/web/components/PrestartScreen.tsx) | Головний екран налаштування: вибір режиму (повний НМТ 4 предмети або окремий предметний тест), вибір варіантів тестів для обов'язкових предметів (укр. мова, математика, історія), кнопка переходу до предметів на вибір або швидкого вибору окремого предмета. |
| [`components/SubjectSelectionScreen.tsx`](src/web/components/SubjectSelectionScreen.tsx) | Екран вибору 4-го предмета НМТ (або будь-якого окремого предмета) із випадаючими списками варіантів тестів, коли для предмета доступно > 1 JSON-файлу. |
| [`components/PreTestRulesScreen.tsx`](src/web/components/PreTestRulesScreen.tsx) | Коротка заставка «Тест розпочнеться за мить...» перед запуском чергового блоку. |
| [`components/TestInterface.tsx`](src/web/components/TestInterface.tsx) | Повний робочий простір тестування: `TopNav`, `InfoPlashka`, вкладки перемикання предметів у межах 2-годинного блоку, `InstructionArea`, ліва стрічка карток `QuestionCard`, права навігаційна панель (сітка №, прапорці, таймер, кнопка «Завершити») та відстеження активного питання через `IntersectionObserver`. |
| [`components/TopNav.tsx`](src/web/components/TopNav.tsx) | Верхня панель тестування з вкладками («Тест», «Довідкові матеріали», «Інструкція»), налаштуванням розміру шрифту (`A-`/`A`/`A+`) і виходом. |
| [`components/InfoPlashka.tsx`](src/web/components/InfoPlashka.tsx) | Червоний заголовок поточного тесту та кнопки перемикання між двома предметами в блоці. |
| [`components/InstructionArea.tsx`](src/web/components/InstructionArea.tsx) | Вкладка «Інструкція до тесту» із правилами нарахування балів за предмет. |
| [`components/QuestionCard.tsx`](src/web/components/QuestionCard.tsx) | Рендер картки одного завдання: всі 6 типів (`radio`, `match`, `text`, `double_text`, `triple_text`, `cloze`), drag-and-drop і click-to-assign логіка, індикатор прапорця та три стани кнопки збереження («Оберіть відповідь» → «Зберегти відповідь» → «Відповідь збережено»). |
| [`components/MathHtml.tsx`](src/web/components/MathHtml.tsx) | Безпечний рендерер формул KaTeX і вбудованих `<select>` для `cloze`-пропусків (має власний парсер без ін'єкції DOM-подій, синхронно підтримує LaTeX і випадаючі списки в одному тексті). |
| [`components/ReferenceModal.tsx`](src/web/components/ReferenceModal.tsx) | Модальне вікно перегляду PDF-довідників (Математика / Фізика / Хімія) із масштабуванням (`➕`/`➖`) та кнопкою завантаження. |
| [`components/FinishModal.tsx`](src/web/components/FinishModal.tsx) | Модальне вікно підтвердження завершення роботи над блоком із попередженням про незбережені відповіді. |
| [`components/BreakScreen.tsx`](src/web/components/BreakScreen.tsx) | Екран 20-хвилинної перерви між Блоком 1 та Блоком 2 (таймер перерви, кнопка дострокового переходу до 2-го блоку). |
| [`components/ResultsScreen.tsx`](src/web/components/ResultsScreen.tsx) | Підсумковий екран: картки оцінок (тестовий бал і шкала 100–200), вкладки по предметах і детальний розбір кожного завдання з підсвіткою тексту відповіді користувача, тексту правильної відповіді (разом із формулами KaTeX) та блоком `пояснення`. |

### 3. Дані тестів та довідкові матеріали (`/data/`)
- **`/data/*.json`** — тестові файли для предметів, JSON Schema (`test.schema.json`) та інструкція для укладачів тестів у [`data/README.md`](data/README.md).
- **`/data/dodmats/`** — офіційні PDF-довідники для вкладки «Довідкові матеріали»: [`math.pdf`](data/dodmats/math.pdf), [`phy.pdf`](data/dodmats/phy.pdf), [`che.pdf`](data/dodmats/che.pdf). Детальніше див. у [`data/dodmats/README.md`](data/dodmats/README.md).

---

## Як працюють дані та як додати новий тест

[`src/App.tsx`](src/App.tsx) автоматично зчитує всі файли шаблону `/data/*.json` (за винятком `test.schema.json`) на етапі збірки через Vite `import.meta.glob`.

1. Скопіюйте один із семплів у `/data/`, наприклад `math.example.json` → `math.myvariant.json`.
2. Задайте унікальний `id`, код `subject` та зрозумілий **`title`** (саме `title` користувач бачить у списку вибору).
3. Для кожного завдання обов'язково заповніть поле **`пояснення`** — воно автоматично з'явиться на екрані розбору помилок.
4. Перезавантажте сторінку. Якщо для одного `subject` знайдено більше одного файлу, інтерфейс автоматично покаже вибір варіанта тесту за його заголовком (`title`).

Повна специфікація JSON-формату: **[`data/README.md`](data/README.md)**.

---

## Використання як підпроєкту в інших проєктах

Цей репозиторій можна підключати до інших React/Vite-проєктів (як Git-субмодуль, локальний workspace-пакет через `"file:../nmt-trainer"` або напряму імпортом із папки підпроєкту) і передавати йому **власні JSON-файли тестів** зі збереженням оригінального інтерфейсу `/src/web/`.

### 1. Найпростіший спосіб (React + власні JSON-файли через `NmtTrainerRoot`)

Стилі `katex` та [`nmt.css`](src/web/styles/nmt.css) підключаються автоматично всередині [`NmtApp.tsx`](src/web/NmtApp.tsx). Якщо в каталозі передано тести лише для частини предметів (напр. тільки математику), тренажер автоматично перемикається у режим окремого тесту (`single_subject`).

```tsx
import { NmtTrainerRoot } from 'nmt-trainer/web'; // або './submodules/nmt-trainer/src/web'
import algebraTest from './my-tests/algebra.json';
import geometryTest from './my-tests/geometry.json';

export function MyCourseExamPage() {
  return (
    <NmtTrainerRoot
      tests={[algebraTest, geometryTest]}
      options={{
        defaultName: 'Іван Франко',
        initialMode: 'single_subject',
        initialScreen: 'subject_selection', // або 'testing' для миттєвого старту
        strictAntiCheat: false,
      }}
      config={{
        appTitle: 'Математичний тренажер',
        logoBadge: 'МТ',
        allowedModes: ['single_subject'],
        showReferenceMaterials: ['math'], // або false щоб приховати довідники
        showWatermarks: false,
      }}
      onComplete={(results) => {
        console.log('Результат учасника:', results);
      }}
      onExit={() => {
        // Повернення до батьківського застосунку
      }}
    />
  );
}
```

### 2. Підхоплення цілої папки JSON-тестів через Vite `import.meta.glob`

```tsx
import { NmtTrainerRoot } from 'nmt-trainer';

const myTestsGlob = import.meta.glob('./custom-data/*.json', { eager: true });

export function EmbeddedTrainer() {
  return <NmtTrainerRoot globModules={myTestsGlob} />;
}
```

### 3. Низькорівневе керування (`NmtTrainerEngine` + `<NmtApp />`)

Якщо батьківському проєкту потрібен прямий програмний доступ до методів рушія (`engine.finishExam`, `engine.switchSubject`, `engine.subscribe`):

```tsx
import { useMemo } from 'react';
import { NmtTrainerEngine, createTestCatalog } from 'nmt-trainer/trainer';
import { NmtApp } from 'nmt-trainer/web';

const catalog = createTestCatalog([myTestJson]);
const engine = new NmtTrainerEngine(catalog, {
  initialScreen: 'testing',
  initialSingleTestId: myTestJson.id,
});

// <NmtApp engine={engine} config={{ appTitle: 'Внутрішній іспит' }} />
```

### 4. Вбудовування через `<iframe>` та URL-параметри

Зібраний застосунок (`npm run build`) підтримує конфігурацію через query-параметри та надсилає подію `window.parent.postMessage({ type: 'nmt-trainer:complete', results }, '*')` після завершення тесту:

- `?tests=/custom/test1.json,/custom/test2.json` — завантаження зовнішніх JSON-тестів;
- `?format=math-v2` або `?format=physics-v2` — явний ідентифікатор схеми вхідних файлів (`nmt-v1`, `math-v2`, `physics-v2` або `auto`);
- `?imgBase=https://example.com` — базовий URL для відносних шляхів до зображень у `math-v2` і `physics-v2`;
- `?mode=single_subject` — режим (`single_subject` або `full_nmt`);
- `?subject=math&testId=math-demo-2026` — попередній вибір предмета й варіанта;
- `?screen=testing` — початковий екран (`login`, `rules`, `prestart`, `subject_selection`, `pre_test_rules`, `testing`);
- `?name=Іван%20Франко&title=Мій%20Тренажер&hideRefs=1` — ПІБ, заголовок шапки та приховування довідників.

*(У `<NmtTrainerRoot />` також можна передати пропси `format="math-v2"` / `format="physics-v2"`, `imageBaseUrl="..."` і `defaultDurationMinutes={60}`, або використати JSON-обгортку `{ "format": "physics-v2", "tests": [...] }`.)*

---

## Внутрішня будова рушія (`/src/trainer/`)

### Машина станів (`ScreenStage`)

```text
login ──▶ rules ──▶ prestart ◀──▶ subjects
                       │
                       ▼
                    pretest (1 сек. заставка)
                       │
                       ▼
                     test1 (Блок 1)
                       │
          ┌────────────┴────────────┐
          │ full NMT                │ single subject
          ▼                         │
        break ──▶ pretest ──▶ test2 │
                                │   │
                                ▼   ▼
                               results
```

### Чернетка vs Збереження відповіді (`draftAnswers` vs `savedAnswers`)

Як і в реальному тесті НМТ, вибір варіанта користувачем **не зараховує** відповідь одразу:
1. Клік по варіанту / введення тексту / заповнення пари оновлює лише `draftAnswers[subject][questionId]`.
2. Кнопка збереження під карткою переходить у стан `'ready'` («Зберегти відповідь» — чорна активна кнопка).
3. Натискання на «Зберегти відповідь» копіює значення в `savedAnswers[subject][questionId]`: кнопка стає червоною (`'saved'`, «Відповідь збережено»), а комірка на сітці праворуч зафарбовується.
4. Під час підрахунку балів у [`scoring.ts`](src/trainer/scoring.ts) враховуються **тільки `savedAnswers`**.

---

## Життєвий цикл інтерфейсу (`/src/web/`)

- **Рендеринг формул і пропусків ([`MathHtml.tsx`](src/web/components/MathHtml.tsx)):**
  - Для звичайного HTML-тексту з `\\( ... \\)` формулами використовується KaTeX через DOM `dangerouslySetInnerHTML` + повторна заміна формул.
  - Для завдань типу `cloze`, де всередині тексту є маркери `{{23}}` (а також можливі формули), компонент розбиває текст на токени і рендерить справжні контрольовані React `<select>` безпосередньо в тексті, щоб користувач міг змінювати вибір без втрати стану фокусу.
- **Синхронізація прокрутки ([`TestInterface.tsx`](src/web/components/TestInterface.tsx)):**
  - `IntersectionObserver` відстежує видиму картку у стрічці питань і оновлює підсвітку активної кнопки на правій панелі, не викликаючи прокрутку назад.
  - Клік по номеру на правій панелі встановлює активне питання і плавно скролить до відповідної картки.

---

## Команди для розробки та перевірки

```bash
# 1. Встановлення залежностей
npm install

# 2. Запуск dev-сервера (порт 3000)
npm run dev

# 3. Перевірка типів TypeScript
npm run lint

# 4. Продакшн-збірка у папку dist/
npm run build

# 5. Попередній перегляд зібраного застосунку
npm run preview
```
