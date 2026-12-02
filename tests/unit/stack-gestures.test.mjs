import test from 'node:test';
import assert from 'node:assert/strict';
import { allowsHomeDeckSwipeStart, allowsStackSwipe } from '../../src/navigation/stack-gestures.ts';

test('both native home routes and custom detail readers cannot trigger a stack swipe', () => {
  for (const route of ['index', '(tabs)', 'card/[id]', 'theory/[id]']) assert.equal(allowsStackSwipe(route), false, route);
  for (const route of ['settings', 'techniques', 'features/index', 'learn/[caseId]']) assert.equal(allowsStackSwipe(route), true, route);
});

test('native deck accepts edge starts while the browser retains its history guard', () => {
  for (const x of [0, 10, 22, 23, 150]) {
    assert.equal(allowsHomeDeckSwipeStart('ios', x), true);
    assert.equal(allowsHomeDeckSwipeStart('android', x), true);
    assert.equal(allowsHomeDeckSwipeStart('web', x), x > 22);
  }
});
