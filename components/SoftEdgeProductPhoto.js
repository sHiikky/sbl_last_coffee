import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import ProductImage from './ProductImage';
import { fitProductPhoto } from '../lib/photoComposition';

// Если размер фото не пришёл за это время, показываем фото во весь блок.
const SIZE_TIMEOUT = 2500;

// Фото рисуется только когда известен его размер: иначе оно сначала
// появлялось крупным, а потом перестраивалось, и при медленной сети
// две версии на мгновение просвечивали друг через друга.
export default function SoftEdgeProductPhoto({ product, frame, height, width = 240 }) {
  const source=product.image;
  const uri=typeof source==='string'?source:source?.uri;
  const sourceKey=uri||source;
  const [dimensions,setDimensions]=useState(null);
  useEffect(()=>{
    let active=true;
    const accept=(sourceWidth,sourceHeight)=>{
      if(active&&sourceWidth>0&&sourceHeight>0)setDimensions({sourceKey,width:sourceWidth,height:sourceHeight});
    };
    const giveUp=()=>{if(active)setDimensions(previous=>previous?.sourceKey===sourceKey?previous:{sourceKey,unknown:true});};
    const timer=setTimeout(giveUp,SIZE_TIMEOUT);
    if(uri){
      // expo-image загружает фото в свой кэш: сам ProductImage потом берёт его оттуда.
      const viaReactNative=()=>Image.getSize(uri,accept,giveUp);
      if(typeof ExpoImage.loadAsync==='function'){
        ExpoImage.loadAsync({uri}).then(ref=>{accept(ref?.width,ref?.height);ref?.release?.();},viaReactNative);
      }else viaReactNative();
    }else if(typeof source==='number'){
      const asset=Image.resolveAssetSource(source);
      if(asset)accept(asset.width,asset.height);
    }else giveUp();
    return()=>{active=false;clearTimeout(timer);};
  },[sourceKey]);
  const ready=dimensions?.sourceKey===sourceKey;
  const fit=fitProductPhoto(ready&&!dimensions.unknown?dimensions:null,{width,height},frame);
  return <View accessible accessibilityRole="image" accessibilityLabel={product.displayName||product.name} style={{width,height,alignItems:'center',justifyContent:'center'}}>
    {ready&&<View style={{width:fit.width,height:fit.height,transform:[{translateX:fit.x},{translateY:fit.y}]}}>
      <ProductImage source={source} transparent aspectRatio={fit.width/fit.height} style={{width:fit.width,height:fit.height}} borderRadius={0} contentFit="contain" zoom={1}/>
    </View>}
  </View>;
}
