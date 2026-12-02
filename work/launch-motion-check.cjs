const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), babel = require('@babel/core');
let active;
const React = {
  createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
  useState(initial) { const h = active, i = h.cursor++; if (!(i in h.slots)) h.slots[i] = initial; return [h.slots[i], value => { h.slots[i] = typeof value === 'function' ? value(h.slots[i]) : value; }]; },
  useRef(initial) { const h = active, i = h.cursor++; if (!(i in h.slots)) h.slots[i] = { current: initial }; return h.slots[i]; },
  useEffect(fn, deps) { const h = active, i = h.cursor++; const old = h.slots[i]; if (!old || deps.some((v, j) => v !== old.deps[j])) { h.effects.push(() => { old?.cleanup?.(); h.slots[i] = { deps, cleanup: fn() }; }); } },
};
const timers = new Map(), started = [], lifecycle = new Set();
const animation = (kind, options) => ({ kind, options, start(callback) { this.callback = callback; started.push(this); }, stop() { this.stopped = true; } });
const Animated = {
  View: 'AnimatedView',
  Value: class { constructor(value) { this.value = value; } setValue(value) { this.value = value; } stopAnimation() {} interpolate(value) { return { ...value, source: this }; } },
  timing: (value, options) => animation('timing', options),
  delay: duration => animation('delay', { duration }),
  sequence: steps => animation('sequence', steps),
};
const AppState = { currentState: 'active', addEventListener(event, callback) { assert.equal(event, 'change'); lifecycle.add(callback); return { remove: () => lifecycle.delete(callback) }; } }, Platform = { OS: 'ios' };
let dimensions = { width: 420, height: 900 };
let preferences = { reduceMotion: true, ready: false }, pulses = 0, hides = 0, done = 0;
let vibrationDuration = 0, vibrationCancelled = 0;
const native = { Vibration: { vibrate: duration => { pulses++; vibrationDuration = duration; }, cancel: () => { vibrationCancelled++; } }, Animated, AppState, Platform, View: 'View', Text: 'Text', useWindowDimensions: () => dimensions, Easing: { out: x => x, in: x => x, inOut: x => x, cubic: x => x }, StyleSheet: require('./load-installed-stylesheet.cjs')() };
const mocks = { react: React, 'react-native': native, 'expo-linear-gradient': { LinearGradient: 'Gradient' }, 'expo-splash-screen': { hideAsync: async () => { hides++; } }, '../hooks/useMotionPreference': () => preferences, '../theme/tokens': { colors: {}, spacing: { xxl: 24, section: 32, xl: 20 } }, './BrandLogo': 'BrandLogo', '../theme/holographic': require('./load-domain.cjs')('theme/holographic.js') };
function compile(file, injected) {
  const code = babel.transformSync(fs.readFileSync(file, 'utf8'), { babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'] }).code;
  const module = { exports: {} };
  vm.runInNewContext(code, { module, exports: module.exports, require: name => { if (/(?:^|\/)AppText(?:Input)?$/.test(name)) return name.endsWith('Input') ? 'TextInput' : 'Text'; if (!(name in injected)) throw new Error(`Unexpected ${name}`); return injected[name]; }, setTimeout(fn, delay) { const key = { delay }; timers.set(key, fn); return key; }, clearTimeout: key => timers.delete(key), Promise });
  return module.exports.default;
}
mocks['react-native-svg'] = {default:'Svg', Defs:'Defs', Ellipse:'Ellipse', RadialGradient:'RadialGradient', Stop:'Stop', __esModule:true};
const Launch = compile('components/BrandLaunch.js', mocks);
function harness(Component = Launch) {
  const h = { cursor: 0, slots: [], effects: [], ready: false };
  h.render = () => { active = h; h.cursor = 0; h.effects = []; const tree = Component({ ready: h.ready, onDone: () => done++ }); h.effects.forEach(effect => effect()); return tree; };
  h.stop = () => h.slots.forEach(slot => slot?.cleanup?.());
  return h;
}
function finish(kind, predicate = () => true) { const item = [...started].reverse().find(value => value.kind === kind && !value.stopped && !value.finished && predicate(value)); assert.ok(item); item.finished = true; item.callback?.({ finished: true }); return item; }
function layOut(h) { h.render().props.onLayout(); return h.render(); }
function flushTimers() { const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach(fn => fn()); }
function appState(value) { AppState.currentState = value; [...lifecycle].forEach(fn => fn(value)); }
function reset() { timers.clear(); started.length = 0; lifecycle.clear(); pulses = hides = done = 0; AppState.currentState = 'active'; Platform.OS = 'ios'; dimensions = { width: 420, height: 900 }; }
(async () => {
  reset(); preferences = { reduceMotion: true, ready: false };
  const h = harness(); const initial = h.render();
  assert.equal(initial.props.style[0].position,'absolute','Launch must cover the app instead of taking flex layout height');
  for (const edge of ['top','right','bottom','left']) assert.equal(initial.props.style[0][edge],0,'Launch must pin every viewport edge'); initial.props.onLayout(); initial.props.onLayout(); assert.equal(hides, 1); assert.equal(timers.size, 0);
  const initialBrand = initial.props.children.find(child => child?.props?.children?.[0]?.type === 'BrandLogo');
  assert.equal(initialBrand.props.children[0].type, 'BrandLogo');
  assert.equal(initialBrand.props.children[0].props.variant, 'full', 'The full restored lockup remains readable before animation starts');
  assert.equal(initialBrand.props.children[0].props.tone,'dark');
  preferences = { reduceMotion: false, ready: true }; h.render(); assert.equal(timers.size, 1);
  assert.equal([...timers.keys()][0].delay, 1000, 'The iPhone feedback starts 500ms earlier with the visible glow');
  const sequence = started.find(item => item.kind === 'sequence' && item.options[0]?.kind === 'delay');
  assert.equal(sequence.options[0].kind, 'delay'); assert.equal(sequence.options[0].options.duration, 400);
  assert.equal(sequence.options[1].options.duration, 2600);
  assert.equal(sequence.options.reduce((total, item) => total + item.options.duration, 0), 3000, 'An approximately three-second intro, not an arbitrary long loading delay');
  flushTimers(); assert.equal(pulses, 1); assert.equal(vibrationDuration, undefined, 'iPhone uses the system vibration length'); assert.equal(started.filter(item => item.kind === 'sequence').length, 2, 'The iPhone glow pulse starts with the vibration'); h.render(); assert.equal(timers.size, 0);
  finish('sequence', item => item.options[0]?.kind === 'delay'); const waiting = h.render(); assert.equal(done, 0, 'Launch must not expose the app before local hydration');
  assert.equal(waiting.props.children.find(child => child?.props?.children?.[0] === 'Подготавливаем приложение…').props.children[0], 'Подготавливаем приложение…');
  h.ready = true; h.render(); const exit = finish('timing'); assert.equal(exit.options.duration, 300); h.render(); assert.equal(done, 1); h.render(); assert.equal(done, 1); h.stop(); assert.equal(lifecycle.size, 0);
  reset(); preferences = { reduceMotion: true, ready: true }; const reduced = harness(); reduced.ready = true; const still = layOut(reduced); reduced.render(); assert.equal(still.props.children[0], false); assert.equal(started.some(x => x.kind === 'sequence'), false); assert.equal(timers.size, 0); assert.equal(finish('timing').options.duration, 0); assert.equal(done, 1); assert.equal(pulses, 0); reduced.stop();
  reset(); preferences = { reduceMotion: false, ready: true }; const background = harness(); background.render(); assert.equal(timers.size, 0, 'No iPhone pulse before logo layout'); layOut(background); const intro = started[0]; appState('background'); assert.equal(timers.size, 0); assert.equal(intro.stopped, true); flushTimers(); assert.equal(pulses, 0); appState('active'); background.render(); assert.equal(started.length, 1, 'Returning from background must not replay the intro'); background.ready = true; background.render(); finish('timing'); assert.equal(done, 1); background.stop();
  reset(); AppState.currentState = 'background'; const hidden = harness(); layOut(hidden); assert.equal(timers.size, 0); assert.equal(started.length, 0, 'A background launch never schedules its effect or haptic'); hidden.stop();
  reset(); AppState.currentState = null; const unknown = harness(); layOut(unknown); assert.equal(started.length, 1, 'An initially unknown native lifecycle must not skip the whole intro'); flushTimers(); assert.equal(pulses, 0, 'A haptic needs confirmed foreground state'); unknown.stop();
  reset(); Platform.OS = 'android'; const androidLaunch = harness(); androidLaunch.render(); assert.equal([...timers.keys()][0].delay, 1700); flushTimers(); assert.equal(vibrationDuration, 180, 'Android intro has a perceptible 180ms pulse'); appState('background'); assert.ok(vibrationCancelled > 0, 'Leaving the app cancels the vibration'); androidLaunch.stop();
  reset(); Platform.OS = 'web'; const web = harness(); web.render(); assert.equal(timers.size, 0); flushTimers(); assert.equal(pulses, 0); web.stop();
  reset(); const stopped = harness(); layOut(stopped); const stoppedIntro = started[0]; assert.equal(timers.size, 1); stopped.stop(); assert.equal(timers.size, 0); assert.equal(lifecycle.size, 0); stoppedIntro.callback({ finished: true }); flushTimers(); assert.equal(pulses, 0); assert.equal(done, 0);
  reset(); const changed = harness(); layOut(changed); const oldIntro = started[0]; preferences = { reduceMotion: true, ready: true }; changed.render(); assert.equal(oldIntro.stopped, true); flushTimers(); assert.equal(pulses, 0); preferences = { reduceMotion: false, ready: true }; changed.render(); assert.equal(started.length, 1, 'Toggling motion back on must not replay launch'); assert.equal(changed.render().props.children[0].props.style[1].opacity.source.value, 1, 'A cancelled beam stays outside the screen after preferences change'); changed.stop();
  console.log('PASS: 3s intro + 300ms exit, iPhone glow/vibration sync, Android timing, hydration gate, Reduced Motion, background/web silence and no replay');

  // Actual geometry, rather than a source string check: both rotated endpoints
  // are fully outside the viewport and the beam covers its complete height.
  reset(); preferences = { reduceMotion: false, ready: true };
  for (const frame of [{ width: 320, height: 640 }, { width: 420, height: 900 }, { width: 900, height: 420 }, { width: 1200, height: 800 }]) {
    dimensions = frame; const geometry = harness(); const tree = geometry.render();
    const band = tree.props.children[0], brand = tree.props.children.find(child => child?.props?.children?.[0]?.type === 'BrandLogo');
    assert.equal(band.props.children[0].type, 'Svg');
    const bounds = band.props.style[1], logo = brand.props.children[0];
    assert.equal(bounds.left + bounds.width / 2, frame.width / 2);
    assert.equal(bounds.top + bounds.height / 2, frame.height / 2);
    assert.ok(bounds.transform[0].scale);
    assert.equal(logo.type, 'BrandLogo'); assert.equal(logo.props.variant, 'full'); assert.ok(logo.props.width <= frame.width - 64);
    assert.notEqual(band, brand.props.children[0], 'The beam is a fullscreen sibling, never clipped inside the logo');
    geometry.stop();
  }
  console.log('PASS: portrait, small phone, landscape and tablet beam coverage, offscreen endpoints and responsive full-logo size');
  let resolve, listener, removed = 0;
  const accessibility = { isReduceMotionEnabled: () => new Promise(value => { resolve = value; }), addEventListener: (_, callback) => { listener = callback; return { remove: () => removed++ }; } };
  const Motion = compile('hooks/useMotionPreference.js', { react: React, 'react-native': { AccessibilityInfo: accessibility } });
  const motion = harness(Motion); assert.equal(motion.render().reduceMotion, true); listener(true); resolve(false); await new Promise(value => setImmediate(value)); assert.equal(motion.render().reduceMotion, true, 'Late initial query cannot undo a newer system preference'); motion.stop(); assert.equal(removed, 1);
  console.log('PASS: motion preference is conservative, reacts to OS changes and rejects stale initial queries');
})().catch(error => { console.error(error); process.exitCode = 1; });
