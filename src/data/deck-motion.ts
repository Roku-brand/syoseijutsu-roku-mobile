export const HOME_DECK_SELECTION_SIZE = 5;
export const HOME_DECK_SIZE = HOME_DECK_SELECTION_SIZE + 1;
export const HOME_DECK_LAST = HOME_DECK_SIZE - 1;

// Only three quiet paper edges are visible behind the front.
const visibleDepth = (depth: number) => Math.min(3, Math.max(0, depth));
export const deckLayerX = (depth: number) => depth === 0 ? 0 : (visibleDepth(depth) % 2 ? -1 : 1) * (5 + visibleDepth(depth) * 2);
export const deckLayerAngle = (depth: number) => depth === 0 ? 0 : (visibleDepth(depth) % 2 ? -1 : 1) * (.65 + visibleDepth(depth) * .15);
const layerY = (depth: number) => visibleDepth(depth) * 7;
const layerScale = (depth: number) => 1 - visibleDepth(depth) * .012;
// Leave room for the tilted card and the staggered edges of the stack.
export const deckReturnEdge = (width: number, height = width) => width + Math.max(28, Math.ceil(height * Math.sin(7 * Math.PI / 180) / 2) + 12);
const lerp = (a: number, b: number, amount: number) => a + (b - a) * amount;

export function deckLayerOrder(depth: number, reverse = false, cleared = false) {
  if (cleared && reverse && depth === HOME_DECK_LAST) return HOME_DECK_SIZE + 1;
  if (cleared && !reverse && depth === 0) return 0;
  return HOME_DECK_SIZE - depth;
}

/** Fixed order: forward extracts the front then tucks it into the bottom;
 * reverse extracts the bottom from behind, then returns it over the front. */
export function deckPose(depth: number, x: number, width: number, reverse = false, lift = 0, edge = deckReturnEdge(width)): { x: number; y: number; angle: number; scale: number } {
  if (reverse) {
    const pull = Math.max(0, Math.min(1, x / edge));
    // Run the forward path backwards so the returning card uses the same left edge.
    return deckPose(depth === HOME_DECK_LAST ? 0 : depth + 1, -edge * (1 - lift), width, false, 1 - pull, edge);
  }
  const pull = Math.max(0, Math.min(1, -x / edge));
  if (!depth) return {
    x: lerp(x, deckLayerX(HOME_DECK_LAST), lift), y: layerY(HOME_DECK_LAST) * lift,
    angle: lerp(Math.max(-7, Math.min(7, x / width * 7)), deckLayerAngle(HOME_DECK_LAST), lift),
    scale: lerp(1, layerScale(HOME_DECK_LAST), lift),
  };
  const progress = pull * .55 + lift * .45;
  return { x: lerp(deckLayerX(depth), deckLayerX(depth - 1), progress), y: lerp(layerY(depth), layerY(depth - 1), progress),
    angle: lerp(deckLayerAngle(depth), deckLayerAngle(depth - 1), progress),
    scale: lerp(layerScale(depth), layerScale(depth - 1), progress) };
}

export function deckTurnFrames(depth: number, width: number, edge: number) {
  // ±1 clears the stack. ±2 completes the turn at the next resting depth.
  // Include the two points where the physical card reaches its maximum tilt.
  const tilt = width / edge;
  const stops = [-2, -1, -tilt, 0, 1, 2 - tilt, 2];
  const poses = stops.map(progress => {
    if (Math.abs(progress) === 2) {
      const nextDepth = (depth + Math.sign(progress) + HOME_DECK_SIZE) % HOME_DECK_SIZE;
      return deckPose(nextDepth, 0, width);
    }
    const distance = Math.sign(progress) * Math.min(1, Math.abs(progress)) * edge;
    return deckPose(depth, distance, width, progress > 0, Math.max(0, Math.abs(progress) - 1), edge);
  });
  return { stops, poses };
}

export function deckGestureAxis(dx: number, dy: number) {
  const horizontal = Math.abs(dx);
  const vertical = Math.abs(dy);
  if (horizontal >= 10 && horizontal > vertical * 1.4) return 'horizontal';
  if (vertical >= 8 && vertical > horizontal * 1.25) return 'vertical';
  return 'undecided';
}

/** Old cards leave the viewport to the left; a new hand arrives from the right.
 * Exchange only while every slot is outside the viewport and invisible. */
export function deckShuffleFrames(depth: number, width: number, viewportWidth = width) {
  const rest = deckPose(depth, 0, width);
  const distance = viewportWidth + width + 80;
  const stops = [0, .2 + depth * .05, 1.4 + depth * .07, 2.04 + depth * .008, 2.16 + (HOME_DECK_LAST - depth) * .008, 3.2 + (HOME_DECK_LAST - depth) * .07, 4];
  return { stops,
    x: [rest.x, rest.x + 8, -distance * .7, -distance, distance, rest.x - 5, rest.x],
    y: [rest.y, rest.y - 2, rest.y - 14, rest.y - 20, rest.y + 16, rest.y, rest.y],
    angle: [rest.angle, rest.angle + 1, -8, -12, 10, rest.angle - 1, rest.angle],
    scale: [rest.scale, rest.scale, rest.scale - .03, rest.scale - .04, rest.scale - .04, rest.scale, rest.scale],
    opacity: [1, 1, 1, 0, 0, 1, 1],
  };
}
