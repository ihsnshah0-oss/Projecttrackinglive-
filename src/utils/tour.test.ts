import test from 'node:test';
import assert from 'node:assert/strict';
import { SYNCBOARD_TOUR_STEPS, clampTourStepIndex } from './tour';

test('SYNCBOARD_TOUR_STEPS covers core workflows with unique targets', () => {
  assert.equal(SYNCBOARD_TOUR_STEPS.length, 6);
  const targets = new Set(SYNCBOARD_TOUR_STEPS.map((s) => s.target));
  assert.equal(targets.size, SYNCBOARD_TOUR_STEPS.length);
  for (const step of SYNCBOARD_TOUR_STEPS) {
    assert.ok(step.title.length > 0);
    assert.ok(step.description.length > 0);
    assert.ok(!/relayboard/i.test(`${step.title} ${step.description}`));
  }
});

test('clampTourStepIndex keeps step navigation within bounds', () => {
  assert.equal(clampTourStepIndex(-3, 6), 0);
  assert.equal(clampTourStepIndex(2, 6), 2);
  assert.equal(clampTourStepIndex(99, 6), 5);
  assert.equal(clampTourStepIndex(1, 0), 0);
});
