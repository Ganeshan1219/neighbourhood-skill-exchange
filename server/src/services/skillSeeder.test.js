import test from 'node:test';
import assert from 'node:assert/strict';
import { seedSkillCatalogue } from './skillSeeder.js';

function createModel(idPrefix) {
  const records = new Map();
  return {
    records,
    async bulkWrite(operations) {
      let upsertedCount = 0;
      for (const { updateOne } of operations) {
        if (records.has(updateOne.filter.slug)) continue;
        const document = {
          ...updateOne.update.$setOnInsert,
          _id: `${idPrefix}-${records.size + 1}`,
        };
        records.set(updateOne.filter.slug, document);
        upsertedCount += 1;
      }
      return { upsertedCount };
    },
    find(filter) {
      const requestedSlugs = new Set(filter.slug.$in);
      const documents = [...records.values()].filter(document => requestedSlugs.has(document.slug));
      return {
        select() { return this; },
        async lean() { return documents; },
      };
    },
  };
}

test('seed service upserts once and reports existing records on repeat runs', async () => {
  const SkillModel = createModel('skill');
  const SkillCategoryModel = createModel('category');
  const options = {
    databaseName: 'neighbourhood_skill_exchange',
    expectedDatabaseName: 'neighbourhood_skill_exchange',
    SkillModel,
    SkillCategoryModel,
  };

  const firstRun = await seedSkillCatalogue(options);
  assert.equal(firstRun.categories.inserted, 8);
  assert.equal(firstRun.categories.alreadyExisting, 0);
  assert.equal(firstRun.skills.inserted, 128);
  assert.equal(firstRun.skills.alreadyExisting, 0);

  const secondRun = await seedSkillCatalogue(options);
  assert.equal(secondRun.categories.inserted, 0);
  assert.equal(secondRun.categories.alreadyExisting, 8);
  assert.equal(secondRun.skills.inserted, 0);
  assert.equal(secondRun.skills.alreadyExisting, 128);
  assert.equal(SkillModel.records.size, 128);
  assert.equal(SkillCategoryModel.records.size, 8);
});

test('seed service rejects a database name mismatch before writing', async () => {
  const modelThatMustNotWrite = {
    async bulkWrite() {
      assert.fail('mismatch guard must run before any upsert');
    },
  };

  await assert.rejects(
    seedSkillCatalogue({
      databaseName: 'test',
      expectedDatabaseName: 'neighbourhood_skill_exchange',
      SkillModel: modelThatMustNotWrite,
      SkillCategoryModel: modelThatMustNotWrite,
    }),
    error => error.status === 409,
  );
});
