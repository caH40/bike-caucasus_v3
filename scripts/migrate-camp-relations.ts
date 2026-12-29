/* eslint-disable no-console */
/**
 * Переносит встроенные ночёвки и правовые документы сборов в отдельные коллекции.
 *
 * Запуск:
 *   npm run migrate:camp-relations -- --dry-run
 *   npm run migrate:camp-relations
 *
 * Скрипт идемпотентный: уже перенесённые ссылки повторно не обрабатываются.
 */
import { createRequire } from 'node:module';
import mongoose, { Types } from 'mongoose';

const require = createRequire(import.meta.url);
require.extensions['.css'] = () => undefined;

function isObjectIdLike(value: unknown): value is Types.ObjectId {
  return (
    value instanceof Types.ObjectId ||
    (typeof value === 'object' &&
      value !== null &&
      (value as { _bsontype?: string })._bsontype === 'ObjectId')
  );
}

async function main() {
  try {
    process.loadEnvFile();
  } catch {
    // Окружение может быть передано снаружи.
  }

  const dryRun = process.argv.includes('--dry-run');
  const [
    { connectToMongo },
    { CampModel },
    { CampOvernightModel },
    { CampLegalDocumentModel },
  ] = await Promise.all([
    import('../src/database/mongodb/mongoose'),
    import('../src/database/mongodb/Models/Camp'),
    import('../src/database/mongodb/Models/CampOvernight'),
    import('../src/database/mongodb/Models/CampLegalDocument'),
  ]);
  await connectToMongo();

  const camps = await CampModel.collection.find({}).toArray();
  let campsUpdated = 0;
  let overnightsCreated = 0;
  let legalDocumentsCreated = 0;

  for (const camp of camps) {
    const program = Array.isArray(camp.program) ? camp.program : [];
    const nextProgram = [];
    let programChanged = false;

    for (const day of program) {
      const overnight = day.overnight;

      if (!overnight || isObjectIdLike(overnight)) {
        nextProgram.push(day);
        continue;
      }

      const options = Array.isArray(overnight.options) ? overnight.options : [];
      const nextOvernightId =
        dryRun && !isObjectIdLike(overnight._id)
          ? new Types.ObjectId()
          : isObjectIdLike(overnight._id)
            ? overnight._id
            : null;

      if (dryRun) {
        nextProgram.push({
          ...day,
          overnight: nextOvernightId ?? new Types.ObjectId(),
        });
        programChanged = true;
        overnightsCreated += 1;
        continue;
      }

      const created = await CampOvernightModel.create({
        description: overnight.description ?? '',
        options: options.map((option: Record<string, unknown>) => ({
          ...option,
          _id: isObjectIdLike(option._id) ? option._id : new Types.ObjectId(),
        })),
      });

      nextProgram.push({ ...day, overnight: created._id });
      programChanged = true;
      overnightsCreated += 1;
    }

    const legalDocuments = Array.isArray(camp.legalDocuments)
      ? camp.legalDocuments
      : [];
    const nextLegalDocuments = [];
    let legalDocumentsChanged = false;

    for (const document of legalDocuments) {
      if (!document || isObjectIdLike(document)) {
        nextLegalDocuments.push(document);
        continue;
      }

      const documentId = isObjectIdLike(document._id)
        ? document._id
        : new Types.ObjectId();
      nextLegalDocuments.push(documentId);
      legalDocumentsChanged = true;
      legalDocumentsCreated += 1;

      if (dryRun) {
        continue;
      }

      const { _id: _ignoredId, ...data } = document;
      const now = new Date();

      await CampLegalDocumentModel.collection.updateOne(
        { _id: documentId },
        {
          $setOnInsert: {
            ...data,
            _id: documentId,
            createdAt: data.createdAt ?? now,
            updatedAt: data.updatedAt ?? now,
          },
        },
        { upsert: true }
      );
    }

    if (!programChanged && !legalDocumentsChanged) {
      continue;
    }

    campsUpdated += 1;

    if (!dryRun) {
      await CampModel.collection.updateOne(
        { _id: camp._id },
        {
          $set: {
            program: nextProgram,
            legalDocuments: nextLegalDocuments,
          },
        }
      );
    }
  }

  console.log(
    JSON.stringify(
      {
        dryRun,
        campsProcessed: camps.length,
        campsUpdated,
        overnightsCreated,
        legalDocumentsCreated,
      },
      null,
      2
    )
  );

  await mongoose.disconnect().catch(() => undefined);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
