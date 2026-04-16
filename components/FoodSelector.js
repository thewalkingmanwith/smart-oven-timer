import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { getLocalizedFoodName } from '../locales/i18n';
import { isAndroid, isCompactHeight, isVeryCompactHeight } from '../design/responsive';

const ICON_SIZE = isVeryCompactHeight ? 30 : isCompactHeight ? 33 : 36;
const STROKE = 2.2;
const SELECTED_STROKE = 2.7;
const blurProps = isAndroid ? { experimentalBlurMethod: 'dimezisBlurView' } : {};
function IconBase({ children, size = ICON_SIZE }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      {children}
    </Svg>
  );
}

function PizzaIcon({ color, strokeWidth, size }) {
  return (
    <IconBase size={size}>
      <Path d="M8.5 21.2 14.8 8.5c.2-.4.7-.6 1.1-.4l6.5 3.1c.5.2.6.8.3 1.2l-8.1 10.3c-.3.4-.9.4-1.2 0L8.8 22c-.3-.2-.4-.5-.3-.8Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="14.2" cy="14.2" r="0.9" stroke={color} strokeWidth={strokeWidth} />
      <Circle cx="18" cy="12.5" r="0.9" stroke={color} strokeWidth={strokeWidth} />
      <Path d="M11.1 19.6h6.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </IconBase>
  );
}

function ChickenIcon({ color, strokeWidth, size }) {
  return (
    <IconBase size={size}>
      <Path d="M13.1 11.2c1.3-1.6 3.7-2.1 5.6-1 2 1.1 3 3.6 2.3 5.7-.7 2.2-3 3.8-5.4 3.8-1.6 0-3-.6-4.1-1.7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M11.7 18.2 9.9 20c-.5.5-1.3.5-1.8 0l-.5-.5c-.5-.5-.5-1.3 0-1.8l1.8-1.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M17.2 13.2c.7.2 1.3.7 1.6 1.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </IconBase>
  );
}

function SalmonIcon({ color, strokeWidth, size }) {
  return (
    <IconBase size={size}>
      <Path d="M8.2 15c1.8-3.1 4.8-5.1 8-5.1 2.5 0 4.4 1 5.7 2.7-.9.6-1.6 1.5-1.9 2.4.3 1 .9 1.8 1.9 2.4-1.3 1.7-3.2 2.7-5.7 2.7-3.2 0-6.2-2-8-5.1Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8.2 15H5.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="17.9" cy="13.7" r="0.7" fill={color} />
      <Path d="M12.3 13.2c1.1.3 2.1.9 2.9 1.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </IconBase>
  );
}

function PotatoIcon({ color, strokeWidth = STROKE, size }) {
  return (
    <IconBase size={size}>
      <Path
        d="M21.8 9.4c1.8 1.3 2.9 3.5 2.7 5.8-.2 2.1-1.4 4.2-3.2 5.7-1.8 1.6-4.3 2.5-6.7 2.4-2.4-.1-4.8-1.1-6.2-3-1.3-1.7-1.7-4-.9-6 .7-1.8 2.2-3.3 4-4.3 1.1-.6 2.3-.9 3.4-.9.8 0 1.6.1 2.3-.2 1.6-.4 3.4-.1 4.6.5Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M11.3 13.3c.4-.4 1-.5 1.4-.1" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M17.3 18.6c.3-.4.8-.6 1.2-.3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M18.8 13.2c.4-.3.9-.3 1.2.1" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </IconBase>
  );
}

function CakeIcon({ color, strokeWidth = STROKE, size }) {
  return (
    <IconBase size={size}>
      <Path d="M9.2 19.8h11.6c.5 0 .9-.4.9-.9v-3.5H8.3v3.5c0 .5.4.9.9.9Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8.9 15.4c1-.9 2-.9 3 0 .9.9 1.9.9 2.9 0 .9-.9 1.9-.9 2.9 0 .9.9 1.9.9 2.9 0 .8-.8 1.7-.9 2.6-.3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M15 12.2V9.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M14.1 9.3c.2-.7.7-1.2 1.4-1.4.1.7-.2 1.4-.8 1.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </IconBase>
  );
}

function SteakIcon({ color, strokeWidth = STROKE, size }) {
  return (
    <IconBase size={size}>
      <Path d="M20.7 8.6c2 1 3.4 3 3.5 5.2.1 2.3-1 4.5-2.8 6-1.7 1.5-4 2.3-6.3 2.2-2.1-.1-4.3-1-5.6-2.8-1.3-1.7-1.5-4.2-.6-6.1 1-2.1 3.1-3.7 5.5-4.4 2.1-.6 4.5-.7 6.3-.1Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M13.3 13.3c1.4-.9 3.3-.5 4.2.9.8 1.3.6 3-.5 4.1" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M17.9 11.6c.6.1 1.1.4 1.5.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </IconBase>
  );
}

function WingsIcon({ color, strokeWidth = STROKE, size }) {
  return (
    <IconBase size={size}>
      <Path d="M8.8 16.8c-1.2-1.3-1.4-3.4-.4-4.9 1-1.5 3-2.2 4.7-1.6 1 .3 1.9 1 2.7 1.7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M21.2 16.8c1.2-1.3 1.4-3.4.4-4.9-1-1.5-3-2.2-4.7-1.6-1 .3-1.9 1-2.7 1.7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12.2 18c.8 1.4 2.7 1.8 4.1 1 1.4-.8 1.8-2.7 1-4.1" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M14.8 14.7c.7.1 1.3.4 1.8.9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </IconBase>
  );
}

function VegetablesIcon({ color, strokeWidth = STROKE, size }) {
  return (
    <IconBase size={size}>
      <Path d="M15 21.8v-8.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M15 13.7c-.2-2.5 1.2-4.9 3.5-6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M15 13.7c.2-2.5-1.2-4.9-3.5-6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M15 13.7c2.4-.8 5-.1 6.7 1.7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M15 13.7c-2.4-.8-5-.1-6.7 1.7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M15 18.2v1.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </IconBase>
  );
}

function BreadIcon({ color, strokeWidth = STROKE, size }) {
  return (
    <IconBase size={size}>
      <Path
        d="M8.5 20.5h13c1.4 0 2.5-1.1 2.5-2.5v-3.6c0-2.8-2.2-5-5-5-.8 0-1.5.2-2.2.5-.8-1-2-1.5-3.3-1.5-2.4 0-4.4 1.8-4.7 4.2-.2 0-.3 0-.5 0-1.5 0-2.8 1.3-2.8 2.8V18c0 1.4 1.1 2.5 2.5 2.5Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M11.2 12.8c.5-.3 1.1-.5 1.7-.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </IconBase>
  );
}

function LasagnaIcon({ color, strokeWidth = STROKE, size }) {
  return (
    <IconBase size={size}>
      <Rect x="8" y="10" width="14" height="10" rx="2.5" stroke={color} strokeWidth={strokeWidth} />
      <Path d="M10.5 13h9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M10.5 16h9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M12 11.2h6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </IconBase>
  );
}

function ShrimpIcon({ color, strokeWidth = STROKE, size }) {
  return (
    <IconBase size={size}>
      <Path
        d="M20.9 10.1c-1.5-1.5-4-2.1-6.2-1.3-2.2.8-3.8 2.8-4 5.1-.3 2.6 1.2 5.2 3.6 6.4 2.2 1.1 5 .8 6.9-.8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M20.2 10.4c1.1 1.7 1 4-.2 5.6-1.1 1.5-3.1 2.4-5 2.1" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M20.8 8.4 23 7.3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M13.6 18c.6.2 1.3.2 1.9 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </IconBase>
  );
}

export function FoodIcon({ name, color, selected = false, size = ICON_SIZE, strokeBoost = 0 }) {
  const strokeWidth = selected ? SELECTED_STROKE : STROKE;
  const effectiveStrokeWidth = strokeWidth + strokeBoost;

  if (name === 'Pizza') return <PizzaIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;
  if (name === 'Chicken') return <ChickenIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;
  if (name === 'Salmon') return <SalmonIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;
  if (name === 'Potatoes') return <PotatoIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;
  if (name === 'Cake') return <CakeIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;
  if (name === 'Steak') return <SteakIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;
  if (name === 'Chicken Wings') return <WingsIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;
  if (name === 'Vegetables') return <VegetablesIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;
  if (name === 'Bread') return <BreadIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;
  if (name === 'Lasagna') return <LasagnaIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;
  if (name === 'Shrimp') return <ShrimpIcon color={color} strokeWidth={effectiveStrokeWidth} size={size} />;

  return <IconBase size={size}><Circle cx="15" cy="15" r="8" stroke={color} strokeWidth={effectiveStrokeWidth} /></IconBase>;
}

function FoodOption({ food, isSelected, onSelect, disabled }) {
  const iconColor = isSelected ? '#ff8d12' : '#8d8a88';
  const label = getLocalizedFoodName(food.name);

  return (
    <TouchableOpacity
      activeOpacity={disabled ? 1 : 0.9}
      disabled={disabled}
      onPress={() => onSelect(food.name)}
      style={styles.touchTarget}
    >
      <View style={[styles.itemFrame, isSelected ? styles.selectedItemFrame : styles.unselectedItemFrame]}>
        <View style={[styles.item, isSelected && styles.selectedItem, disabled && styles.disabledItem]}>
          <View style={styles.iconWrap}>
            <FoodIcon name={food.name} color={iconColor} selected={isSelected} />
          </View>
          <Text style={[styles.label, isSelected && styles.selectedLabel, disabled && styles.disabledLabel]} numberOfLines={2}>
            {label}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function FoodSelector({ foods, selectedFood, onSelect, disabled = false }) {
  return (
    <View style={[styles.containerWrap, disabled && styles.disabledContainer]}>
      <View style={styles.container}>
        <BlurView intensity={24} tint="light" style={styles.glass} {...blurProps}>
          <View pointerEvents="none" style={styles.innerGlow} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {foods.map((food) => (
              <FoodOption
                key={food.name}
                food={food}
                isSelected={food.name === selectedFood}
                onSelect={onSelect}
                disabled={disabled}
              />
            ))}
          </ScrollView>
        </BlurView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  containerWrap: {
    width: '100%',
    shadowColor: '#927f73',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 3,
    borderRadius: 28,
  },
  container: {
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  disabledContainer: {
    opacity: 0.48,
  },
  glass: {
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  innerGlow: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.38)',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingVertical: isVeryCompactHeight ? 7 : 9,
    gap: 6,
  },
  touchTarget: {
    width: isVeryCompactHeight ? 64 : 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemFrame: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedItemFrame: {
    transform: [{ scale: 1.03 }],
    opacity: 1,
  },
  unselectedItemFrame: {
    transform: [{ scale: 0.96 }],
    opacity: 0.84,
  },
  item: {
    width: isVeryCompactHeight ? 64 : 72,
    minHeight: isVeryCompactHeight ? 56 : 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: isVeryCompactHeight ? 6 : 7,
    paddingHorizontal: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  selectedItem: {
    backgroundColor: 'rgba(255,245,238,0.92)',
    borderColor: 'rgba(255,255,255,0.52)',
    shadowColor: '#ef8a34',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 1,
  },
  disabledItem: {
    shadowOpacity: 0,
    elevation: 0,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#a09086',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  label: {
    marginTop: isVeryCompactHeight ? 1 : 2,
    fontSize: isVeryCompactHeight ? 8.5 : 9,
    lineHeight: isVeryCompactHeight ? 10 : 11,
    textAlign: 'center',
    color: '#8d8a88',
    fontWeight: '600',
    paddingHorizontal: 2,
  },
  selectedLabel: {
    color: '#e87514',
  },
  disabledLabel: {
    color: '#918c89',
  },
});
