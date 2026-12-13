export const TAB_TRANSITION_DURATION = 370;

export function afterTabTransition(navigation, callback) {
  let pending = true;
  const cancel = () => {
    pending = false;
    clearTimeout(timer);
    unsubscribe?.();
  };
  const run = () => {
    if (!pending) return;
    cancel();
    if (navigation?.isFocused?.() !== false) callback();
  };
  // An initial route or an instant transition may not emit transitionEnd.
  const timer = setTimeout(run, TAB_TRANSITION_DURATION + 40);
  const unsubscribe = navigation?.addListener?.('transitionEnd', run);
  return cancel;
}
