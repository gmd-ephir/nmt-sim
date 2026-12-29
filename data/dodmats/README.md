# Довідкові матеріали (`/data/dodmats/`)

Ця директорія зберігає офіційні PDF-файли довідкових матеріалів НМТ/ЗНО, які відображаються у модальному вікні «Довідкові матеріали» під час проходження тесту.

## Файли

| Файл | Предмет | Код (`ReferenceSubject`) | Сторінок |
| :--- | :--- | :---: | :---: |
| `math.pdf` | Математика | `math` | 3 |
| `phy.pdf` | Фізика | `phy` | 4 |
| `che.pdf` | Хімія | `che` | 3 |

## Як це підключено до сайту

1. Реєстр [`/src/web/data/referenceSheets.ts`](../../src/web/data/referenceSheets.ts) імпортує кожен файл із директивою Vite `?url` (`../../../data/dodmats/<subject>.pdf?url`).
2. У режимі розробки (`npm run dev`) Vite віддає файли напряму з `/data/dodmats/`, а під час продакшн-збірки (`npm run build`) автоматично включає їх у `dist/assets/`.
3. Компонент [`/src/web/components/ReferenceModal.tsx`](../../src/web/components/ReferenceModal.tsx) рендерить обраний PDF через `<iframe>` з передачею масштабу `#zoom=<відсоток>` (кнопки `➕` / `➖`) та кнопкою `⬇ Завантажити PDF` на випадок обмежень мобільного браузера.

## Як оновити PDF-довідник

- **Оновлення існуючого предмета:** замініть `math.pdf`, `phy.pdf` чи `che.pdf` на новий PDF-файл із такою самою назвою — код змінювати не потрібно.
- **Додавання нового предмета:** додайте PDF-файл до `/data/dodmats/`, розширте тип `ReferenceSubject` у `/src/trainer/types.ts`, додайте запис у `REFERENCE_SHEETS` (`/src/web/data/referenceSheets.ts`) та кнопку у `/src/web/components/TopNav.tsx`.
