const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), babel = require('@babel/core');
const load = require('./load-domain.cjs');
const present = load('lib/orderPresentation.js');
assert.equal(present.orderStatusPresentation('new').headline, 'Заказ отправлен');
assert.equal(present.orderStatusPresentation('ready').headline, 'Можно забирать');
assert.equal(present.orderStatusPresentation('completed').headline, 'Заказ выдан');
assert.equal(present.orderStatusPresentation(null).headline, 'Проверяем заказ');
assert.equal(present.orderStatusPresentation('unknown').headline, 'Проверяем заказ');
assert.equal(present.orderCashDue({ total: '100.50', bonus_redeemed: 20 }, { total: 999 }), 80.5);
assert.equal(present.orderCashDue(null, { total: 80, bonusRedeemed: 20 }), 80, 'history cash due is never debited twice');
assert.equal(present.orderCashDue({ total: 10, bonus_redeemed: 20 }, { total: 20 }), null);
assert.equal(present.orderCashDue(null, {}), null, 'absent money never becomes a fake zero price');
assert.equal(present.orderNumberLabel(null), null);
assert.equal(present.orderNumberLabel('№ 42'), '№42');
assert.match(present.orderPickupLabel({ pickup_at: '2026-10-29T05:00:00Z' }), /12:00/);
console.log('PASS: truthful status headlines, missing number/money and raw-vs-history bonus arithmetic');

let stateOverrides = [];
const React = {
  createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), Fragment: 'Fragment',
  memo: value => value, useState: value => [stateOverrides.length ? stateOverrides.shift() : typeof value === 'function' ? value() : value, () => {}],
  useRef: value => ({ current: value }), useMemo: fn => fn(), useCallback: fn => fn, useEffect: () => {},
};
const native = Object.fromEntries(['View', 'Text', 'TextInput', 'TouchableOpacity', 'FlatList', 'ScrollView', 'Pressable', 'ActivityIndicator'].map(name => [name, name]));
native.useWindowDimensions = () => ({ width: 420, height: 900 });
native.StyleSheet = require('./load-installed-stylesheet.cjs')(); native.Platform = { OS: 'web' };
native.Animated = { Value: class { interpolate() { return 0; } setValue() {} }, View: 'AnimatedView', timing: () => ({ start() {} }) };
native.Easing = { in: x => x, out: x => x, cubic: 1, quad: 1 };
native.Keyboard = { dismiss() {} };
const tokens = load('theme/tokens.js');
const { collapseSizeVariants } = load('lib/catalogService.js', { './supabaseClient': {} });
const shared = {
  react: React, 'react-native': native, 'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
  '@expo/vector-icons': { Ionicons: 'Icon' }, 'expo-haptics': {}, '../theme/tokens': tokens,
  '../data/products': { cartKey: id => id, formatPrice: value => `${value} ₽` },
};
function loadView(file, mocks) {
  const mod = { exports: {} };
  const code = babel.transformSync(fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8'), { babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'] }).code;
  vm.runInNewContext(code, { module: mod, exports: mod.exports, Date, Promise, require: name => { if (/(?:^|\/)AppText(?:Input)?$/.test(name)) return name.endsWith('Input') ? 'TextInput' : 'Text'; if (name in mocks) return mocks[name]; throw new Error(`Unexpected view dependency: ${name}`); } });
  return mod.exports.default;
}
function nodes(tree) { if (!tree || typeof tree !== 'object') return []; return [tree, ...(tree.props?.children || []).flat(Infinity).flatMap(nodes)]; }
function tagged(tree, type) { return nodes(tree).find(node => node.type === type); }
function text(tree) { if (typeof tree === 'string' || typeof tree === 'number') return String(tree); return (tree?.props?.children || []).flat(Infinity).map(text).join(' '); }
const menu = loadView('screens/MenuScreen.js', {
  ...shared, '../components/QuickProductCard': 'ProductCard', '../components/EmptyState': 'EmptyState',
  'expo-blur': { BlurView: 'BlurView' }, 'expo-glass-effect': { GlassView: 'GlassView' }, 'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
  '../lib/menuVisibility': load('lib/menuVisibility.js', {}, { URL }),
  '../components/ScreenHeader': 'ScreenHeader', '../components/Chip': 'Chip', '../components/PrimaryButton': 'PrimaryButton',
  '../lib/catalogService': { buildCategoryList: products => [...new Set(products.map(product => product.menuCategory))], buildSubcategoryList: (products, category) => [...new Set(products.filter(product => product.menuCategory === category).map(product => product.menuSubcategory))], collapseSizeVariants },
});
let retries = 0;
const props = { navigation: {}, tabBarHeight: 54, onRetryCatalog: () => { retries++; } };
let tree = menu({ ...props, products: [], catalogLoading: true });
let flat = tagged(tree, 'FlatList');
assert.ok(nodes(flat.props.ListEmptyComponent).some(node => node.props?.accessibilityLabel === 'Загружаем меню'));
assert.equal(tagged(flat.props.ListEmptyComponent, 'EmptyState'), undefined, 'loading has actual skeletons, not an error/empty message');
tree = menu({ ...props, products: [], catalogLoading: false });
assert.equal(tagged(tagged(tree, 'FlatList').props.ListEmptyComponent, 'EmptyState').props.title, 'Меню пока пусто');
tree = menu({ ...props, products: [], catalogError: new Error('offline') });
const empty = tagged(tagged(tree, 'FlatList').props.ListEmptyComponent, 'EmptyState');
assert.equal(empty.props.title, 'Не удалось загрузить меню');
empty.props.action.props.onPress(); assert.equal(retries, 1);
tree = menu({ ...props, products: [{ id: 'one', name: 'Кофе', menuCategory: 'Напитки', menuSubcategory: 'Кофе' }], catalogError: new Error('offline') });
assert.ok(tagged(tree, 'FlatList').props.data.length > 0, 'cached menu remains available after an update failure');
assert.match(text(tree), /Показаны ранее загруженные позиции/);
const retry = nodes(tree).find(node => node.props?.accessibilityLabel === 'Повторить обновление меню');
retry.props.onPress(); assert.equal(retries, 2);
console.log('PASS: real menu component skeleton/empty/error distinctions, cached rows and explicit retry action');

stateOverrides = ['all', {}, 0, true, '  клён  '];
const photo = { uri: 'https://example.com/photo.jpg' };
const candidate = { id: 'one', name: 'Раф Клен', menuCategory: 'Напитки', menuSubcategory: 'Кофе' };
tree = menu({ ...props, products: [
  { ...candidate, image: photo },
  { ...candidate, id: 'large', name: 'Раф Клен 500 мл', displayName: 'Раф Клен', sizeLabel: '500 мл', image: photo },
  { ...candidate, id: 'no-photo' },
  { ...candidate, id: 'placeholder', image: { uri: 'https://api.sbis.ru/img/' } },
  { ...candidate, id: 'unavailable', image: photo, isAvailable: false },
  { ...candidate, id: 'other', name: 'Латте', image: photo },
] });
assert.equal(tagged(tree, 'TextInput').props.value, '  клён  ');
const results = nodes(tree).filter(node => node.type === 'FlatList').at(-1);
assert.deepEqual(Array.from(results.props.data, row => row.items[0].id), ['one']);
assert.equal(results.props.contentInsetAdjustmentBehavior, 'never');
assert.equal(results.props.automaticallyAdjustContentInsets, false);
assert.equal(results.props.contentContainerStyle.paddingTop ?? 0, 0);
assert.equal(results.props.style.flex, 1);
assert.equal(results.props.style.position, undefined);
const coveredMenu = nodes(tree).find(node => node.props?.accessibilityElementsHidden === true && node.props.pointerEvents === 'none');
assert.equal(coveredMenu.props.style.position, 'absolute', 'the hidden menu stays outside the search layout with the installed native StyleSheet API');
for (const edge of ['top', 'bottom', 'left', 'right']) assert.equal(coveredMenu.props.style[edge], 0);
console.log('PASS: menu search normalizes Russian names and excludes items without photos, placeholders and unavailable items');

let statusValue;
const statusView = loadView('screens/OrderSuccessScreen.js', {
  ...shared, '../components/HoloRing': 'HoloRing', '../components/PrimaryButton': 'PrimaryButton',
  '../components/OrderPreparationProgress': 'OrderPreparationProgress',
  '../data/privacyPolicy': { privacyPolicyContact: { phone: '+70000000000' } },
  '../lib/orderPresentation': present, '../hooks/useOrderStatus': () => statusValue,
});
statusValue = { status: 'ready', orderNumber: 42, details: { total: 100, bonus_redeemed: 20, pickup_at: '2026-10-29T05:00:00Z', pickup_point: 'Ленина, 72', customer_name: 'Тест' }, error: new Error('offline'), refreshing: false, refresh: () => { retries++; } };
tree = statusView({ order: { supabaseOrderId: 'order-id', total: 999 } });
assert.match(text(tree), /Можно забирать/); assert.match(text(tree), /№42/); assert.match(text(tree), /80 ₽/);
assert.match(text(tree), /Не удалось обновить статус/);
nodes(tree).find(node => node.props?.accessibilityLabel === 'Обновить статус заказа').props.onPress(); assert.equal(retries, 3);
statusValue = { status: 'completed', details: { total: 100, bonus_redeemed: 20, paid_at: '2026-10-29T05:01:00Z' }, refresh: () => {} };
assert.match(text(statusView({ order: { supabaseOrderId: 'order-id' } })), /Оплачено/);
statusValue = { status: 'new', refresh: () => {} };
tree = statusView({ order: { total: 999, orderNumber: 'SBL-0000' } });
assert.match(text(tree), /Проверяем заказ/); assert.doesNotMatch(text(tree), /SBL-0000|999 ₽|Заказ принят/);
const orderProps = { order: { supabaseOrderId: 'new-order' } };
let cancellations = 0;
statusValue = { status: 'new', orderNumber: 42, refresh: () => {}, cancelOrder: () => { cancellations++; } };
tree = statusView(orderProps);
assert.ok(nodes(tree).some(node => node.props?.onPress && text(node).trim() === 'Отменить заказ'));
assert.doesNotMatch(text(tree), /Да, отменить заказ/);
stateOverrides = ['new-order', null];
tree = statusView(orderProps);
nodes(tree).find(node => node.props?.onPress && text(node).trim() === 'Да, отменить заказ').props.onPress();
assert.equal(cancellations, 1);
statusValue.status = 'accepted';
assert.match(text(statusView(orderProps)), /Связаться с кофейней/);
assert.doesNotMatch(text(statusView(orderProps)), /Отменить заказ/);
statusValue.status = 'cancelled';
assert.match(text(statusView(orderProps)), /Заказ отменён/);
assert.doesNotMatch(text(statusView(orderProps)), /НАЗОВИТЕ НОМЕР В КОФЕЙНЕ|Отменить заказ/);
console.log('PASS: real status component shows current status, exact cash due, retry and no invented confirmed order');

const detailsView = loadView('components/profile/OrderHistoryDetails.js', {
  ...shared, '../../data/products': shared['../data/products'], '../../theme/tokens': tokens,
  '../../lib/orderPresentation': present, '../../lib/cartOptions': load('lib/cartOptions.js'),
});
const historyCard = loadView('components/profile/OrderHistoryCard.js', {
  ...shared, '../../data/products': { ...shared['../data/products'], getProductById: (list, id) => list.find(product => product.id === id) },
  '../../theme/tokens': tokens, '../../lib/orderPresentation': present, '../ProductImage': 'ProductImage',
  './OrderHistoryDetails': detailsView, 'expo-haptics': { impactAsync() {}, ImpactFeedbackStyle: { Light: 'light' } },
});
const renderText = tree => {
  if (typeof tree === 'function') return '';
  if (typeof tree?.type === 'function') return renderText(tree.type(tree.props));
  if (typeof tree === 'string' || typeof tree === 'number') return String(tree);
  return (tree?.props?.children || []).flat(Infinity).map(renderText).join(' ');
};
const historyOrder = { id: 'history-id', orderNumber: '№42', status: 'completed', total: 130,
  pickupPoint: 'Ленина, 72', pickupAt: '2026-12-02T06:00:00Z', itemCount: 1,
  items: [{ id: 'latte', name: 'Латте · 350 мл' }],
  receipt: { items: [{ key: 'latte', name: 'Латте · 350 мл', qty: 1, lineTotal: 160,
    modifiers: [{ id: 'milk', name: 'Овсяное молоко', quantity: 1 }], preparationNote: 'Без льда' }],
  subtotal: 160, cashDue: 130, paymentRecorded: true, paymentKnown: true, paid: 130, redeemed: 30, earned: 6 },
};
let toggles = 0, repeats = 0;
const cardProps = { order: historyOrder, products: [{ id: 'latte', name: 'Свежее название из меню', cardFit: 'cover' }],
  onToggle: () => { toggles++; }, onRepeat: () => { repeats++; } };
tree = historyCard({ ...cardProps, expanded: false });
assert.doesNotMatch(renderText(tree), /Состав заказа|Свежее название из меню/);
assert.equal(tagged(tree, 'ProductImage').props.contentFit, 'contain');
nodes(tree).find(node => node.props?.accessibilityLabel === 'Раскрыть заказ №42').props.onPress();
nodes(tree).find(node => node.props?.accessibilityLabel === 'Повторить заказ').props.onPress();
assert.equal(toggles, 1); assert.equal(repeats, 1);
tree = historyCard({ ...cardProps, expanded: true });
assert.match(renderText(tree), /Латте · 350 мл.*Овсяное молоко.*Без льда.*160 ₽/);
assert.match(renderText(tree), /Бонусы списаны −30.*Бонусы начислены \+6.*Оплачено 130 ₽.*Ленина, 72/);
const cancelledReceipt = { ...historyOrder.receipt, paymentRecorded: false, paid: null, earned: 0, refunded: 30 };
tree = detailsView({ order: { ...historyOrder, status: 'cancelled', receipt: cancelledReceipt } });
assert.match(renderText(tree), /Бонусы возвращены \+30.*Оплата Не оплачен/);
assert.doesNotMatch(renderText(tree), /Оплачено|К оплате при получении/);
assert.match(renderText(detailsView({ order: { ...historyOrder, status: 'new', receipt: cancelledReceipt } })), /К оплате при получении 130 ₽/);
assert.match(renderText(detailsView({ order: { status: 'completed' } })), /Состав заказа недоступен.*Оплата Не подтверждена/);
console.log('PASS: collapsed and expanded history, separate repeat action, stored items, payment, returned bonuses and legacy data');
