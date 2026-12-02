(function(factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else window.SblCatalogLabels=factory();
})(function(){
  'use strict';
  var sizeSuffix=/(?:^|[\s,(])((?:\d+(?:[.,]\d+)?\s*(?:мл|л|кг|гр|г))|маленьки[йе]|маленькая|средни[йе]|средняя|большо[йе]|большая)[.)]?$/iu;
  function normalize(value){return String(value||'').trim().toLowerCase().replace(/\s+/gu,'').replace(/,/g,'.');}
  function hasSize(name,size){
    var match=name.match(sizeSuffix);
    if(match)return true;
    return !!size&&(normalize(name)===normalize(size)||name.toLowerCase().endsWith(' '+size.toLowerCase()));
  }
  function productLabel(product,snapshot){
    product=product||{};
    var raw=String(product.name||'').trim(),content=product.app_content||{};
    var title=String(snapshot||content.name||product.display_name||raw).trim();
    var size=String(product.size_label||content.size_label||raw.match(sizeSuffix)?.[1]||'').trim();
    if(!title||!size||hasSize(title,size))return title;
    return title+' · '+size;
  }
  return {productLabel:productLabel};
});
