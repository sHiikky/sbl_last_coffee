// Откладывает тяжёлую работу (запросы, перерисовку), пока вкладка доезжает.
export const TAB_TRANSITION_DURATION = 550;

export function afterTabTransition(navigation, callback) {
  const timer = setTimeout(() => {
    if (navigation?.isFocused?.() !== false) callback();
  }, TAB_TRANSITION_DURATION);
  return () => clearTimeout(timer);
}
