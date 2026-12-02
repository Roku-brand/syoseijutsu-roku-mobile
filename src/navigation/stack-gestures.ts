/** Home is rendered through either the native index or the tab navigator.
 * An interactive stack pop on either route competes with the home card deck. */
export function allowsStackSwipe(routeName: string): boolean {
  return routeName !== 'index' && routeName !== '(tabs)'
    && routeName !== 'card/[id]' && routeName !== 'theory/[id]';
}

/** Keep the browser's edge-history guard, but allow native home swipes there. */
export function allowsHomeDeckSwipeStart(platform: string, pageX: number): boolean {
  return platform !== 'web' || pageX > 22;
}
