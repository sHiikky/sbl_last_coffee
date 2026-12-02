export function productVariantKey(product) {
  return JSON.stringify([product.menuCategory, product.menuSubcategory || product.menuCategory, product.displayName || product.name]);
}

export function sizeRank(label) {
  const text = String(label || '').toLowerCase();
  if (/маленьк/.test(text)) return 1;
  if (/средн/.test(text)) return 2;
  if (/больш/.test(text)) return 3;
  const match = text.match(/(\d+[.,]?\d*)\s*(мл|л)?/);
  return match ? parseFloat(match[1].replace(',', '.')) * (match[2] === 'л' ? 1000 : 1) : 0;
}

export function productVariants(products, openedProduct) {
  const key = productVariantKey(openedProduct);
  const matching = products.filter(product => productVariantKey(product) === key);
  if (!matching.some(product => product.id === openedProduct.id)) matching.push(openedProduct);
  return matching.sort((a, b) => sizeRank(a.sizeLabel) - sizeRank(b.sizeLabel));
}

export function productSheetHeight(height, topInset=0) {
  return Math.max(0,height-topInset-12);
}

// Size from usable space, including landscape safe areas and large system text.
// Long descriptions remain scrollable; the checkout dock never covers content.
export function productSheetLayout({width,height,topInset=0,bottomInset=0,leftInset=0,rightInset=0,fontScale=1}) {
  const sheetWidth=Math.max(0,Math.min(600,width-leftInset-rightInset));
  const sheetHeight=productSheetHeight(height,topInset);
  const padding=sheetWidth<360?16:20;
  const contentWidth=Math.max(0,sheetWidth-padding*2-2);
  const stackedFooter=contentWidth/Math.max(1,fontScale)<260;
  const scrollHeight=Math.max(0,sheetHeight-48-66-(stackedFooter?62:0)-Math.max(bottomInset,12));
  const photoHeight=Math.min(176,Math.max(88,Math.round(scrollHeight*.25/Math.max(1,fontScale))));
  return {sheetWidth,sheetHeight,padding,photoHeight,photoWidth:Math.min(240,contentWidth),tileWidth:Math.min(190,Math.max(0,(contentWidth-12)/2)),stackedFooter};
}

export function availableProductQuantity(inCart=0) {
  return Math.max(0,99-Math.max(0,Number(inCart)||0));
}

export function changeAdditionCount(counts,id,delta) {
  if(delta>0 && !counts[id] && Object.values(counts).filter(n=>n>0).length>=20) return counts;
  return {...counts,[id]:Math.max(0,Math.min(10,(counts[id]||0)+delta))};
}
