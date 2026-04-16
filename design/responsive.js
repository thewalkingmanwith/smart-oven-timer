import { Dimensions, PixelRatio, Platform, StatusBar } from 'react-native';

const BASE_WIDTH = 390;
const BASE_HEIGHT = 844;
const isAndroid = Platform.OS === 'android';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const windowDimensions = Dimensions.get('window');
const screenDimensions = Dimensions.get('screen');
const shortSide = Math.min(windowDimensions.width, windowDimensions.height);
const longSide = Math.max(windowDimensions.width, windowDimensions.height);
const screenShortSide = Math.min(screenDimensions.width, screenDimensions.height);
const screenLongSide = Math.max(screenDimensions.width, screenDimensions.height);
const rawAndroidBottomInset = isAndroid
  ? Math.max(screenLongSide - longSide - (StatusBar.currentHeight || 0), screenShortSide - shortSide, 0)
  : 0;

const widthRatio = isAndroid ? clamp(shortSide / BASE_WIDTH, 0.82, 1.08) : 1;
const heightRatio = isAndroid ? clamp(longSide / BASE_HEIGHT, 0.84, 1.08) : 1;

const round = (value) => PixelRatio.roundToNearestPixel(value);

export { isAndroid };
export const screenWidth = shortSide;
export const screenHeight = longSide;
export const androidStatusBarInset = isAndroid ? StatusBar.currentHeight || 0 : 0;
export const androidBottomInset = isAndroid ? round(clamp(rawAndroidBottomInset || longSide * 0.03, 24, 40)) : 0;
export const androidUsableHeight = isAndroid ? longSide - androidStatusBarInset - androidBottomInset : longSide;
export const androidTextFix = isAndroid ? { includeFontPadding: false, textAlignVertical: 'center' } : null;
export const isCompactHeight = androidUsableHeight < 760;
export const isVeryCompactHeight = androidUsableHeight < 700;

export const scale = (size) => round(size * widthRatio);
export const verticalScale = (size) => round(size * heightRatio);
export const moderateScale = (size, factor = 0.5) => round(size + (scale(size) - size) * factor);
export const clampSize = (value, min, max) => round(clamp(value, min, max));
