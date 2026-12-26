/**
 * Next.js Metadata API выводит `metadata.other` как <meta name="...">.
 * РСЯ требует <meta property="yandex_recommendations_tag">, поэтому для
 * метатегов рекомендательного виджета подменяем атрибут name на property.
 *
 * Скрипт идемпотентный; запускается из postinstall и prebuild.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const patchMarker = "name.startsWith('yandex_recommendations_')";
const metadataElementsPaths = [
  require.resolve('next/dist/lib/metadata/metadata-elements.js'),
  require.resolve('next/dist/esm/lib/metadata/metadata-elements.js'),
];

for (const metadataElementsPath of metadataElementsPaths) {
  const source = await readFile(metadataElementsPath, 'utf8');

  if (source.includes(patchMarker)) {
    console.log(`Next.js metadata property patch already applied: ${metadataElementsPath}`);
    continue;
  }

  const otherBlockStart = source.indexOf('if (metadata.other) {');
  const otherBlockEnd = source.indexOf('// --- Alternates ---', otherBlockStart);

  if (otherBlockStart < 0 || otherBlockEnd < 0) {
    throw new Error(
      'Не найден блок metadata.other в Next.js. Обновите scripts/patch-next-metadata-property.mjs.'
    );
  }

  const otherBlock = source.slice(otherBlockStart, otherBlockEnd);
  const matches = otherBlock.match(/name: name,/g)?.length ?? 0;

  if (matches !== 2) {
    throw new Error(
      `Ожидалось 2 вхождения name: name в metadata.other, найдено ${matches}. Обновите скрипт патча.`
    );
  }

  const patchedBlock = otherBlock.replaceAll(
    'name: name,',
    "[name.startsWith('yandex_recommendations_') ? 'property' : 'name']: name,"
  );
  await writeFile(
    metadataElementsPath,
    source.slice(0, otherBlockStart) + patchedBlock + source.slice(otherBlockEnd),
    'utf8'
  );
  console.log(`Next.js metadata property patch applied: ${metadataElementsPath}`);
}
