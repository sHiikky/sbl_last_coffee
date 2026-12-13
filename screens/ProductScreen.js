import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { View, ScrollView, Pressable, Platform, StyleSheet, Animated, Easing, useWindowDimensions, KeyboardAvoidingView, Keyboard, PanResponder, BackHandler } from 'react-native';
import Text from '../components/AppText';
import TextInput from '../components/AppTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import ProductGlass from '../components/ProductGlass';
import ProductAction from '../components/ProductAction';
import ProductAtmosphere from '../components/ProductAtmosphere';
import ProductSheetPhoto from '../components/ProductSheetPhoto';
import HolographicSurface from '../components/HolographicSurface';
import { colors, spacing, radius, typography } from '../theme/tokens';
import { productSheet as material } from '../theme/productSheet';
import { formatPrice, cartKey } from '../data/products';
import { canonicalModifiers, additionsTotal, formatAdditions, isModifierAllowed } from '../lib/cartOptions';
import { getPhotoComposition } from '../lib/photoComposition';
import useProductVisual from '../hooks/useProductVisual';
import { productVariants, productSheetLayout, availableProductQuantity, changeAdditionCount } from '../lib/productSheetModel';
import { groupModifiers } from '../lib/modifierGroups';
import { presentAdditions, isAltMilk } from '../lib/additionsPresentation';

function useContentProgress(key, reduceMotion, duration) {
  const progress = useRef(new Animated.Value(1)).current;
  const previous = useRef(key);
  useLayoutEffect(() => {
    const changed = previous.current !== key;
    previous.current = key;
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    if (!changed) return;
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1, duration, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [key, reduceMotion, duration, progress]);
  return progress;
}

export default function ProductScreen({ route, navigation, cart = {}, products = [], modifiers = [], onAddToCart, onToggleFavorite, favoriteIds = [], motionPreference }) {
  const openedProduct=route.params.product;
  const [selectedId,setSelectedId]=useState(openedProduct.id);
  const variants=useMemo(()=>productVariants(products,openedProduct),[products,openedProduct]);
  const product=variants.find(p=>p.id===selectedId)||openedProduct;
  const isAvailable=products.some(p=>p.id===product.id&&p.isAvailable!==false);
  const {width,height,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
  const {sheetWidth,sheetHeight,padding:hPad,photoHeight,photoWidth,stackedFooter}=productSheetLayout({width,height,fontScale,topInset:insets.top,bottomInset:insets.bottom,leftInset:insets.left,rightInset:insets.right});
  const {reduceMotion,ready:motionReady}=motionPreference;
  const [additionCounts,setAdditionCounts]=useState({}),[requestedQuantity,setRequestedQuantity]=useState(1);
  const [selectedGroup,setSelectedGroup]=useState(null),[commentOpen,setCommentOpen]=useState(false);
  const scrollRef=useRef(null),noteFocused=useRef(false);
  const [keyboardOpen,setKeyboardOpen]=useState(false);
  const [preparationNote,setPreparationNote]=useState(''),[notice,setNotice]=useState(''),[added,setAdded]=useState(false);
  const additions=useMemo(()=>presentAdditions(product,modifiers).filter(m=>isModifierAllowed(product,m.id)),[product,modifiers]);
  const groups=useMemo(()=>groupModifiers(additions),[additions]);
  const activeGroup=groups.find(g=>g.id===selectedGroup)||groups[0];
  const selectedModifiers=canonicalModifiers(additions.filter(m=>additionCounts[m.id]>0).map(m=>({id:m.id,name:m.displayName||m.name,quantity:additionCounts[m.id],unitPrice:m.price})));
  const unavailableAdditions=Object.keys(additionCounts).filter(id=>additionCounts[id]>0&&(!isModifierAllowed(product,id)||!modifiers.some(m=>m.id===id&&m.isAvailable!==false)));
  const selectedKey=cartKey(product.id,selectedModifiers,preparationNote),inCart=cart[selectedKey]?.qty||0;
  const capacity=availableProductQuantity(inCart),quantity=Math.min(requestedQuantity,Math.max(1,capacity));
  const extras=additionsTotal(selectedModifiers),unitPrice=Math.round((product.price+extras)*100)/100,total=Math.round(unitPrice*quantity*100)/100;
  const frame=getPhotoComposition(product,'detail');
  const visual=useProductVisual(product,frame);
  const favorite=favoriteIds.includes(product.id),name=product.displayName||product.name;
  const closing=useRef(false),submitted=useRef(false),mounted=useRef(true),entered=useRef(false);
  const translate=useRef(new Animated.Value(sheetHeight)).current,closeRef=useRef(null),sheetRef=useRef(null),closeButton=useRef(null);
  const titleId='product-'+openedProduct.id;
  const close=useCallback((delay=0)=>{
    if(closing.current)return;
    closing.current=true;
    Animated.timing(translate,{toValue:sheetHeight,duration:reduceMotion?0:240,delay:reduceMotion?0:delay,easing:Easing.in(Easing.cubic),useNativeDriver:true}).start(({finished})=>{
      if(finished&&mounted.current)navigation.goBack();
    });
  },[navigation,translate,sheetHeight,reduceMotion]);
  closeRef.current=close;
  useEffect(()=>{
    mounted.current=true;
    return()=>{mounted.current=false;translate.stopAnimation();};
  },[translate]);
  useEffect(()=>{
    if(!motionReady||entered.current||closing.current)return undefined;
    entered.current=true;
    const animation=Animated.timing(translate,{toValue:0,duration:reduceMotion?0:340,easing:Easing.out(Easing.cubic),useNativeDriver:true});
    animation.start();
    return()=>animation.stop();
  },[translate,motionReady,reduceMotion]);
  useEffect(()=>{if(motionReady&&reduceMotion&&!closing.current){translate.stopAnimation();translate.setValue(0);}},[motionReady,reduceMotion,translate]);
  useFocusEffect(useCallback(()=>{
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{closeRef.current();return true;});
    return()=>sub.remove();
  },[]));
  useEffect(()=>{
    if(Platform.OS!=='web')return undefined;
    const previous=document.activeElement;
    const frameId=requestAnimationFrame(()=>closeButton.current?.focus?.());
    const onKey=event=>{
      if(event.key==='Escape'){event.preventDefault();closeRef.current();return;}
      if(event.key!=='Tab')return;
      const controls=[...(sheetRef.current?.querySelectorAll?.('button,input,textarea,[tabindex]')||[])].filter(el=>!el.disabled&&el.getAttribute('aria-disabled')!=='true'&&el.tabIndex>=0&&el.getClientRects().length);
      if(!controls.length)return;
      const first=controls[0],last=controls[controls.length-1];
      if(!sheetRef.current?.contains?.(document.activeElement)){event.preventDefault();first.focus();}
      else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    };
    document.addEventListener('keydown',onKey);
    return()=>{cancelAnimationFrame(frameId);document.removeEventListener('keydown',onKey);if(previous?.isConnected)previous.focus?.();};
  },[]);
  useEffect(()=>{
    if(Platform.OS==='web')return undefined;
    const show=Keyboard.addListener('keyboardDidShow',()=>{setKeyboardOpen(true);if(noteFocused.current)scrollRef.current?.scrollToEnd({animated:true});});
    const hide=Keyboard.addListener('keyboardDidHide',()=>setKeyboardOpen(false));
    return()=>{show.remove();hide.remove();};
  },[]);
  const pan=useMemo(()=>PanResponder.create({
    onMoveShouldSetPanResponder:(_,g)=>!closing.current&&g.dy>6&&Math.abs(g.dy)>Math.abs(g.dx),
    onPanResponderMove:(_,g)=>{if(!closing.current)translate.setValue(Math.max(0,g.dy));},
    onPanResponderRelease:(_,g)=>{
      if(g.dy>75||g.vy>1.2){closeRef.current();return;}
      if(!closing.current){if(reduceMotion)translate.setValue(0);else Animated.spring(translate,{toValue:0,useNativeDriver:true,damping:32,stiffness:250,mass:1}).start();}
    },
    onPanResponderTerminate:()=>{if(!closing.current)translate.setValue(0);},
  }),[translate,reduceMotion]);
  const handleAdd=()=>{
    if(submitted.current||closing.current||!isAvailable||unavailableAdditions.length||!capacity)return;
    submitted.current=true;
    try{
      const result=typeof onAddToCart==='function'?onAddToCart(product,selectedModifiers,preparationNote,quantity):false;
      if(result==='auth'){submitted.current=false;return;}
      if(result===false){
        submitted.current=false;setNotice('Состав или наличие изменились. Проверьте выбранные добавки.');return;
      }
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(()=>{});
      setAdded(true);close(140);
    }catch(_){submitted.current=false;setNotice('Не удалось добавить позицию. Проверьте состав и пожелание.');}
  };
  // Альтернативное молоко (кокосовое / миндальное / безлактозное): в напитке только одно.
  const adjust=(id,delta)=>setAdditionCounts(previous=>{
    if(delta>0&&additions.find(m=>m.id===id)?.altMilk){const next={...previous};additions.forEach(m=>{if(m.altMilk)next[m.id]=0;});next[id]=1;return next;}
    return changeAdditionCount(previous,id,delta);
  });
  const disabled=!isAvailable||unavailableAdditions.length>0||capacity===0||added;
  const groupCount=group=>group.items.reduce((sum,m)=>sum+(additionCounts[m.id]||0),0);
  const nutritionBasis = ({ portion: 'На порцию', '100g': 'На 100 г', '100ml': 'На 100 мл' })[product.nutritionBasis];
  const photoOpacity = useContentProgress(product.id, reduceMotion, 220).interpolate({ inputRange: [0, 1], outputRange: [.65, 1] });
  const additionsProgress = useContentProgress(`${product.id}:${activeGroup?.id}`, reduceMotion, 350);
  const noteOpacity = useContentProgress(commentOpen, reduceMotion, 200).interpolate({ inputRange: [0, 1], outputRange: [.65, 1] });
  return <View style={styles.overlay}>
    <StatusBar style="light" />
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:material.scrim,opacity:translate.interpolate({inputRange:[0,Math.max(1,sheetHeight)],outputRange:[1,0],extrapolate:'clamp'})}]} />
    <Pressable style={StyleSheet.absoluteFill} onPress={()=>close()} accessibilityLabel="Закрыть карточку" accessibilityRole="button" {...(Platform.OS==='web'?{tabIndex:-1}:{accessible:false})} />
    <KeyboardAvoidingView pointerEvents="box-none" behavior={Platform.OS==='ios'?'padding':Platform.OS==='android'?'height':undefined} style={styles.keyboard}>
      <Animated.View ref={sheetRef} accessibilityViewIsModal {...(Platform.OS==='web'?{role:'dialog','aria-modal':true,'aria-labelledby':titleId}:{})} style={[styles.sheet,{width:sheetWidth,height:sheetHeight,transform:[{translateY:translate}]}]}>
        <ProductAtmosphere visual={visual} />
        <View style={styles.header}>
          <Pressable {...pan.panHandlers} onPress={()=>close()} style={styles.handle} accessibilityRole="button" accessibilityLabel="Свернуть карточку"><View style={styles.handleLine}/></Pressable>
          <Pressable
            ref={closeButton}
            onPress={()=>close()}
            style={styles.closeButton}
            accessibilityRole="button"
            accessibilityLabel="Закрыть карточку товара"
          >
            <Ionicons name="close" size={21} color={material.text}/>
          </Pressable>
        </View>
        <ScrollView ref={scrollRef} onContentSizeChange={()=>{if(noteFocused.current)scrollRef.current?.scrollToEnd({animated:true});}} style={styles.scroll} contentContainerStyle={{paddingHorizontal:hPad,paddingBottom:spacing.lg}} showsVerticalScrollIndicator indicatorStyle="white" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <View style={styles.hero}>
            <Text style={styles.kicker}>{['SBL',product.menuSubcategory,product.sizeLabel].filter(Boolean).join(' · ')}</Text>
            <Animated.View style={[styles.photo, { opacity: photoOpacity }]}><ProductSheetPhoto product={product} visual={visual} frame={frame} height={photoHeight} width={photoWidth}/></Animated.View>
            <Pressable onPress={()=>onToggleFavorite?.(product.id)} style={styles.favorite} accessibilityRole="button" accessibilityLabel={favorite?'Убрать из избранного':'Добавить в избранное'} accessibilityState={{selected:favorite}}><Ionicons name={favorite?'heart':'heart-outline'} size={21} color={material.text}/></Pressable>
            <Text nativeID={titleId} accessibilityRole="header" style={styles.name}>{name}</Text>
            {!!product.description&&<Text style={styles.description}>{product.description}</Text>}
            {!!product.ingredients&&<Text style={styles.description}>Состав: {product.ingredients}</Text>}
            {!!product.allergens&&<Text style={styles.description}>Аллергены: {product.allergens}</Text>}
            {!!product.nutrition && <View style={styles.nutritionPanel}>
              {!!nutritionBasis && <Text style={styles.nutritionBasis}>{nutritionBasis}</Text>}
              <View style={styles.nutrition}>
                {[['Ккал', 'calories'], ['Белки', 'protein'], ['Жиры', 'fat'], ['Углеводы', 'carbs']].map(([label, key]) => (
                  product.nutrition[key] != null && <View key={key} style={[styles.nutritionItem, { flexBasis: 54 * fontScale }]}>
                    <Text style={styles.nutritionValue}>{product.nutrition[key]}{key === 'calories' ? '' : ' г'}</Text>
                    <Text style={styles.small}>{label}</Text>
                  </View>
                ))}
              </View>
            </View>}
          </View>
          {!!notice&&<Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
          {!isAvailable&&<Text style={styles.notice}>Эта позиция сейчас недоступна.</Text>}
          {unavailableAdditions.length>0&&<ProductGlass style={styles.warning}><Text style={styles.lightText}>Часть выбранных добавок закончилась. Проверьте состав.</Text><Pressable onPress={()=>setAdditionCounts(prev=>Object.fromEntries(Object.entries(prev).filter(([id])=>!unavailableAdditions.includes(id))))} accessibilityRole="button" style={styles.textAction}><Text style={styles.lightText}>Убрать недоступные добавки</Text></Pressable></ProductGlass>}
          {variants.length>1&&<View style={styles.block}><Text style={styles.blockTitle}>Объём</Text><View style={styles.variants}>{variants.map(variant=><ProductAction key={variant.id} reduceMotion={reduceMotion} selected={variant.id===product.id} selectionStyle={styles.variantSelected} onPress={()=>{if(!reduceMotion)void Haptics.selectionAsync().catch(()=>{});setSelectedId(variant.id);setNotice('');setAdditionCounts(c=>Object.fromEntries(Object.entries(c).filter(([id])=>!modifiers.some(m=>m.id===id&&isAltMilk(m)))));}} accessibilityRole="button" accessibilityLabel={`Объём ${variant.sizeLabel||'стандартный'}, ${formatPrice(variant.price)}`} accessibilityState={{selected:variant.id===product.id}}><ProductGlass style={styles.variant}><Text style={styles.lightText}>{variant.sizeLabel||'Стандарт'}</Text><Text style={styles.small}>{formatPrice(variant.price)}</Text></ProductGlass></ProductAction>)}</View></View>}
          {variants.length<2&&product.menuVolumes?.length>1&&<Text style={styles.small}>Объёмы из меню: {product.menuVolumes.join(' / ')} мл</Text>}
          {activeGroup && <View style={styles.block}>
            <View style={styles.sectionHeading}>
              <Text style={styles.blockTitle} accessibilityRole="header">Добавки</Text>
              <Text style={styles.small}>На порцию</Text>
            </View>
            {groups.length > 1 && <View style={styles.groupTabs}>
              {groups.map(group => {
                const selected = activeGroup.id === group.id;
                const count = groupCount(group);
                return <ProductAction
                  key={group.id}
                  onPress={() => setSelectedGroup(group.id)}
                  style={styles.groupTab}
                  selectionStyle={styles.groupTabActive}
                  selected={selected}
                  reduceMotion={reduceMotion}
                  accessibilityRole="button"
                  accessibilityLabel={group.title}
                  accessibilityState={{ selected }}
                >
                  <Text style={styles.groupTabText}>
                    {group.title}{count > 0 ? ` · ${count}` : ''}
                  </Text>
                </ProductAction>;
              })}
            </View>}
            <View style={styles.additionsList} accessibilityLabel={`Добавки: ${activeGroup.title}`}>
              {activeGroup.items.map((addition, index) => {
                const count = additionCounts[addition.id] || 0;
                const atLimit = count >= (addition.altMilk ? 1 : 10) || (!count && selectedModifiers.length >= 20);
                const additionName = addition.displayName || addition.name;
                const range = { inputRange: [Math.min(index, 4) * .09, 1], extrapolate: 'clamp' };
                const reveal = {
                  opacity: additionsProgress.interpolate({ ...range, outputRange: [0, 1] }),
                  transform: [{ translateY: additionsProgress.interpolate({ ...range, outputRange: [8, 0] }) }],
                };
                return <Animated.View
                  key={addition.id}
                  style={[styles.additionRow, index > 0 && styles.additionDivider, count > 0 && styles.additionRowSelected, reveal]}
                >
                  <View style={styles.additionInfo}>
                    <Text style={styles.additionName}>{additionName}</Text>
                    <Text style={styles.additionPrice}>+{formatPrice(addition.price)}</Text>
                  </View>
                  <View style={styles.additionControls}>
                    {count > 0 && <>
                      <ProductAction reduceMotion={reduceMotion} onPress={() => adjust(addition.id, -1)} style={styles.countButton} accessibilityRole="button" accessibilityLabel={`Убрать добавку ${additionName}`}>
                        <Ionicons name="remove" size={18} color={material.text} />
                      </ProductAction>
                      <Text style={styles.additionCount}>{count}</Text>
                    </>}
                    <ProductAction
                      reduceMotion={reduceMotion}
                      disabled={atLimit}
                      onPress={() => adjust(addition.id, 1)}
                      style={[styles.countButton, atLimit && styles.dimmed]}
                      accessibilityRole="button"
                      accessibilityLabel={`Добавить добавку ${additionName}`}
                      accessibilityState={{ disabled: atLimit }}
                    >
                      <View style={styles.additionPlus}>
                        <Ionicons name="add" size={18} color={material.text} />
                      </View>
                    </ProductAction>
                  </View>
                </Animated.View>;
              })}
            </View>
            {selectedModifiers.length > 0 && <Text style={styles.additionsSummary} accessibilityLiveRegion="polite">
              {`${formatAdditions(selectedModifiers)} · +${formatPrice(extras)} на порцию`}
            </Text>}
          </View>}
          <View style={styles.comment}><ProductAction reduceMotion={reduceMotion} onPress={()=>setCommentOpen(v=>!v)} accessibilityRole="button" accessibilityLabel="Пожелание бариста" accessibilityState={{expanded:commentOpen}} style={styles.commentToggle}><Text style={styles.lightText}>Пожелание бариста</Text><Ionicons name={commentOpen?'remove':'add'} size={20} color={material.secondary}/></ProductAction>{commentOpen&&<Animated.View style={{opacity:noteOpacity}}><ProductGlass>{keyboardOpen&&<Pressable accessibilityRole="button" accessibilityLabel="Закончить ввод пожелания" onPress={()=>Keyboard.dismiss()} style={styles.noteDone}><Text style={styles.lightText}>Готово</Text></Pressable>}<TextInput onFocus={()=>{noteFocused.current=true;scrollRef.current?.scrollToEnd({animated:true});}} onBlur={()=>{noteFocused.current=false;}} accessibilityLabel="Пожелание к позиции" placeholder="Например, вкус выбранного сиропа" placeholderTextColor={material.faint} value={preparationNote} onChangeText={text=>setPreparationNote(text.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g,''))} maxLength={200} multiline style={styles.note}/></ProductGlass><Text style={styles.commentHint}>Пожелание не меняет цену. Платные добавки выбирайте выше.</Text></Animated.View>}</View>
          {inCart>0&&<Pressable accessibilityRole="button" onPress={()=>{navigation.goBack();navigation.navigate('Tabs',{screen:'CartTab'});}} style={styles.textAction}><Text style={styles.small}>С таким составом в корзине: {inCart} · Открыть корзину</Text></Pressable>}
        </ScrollView>
        {!keyboardOpen&&<ProductGlass style={[styles.footer,{paddingBottom:Math.max(insets.bottom,spacing.md),backgroundColor:visual.footer}]}>
          <View style={[styles.actionRow,stackedFooter&&styles.stackedActions]}><ProductGlass style={styles.quantity}>
            <ProductAction reduceMotion={reduceMotion} disabled={quantity<=1||added} onPress={()=>setRequestedQuantity(v=>Math.max(1,v-1))} style={[styles.countButton,quantity<=1&&styles.dimmed]} accessibilityRole="button" accessibilityLabel="Уменьшить количество напитков"><Ionicons name="remove" size={20} color={material.text}/></ProductAction><Text style={styles.quantityValue}>{quantity}</Text><ProductAction reduceMotion={reduceMotion} disabled={quantity>=capacity||added} onPress={()=>setRequestedQuantity(v=>Math.min(capacity,v+1))} style={[styles.countButton,quantity>=capacity&&styles.dimmed]} accessibilityRole="button" accessibilityLabel="Увеличить количество напитков"><Ionicons name="add" size={20} color={material.text}/></ProductAction>
          </ProductGlass><ProductAction reduceMotion={reduceMotion} onPress={handleAdd} disabled={disabled} accessibilityRole="button" accessibilityLabel={disabled?(added?'Добавлено':capacity===0?'В корзине уже 99':'Позиция недоступна'):`Добавить в корзину ${quantity} шт. за ${formatPrice(total)}`} accessibilityState={{disabled}} style={[styles.addButton,stackedFooter&&styles.stackedAddButton,disabled&&!added&&styles.dimmed]}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}><HolographicSurface animated variant="line" intensity={1.35} borderRadius={radius.pill} style={StyleSheet.absoluteFill}/></View>
            <Text style={styles.addButtonText}>{added?'Добавлено':!isAvailable||unavailableAdditions.length?'Недоступно':capacity===0?'В корзине 99':`Добавить · ${formatPrice(total)}`}</Text>
          </ProductAction></View>
        </ProductGlass>}
      </Animated.View>
    </KeyboardAvoidingView>
  </View>;
}

const styles=StyleSheet.create({
  overlay:{flex:1,backgroundColor:'transparent'},keyboard:{flex:1,justifyContent:'flex-end',alignItems:'center'},
  sheet:{width:'100%',maxWidth:600,maxHeight:'100%',flexShrink:1,borderTopLeftRadius:radius.xlarge,borderTopRightRadius:radius.xlarge,overflow:'hidden',backgroundColor:colors.surface3,borderWidth:1,borderColor:material.border},
  header:{height:48,alignItems:'center',justifyContent:'center'},handle:{width:88,height:44,alignItems:'center',justifyContent:'center'},handleLine:{width:34,height:4,borderRadius:radius.pill,backgroundColor:'rgba(255,255,255,0.3)'},
  closeButton:{position:'absolute',right:spacing.sm,top:2,width:44,height:44,alignItems:'center',justifyContent:'center'},scroll:{flex:1,minHeight:0},
  hero:{alignItems:'center',paddingBottom:spacing.xl},photo:{alignItems:'center',justifyContent:'center',marginTop:spacing.xs,marginBottom:spacing.sm},
  kicker:{alignSelf:'flex-start',fontSize:12,color:material.faint,letterSpacing:1.6,textTransform:'uppercase',paddingRight:44},
  favorite:{position:'absolute',right:0,top:spacing.lg,width:44,height:44,borderRadius:radius.pill,borderWidth:1,borderColor:material.border,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.04)'},
  name:{fontSize:27,fontWeight:'700',letterSpacing:-.7,color:material.text,textAlign:'center'},description:{maxWidth:420,fontSize:14,lineHeight:21,color:material.secondary,textAlign:'center',marginTop:spacing.sm},
  nutritionPanel:{width:'100%',maxWidth:420,marginTop:spacing.md,padding:spacing.sm,borderRadius:radius.medium,backgroundColor:colors.borderOnDark},
  nutritionBasis:{fontSize:12,lineHeight:18,color:material.faint,textAlign:'center',marginBottom:spacing.xs},
  nutrition:{flexDirection:'row',flexWrap:'wrap',gap:spacing.xs,justifyContent:'center'},
  nutritionItem:{flexGrow:1,flexShrink:1,maxWidth:'100%',alignItems:'center'},
  nutritionValue:{fontSize:15,fontWeight:'700',color:material.text,textAlign:'center'},
  notice:{fontSize:13,lineHeight:20,color:material.text,marginBottom:spacing.md},warning:{padding:spacing.md,marginBottom:spacing.md},lightText:{fontSize:13,lineHeight:20,color:material.text},small:{fontSize:12,lineHeight:18,color:material.faint},
  block:{marginBottom:spacing.lg},blockTitle:{fontSize:16,fontWeight:'700',color:material.text},sectionHeading:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:spacing.xs,marginBottom:spacing.sm},
  variants:{flexDirection:'row',flexWrap:'wrap',gap:spacing.sm,marginTop:spacing.md},variant:{paddingHorizontal:spacing.lg,paddingVertical:spacing.sm,minHeight:56,gap:spacing.xs},
  variantSelected:{borderRadius:radius.large,backgroundColor:'rgba(255,255,255,0.2)',borderWidth:1,borderColor:material.selectedBorder},
  groupTabs:{flexDirection:'row',flexWrap:'wrap',gap:spacing.xs,paddingBottom:spacing.sm},
  groupTab:{minHeight:44,maxWidth:'100%',paddingHorizontal:spacing.md,paddingVertical:spacing.xs,alignItems:'center',justifyContent:'center',borderRadius:radius.pill,borderWidth:1,borderColor:material.border},
  groupTabActive:{backgroundColor:'rgba(255,255,255,0.22)',borderWidth:1,borderColor:material.selectedBorder,borderRadius:radius.pill},
  groupTabText:{fontSize:12,fontWeight:'600',color:material.secondary,textAlign:'center'},
  additionsList:{borderRadius:radius.medium,borderWidth:1,borderColor:material.border,backgroundColor:colors.borderOnDark,overflow:'hidden'},
  additionRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'flex-end',minHeight:52,paddingVertical:spacing.xs,paddingLeft:spacing.md,paddingRight:spacing.xs},
  additionDivider:{borderTopWidth:1,borderTopColor:material.border},
  additionRowSelected:{backgroundColor:'rgba(255,255,255,0.12)'},
  additionInfo:{flexBasis:120,flexGrow:1,flexShrink:1,justifyContent:'center',minHeight:44},
  additionName:{fontSize:14,fontWeight:'600',lineHeight:19,color:material.text},
  additionPrice:{fontSize:12,lineHeight:18,color:material.secondary},
  additionControls:{flexDirection:'row',alignItems:'center'},
  additionPlus:{width:28,height:28,borderRadius:14,justifyContent:'center',alignItems:'center',backgroundColor:'rgba(255,255,255,0.13)'},
  countButton:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  additionCount:{minWidth:14,fontSize:14,fontWeight:'600',color:material.text,textAlign:'center'},
  additionsSummary:{fontSize:12,lineHeight:18,color:material.faint,marginTop:spacing.sm},
  noteDone:{minHeight:44,paddingHorizontal:spacing.md,alignItems:'flex-end',justifyContent:'center'},
  comment:{borderTopWidth:1,borderTopColor:material.border},commentToggle:{minHeight:52,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},note:{minHeight:72,padding:spacing.md,color:material.text,fontSize:14,lineHeight:21,textAlignVertical:'top'},commentHint:{fontSize:12,lineHeight:18,color:material.faint,marginTop:spacing.sm},textAction:{minHeight:44,justifyContent:'center'},
  footer:{borderRadius:0,borderWidth:0,borderTopWidth:1,paddingTop:spacing.md,paddingHorizontal:spacing.lg},actionRow:{flexDirection:'row',gap:spacing.sm,alignItems:'center'},quantity:{flexDirection:'row',alignItems:'center',borderRadius:radius.pill,height:54},quantityValue:{fontSize:15,fontWeight:'600',minWidth:18,textAlign:'center',color:material.text},
  stackedActions:{flexDirection:'column'},stackedAddButton:{flex:0,width:'100%'},
  addButton:{minHeight:54,flex:1,minWidth:0,borderRadius:radius.pill,overflow:'hidden',alignItems:'center',justifyContent:'center',paddingHorizontal:spacing.md,paddingVertical:spacing.sm},addButtonText:{...typography.cardTitle,fontSize:15,fontWeight:'700',color:material.ink,textAlign:'center'},dimmed:{opacity:.4},
});
