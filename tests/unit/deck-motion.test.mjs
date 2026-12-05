import test from 'node:test';
import assert from 'node:assert/strict';
import { deckGestureAxis, deckLayerOrder, deckPose, deckReturnEdge, deckShuffleFrames, deckTurnFrames, HOME_DECK_SIZE, HOME_DECK_LAST } from '../../src/data/deck-motion.ts';

const closePose = (actual, expected) => {
  for (const key of ['x', 'y', 'angle', 'scale']) {
    assert.ok(Math.abs(actual[key] - expected[key]) < 1e-9, `${key}: ${actual[key]} != ${expected[key]}`);
  }
};

test('reverse extracts the bottom card to the left while the current front stays in the stack', () => {
  const bottom = deckPose(HOME_DECK_LAST, 100, 320, true);
  const front = deckPose(0, 100, 320, true);
  assert.ok(bottom.x < -70);
  assert.ok(Math.abs(front.x) < 2);
  assert.ok(bottom.scale < 1);
});

test('reverse endpoints match the new stack with no change of content order', () => {
  for (const width of [305, 320, 356]) {
    const edge = deckReturnEdge(width);
    const returned = deckPose(HOME_DECK_LAST, edge, width, true, 1);
    const newFront = deckPose(0, 0, width);
    closePose(returned, newFront);
    for (let depth = 0; depth < HOME_DECK_LAST; depth++) {
      const movedBack = deckPose(depth, edge, width, true, 1);
      const newSlot = deckPose(depth + 1, 0, width);
      for (const key of ['x', 'y', 'angle', 'scale']) assert.ok(Math.abs(movedBack[key] - newSlot[key]) < 1e-9);
    }
  }
});

test('cancelled reverse returns every card to its original position', () => {
  for (let depth = 0; depth < HOME_DECK_SIZE; depth++) closePose(deckPose(depth, 0, 320, true), deckPose(depth, 0, 320));
});

test('native animation hands every card off at exactly its new resting pose', () => {
  for (const [width, height] of [[258, 420], [314, 328], [400, 640]]) {
    const edge = deckReturnEdge(width, height);
    for (let depth = 0; depth < HOME_DECK_SIZE; depth++) {
      const { stops, poses } = deckTurnFrames(depth, width, edge);
      assert.deepEqual(poses[stops.indexOf(0)], deckPose(depth, 0, width));
      assert.deepEqual(poses[0], deckPose((depth + HOME_DECK_LAST) % HOME_DECK_SIZE, 0, width));
      assert.deepEqual(poses.at(-1), deckPose((depth + 1) % HOME_DECK_SIZE, 0, width));
    }
    assert.deepEqual(deckTurnFrames(HOME_DECK_LAST, width, edge).poses.at(-1), { x: 0, y: 0, angle: 0, scale: 1 });
  }
});

test('native interpolation follows the same physical deck poses as the Web animation', () => {
  const width = 314;
  const edge = deckReturnEdge(width, 475);
  for (let depth = 0; depth < HOME_DECK_SIZE; depth++) {
    const { stops, poses } = deckTurnFrames(depth, width, edge);
    assert.ok(stops.every((stop, index) => index === 0 || stop > stops[index - 1]));
    for (const progress of [-1.88, -1.25, -.99, -.6, -.11, .14, .6, .99, 1.03, 1.14, 1.65, 1.98]) {
      const previous = stops.findIndex(stop => stop > progress) - 1;
      const ratio = (progress - stops[previous]) / (stops[previous + 1] - stops[previous]);
      const interpolated = Object.fromEntries(['x', 'y', 'angle', 'scale'].map(key => [
        key, poses[previous][key] + (poses[previous + 1][key] - poses[previous][key]) * ratio,
      ]));
      const distance = Math.max(-1, Math.min(1, progress)) * edge;
      closePose(interpolated, deckPose(depth, distance, width, progress > 0, Math.max(0, Math.abs(progress) - 1), edge));
    }
  }
});

test('small diagonal hand movements stay undecided and vertical movements scroll', () => {
  assert.equal(deckGestureAxis(7, 1), 'undecided');
  assert.equal(deckGestureAxis(-12, 10), 'undecided');
  assert.equal(deckGestureAxis(-12, 16), 'vertical');
  assert.equal(deckGestureAxis(4, -15), 'vertical');
  assert.equal(deckGestureAxis(-15, 4), 'horizontal');
  assert.equal(deckGestureAxis(15, -4), 'horizontal');
});

test('reverse retraces the forward path through the left edge', () => {
  for (const width of [305, 320, 356]) {
    const edge = deckReturnEdge(width);
    for (let depth = 0; depth < HOME_DECK_SIZE; depth++) {
      const forwardDepth = depth === HOME_DECK_LAST ? 0 : depth + 1;
      for (const progress of [0, .2, .5, .8, 1]) {
        const pulled = deckPose(forwardDepth, -edge, width, false, 1 - progress);
        const settling = deckPose(forwardDepth, -edge * (1 - progress), width);
        closePose(deckPose(depth, edge * progress, width, true), pulled);
        closePose(deckPose(depth, edge, width, true, progress), settling);
      }
    }
    const extracted = deckPose(HOME_DECK_LAST, edge, width, true);
    assert.ok(extracted.x < -width);
  }
});

test('shuffle keeps visible cards opaque and exchanges the hand offscreen', () => {
  for (const viewport of [320, 390, 768, 1440]) {
    const width = Math.min(380, viewport - 60);
    for (let depth = 0; depth < HOME_DECK_SIZE; depth++) {
      const frames = deckShuffleFrames(depth, width, viewport);
      const rest = deckPose(depth, 0, width);
      assert.ok(frames.stops.every((stop, index) => index === 0 || stop > frames.stops[index - 1]));
      assert.ok(frames.stops[3] < 2.1 && frames.stops[4] > 2.1);
      assert.ok(frames.x[3] + width < -viewport);
      assert.ok(frames.x[4] - width > viewport);
      assert.ok(frames.x[2] + width < -viewport / 2);
      assert.ok(frames.x[4] - width > viewport / 2);
      assert.deepEqual(frames.opacity, [1, 1, 1, 0, 0, 1, 1]);
      for (const key of ['x', 'y', 'angle', 'scale']) {
        assert.equal(frames[key][0], rest[key]);
        assert.equal(frames[key].at(-1), rest[key]);
      }
    }
  }
});

test('forward tucks the same front card underneath the rest of the stack', () => {
  for (const width of [305, 320, 356]) {
    const edge = -deckReturnEdge(width);
    const extracted = deckPose(0, edge, width);
    assert.ok(extracted.x < -width);
    const tucked = deckPose(0, edge, width, false, 1);
    const bottom = deckPose(HOME_DECK_LAST, 0, width);
    closePose(tucked, bottom);
    for (let depth = 1; depth < HOME_DECK_SIZE; depth++) {
      const promoted = deckPose(depth, edge, width, false, 1);
      const next = deckPose(depth - 1, 0, width);
      closePose(promoted, next);
    }
    for (let depth = 0; depth < HOME_DECK_SIZE; depth++) assert.deepEqual(deckPose(depth, 0, width, false, 0), deckPose(depth, 0, width));
  }
});

test('stacking changes only once the moving card has cleared the other cards', () => {
  const depths = Array.from({ length: HOME_DECK_SIZE }, (_, depth) => depth);
  const topToBottom = (reverse, cleared = false) => [...depths].sort((a, b) => deckLayerOrder(b, reverse, cleared) - deckLayerOrder(a, reverse, cleared));
  assert.deepEqual(topToBottom(false), depths);
  assert.deepEqual(topToBottom(true), depths);
  assert.deepEqual(topToBottom(false, true), [...depths.slice(1), 0]);
  assert.deepEqual(topToBottom(true, true), [HOME_DECK_LAST, ...depths.slice(0, -1)]);
});

test('a tall card clears the stack before it changes layers in either direction', () => {
  const width = 305;
  const height = 640;
  const edge = deckReturnEdge(width, height);
  const angle = 7 * Math.PI / 180;
  const rightEdge = -edge + (width + width * Math.cos(angle) + height * Math.sin(angle)) / 2;
  assert.ok(rightEdge < -10);
  closePose(deckPose(0, -edge, width, false, 0, edge), deckPose(HOME_DECK_LAST, edge, width, true, 0, edge));
});
