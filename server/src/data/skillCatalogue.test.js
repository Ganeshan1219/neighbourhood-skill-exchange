import test from 'node:test';
import assert from 'node:assert/strict';
import { skillCategorySeeds, skillSeeds } from './skillCatalogue.js';

const search = query => skillSeeds.filter(skill => (
  [skill.name, ...skill.keywords].some(value => value.toLocaleLowerCase().includes(query))
));

test('catalogue contains at least 120 unique skills across all eight categories', () => {
  assert.ok(skillSeeds.length >= 120);
  assert.equal(new Set(skillSeeds.map(skill => skill.name.toLocaleLowerCase())).size, skillSeeds.length);
  assert.equal(new Set(skillSeeds.map(skill => skill.slug)).size, skillSeeds.length);
  assert.equal(skillCategorySeeds.length, 8);
});

test('catalogue keywords cover the expected autocomplete examples', () => {
  assert.ok(search('elec').some(skill => skill.name === 'Electrician'));
  assert.ok(search('math').some(skill => skill.name === 'Maths Tutor'));
  for (const name of ['Computer Repair', 'Computer Teacher', 'IT Support']) {
    assert.ok(search('computer').some(skill => skill.name === name), `${name} should match computer`);
  }
  for (const name of ['Doctor', 'General Physician', 'Dentist']) {
    assert.ok(search('doctor').some(skill => skill.name === name), `${name} should match doctor`);
  }
});
