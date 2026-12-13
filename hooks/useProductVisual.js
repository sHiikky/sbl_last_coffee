import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { toByteArray } from 'base64-js';
import UPNG from 'upng-js';
import { derivePhotoPalette } from '../lib/photoPalette';
import { productPhotoSource } from '../lib/productPhotoSource';
import { getProductVisual } from '../lib/productVisuals';

const SAMPLE_SIZE = 96;
const CACHE_LIMIT = 48;
const palettes = new Map();

function readWebPixels(source) {
  const uri = typeof source === 'number' ? Asset.fromModule(source).uri : source;
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.crossOrigin = 'anonymous';
    image.onerror = () => reject(new Error('Cannot read product photo'));
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const scale = SAMPLE_SIZE / Math.max(image.naturalWidth, image.naturalHeight);
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(ctx.getImageData(0, 0, canvas.width, canvas.height));
      } catch (error) {
        reject(error);
      }
    };
    image.src = uri;
  });
}

async function readNativePixels(source) {
  const image = await Image.loadAsync(source, { maxWidth: SAMPLE_SIZE, maxHeight: SAMPLE_SIZE });
  let context;
  let smallImage;
  let sample;
  try {
    context = ImageManipulator.manipulate(image, { maxWidth: SAMPLE_SIZE, maxHeight: SAMPLE_SIZE });
    smallImage = await context.renderAsync();
    sample = await smallImage.saveAsync({ format: SaveFormat.PNG, base64: true });
    const png = UPNG.decode(toByteArray(sample.base64).buffer);
    return { width: png.width, data: new Uint8Array(UPNG.toRGBA8(png)[0]) };
  } finally {
    smallImage?.release();
    context?.release();
    image.release();
    if (sample?.uri) {
      try {
        new File(sample.uri).delete();
      } catch {
        // A temporary cache file can also be reclaimed by the OS.
      }
    }
  }
}

function loadPalette(source) {
  if (!palettes.has(source)) {
    const readPixels = Platform.OS === 'web' ? readWebPixels : readNativePixels;
    const request = readPixels(source).then(({ data, width }) => derivePhotoPalette(data, { width }));
    palettes.set(source, request);
    if (palettes.size > CACHE_LIMIT) palettes.delete(palettes.keys().next().value);
    request.catch(() => {
      if (palettes.get(source) === request) palettes.delete(source);
    });
  }
  return palettes.get(source);
}

export default function useProductVisual(product, frame) {
  const initialVisual = getProductVisual(product);
  // Match ProductSheetPhoto: the special latte mask uses the original URL.
  const photo = initialVisual.cutout && frame.fit === 'contain' ? product.image : productPhotoSource(product.image);
  const source = typeof photo === 'object' && photo !== null ? photo.uri : photo;
  const [sample, setSample] = useState(null);

  useEffect(() => {
    if (!source) return;
    let active = true;
    loadPalette(source).then(palette => {
      if (active) setSample({ source, palette });
    }, () => {});
    return () => { active = false; };
  }, [source]);

  // A previous photo's result cannot tint a newly selected variant.
  return sample && sample.source === source ? getProductVisual(product, sample.palette) : initialVisual;
}
