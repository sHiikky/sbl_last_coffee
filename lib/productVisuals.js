import manifest from '../data/product-palettes.json';

export function getProductVisual(product, palette, data = manifest) {
  const uri = typeof product?.image === 'string' ? product.image : product?.image?.uri;
  const source = typeof uri === 'string' ? uri : null;
  const entry = source && data?.version === 1 ? data.photos?.[source] : null;
  const hue = palette?.fromPhoto ? palette.hue : 32;
  const saturation = palette?.fromPhoto ? palette.saturation + 32 : 46;
  // Yellow and green read brighter than purple and blue at the same HSL lightness.
  const darken = hue >= 42 && hue <= 165 ? 5 : 0;
  const hsl = (s, l) => `hsl(${hue}, ${s}%, ${l}%)`;
  return {
    hue, saturation, source,
    cutout: entry?.cutout === 'latte' ? 'latte' : null,
    base: [hsl(saturation, 25 - darken), hsl(saturation - 8, 19 - darken), hsl(saturation - 14, 11)],
    glow: hsl(saturation, 32 - darken),
    footer: hsl(saturation - 18, 12),
  };
}
