import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FoodIcon } from './FoodSelector';
import { getLocalizedFoodName, useTranslation } from '../locales/i18n';
import { isCompactHeight, isVeryCompactHeight } from '../design/responsive';

const SIZE = isVeryCompactHeight ? 176 : isCompactHeight ? 196 : 224;
const STROKE_WIDTH = isVeryCompactHeight ? 11 : isCompactHeight ? 12 : 15;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CENTER = SIZE / 2;
const OUTER_RING_RADIUS = RADIUS + (isVeryCompactHeight ? 8 : 10);
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const RING_SEGMENT_COUNT = 240;
const INNER_CIRCLE_SIZE = SIZE - (isVeryCompactHeight ? 38 : 46);
const TIMER_FILL_SIZE = SIZE - (isVeryCompactHeight ? 34 : 24);
const TIMER_FILL_CENTER = TIMER_FILL_SIZE / 2;
const TIMER_FILL_RADIUS = TIMER_FILL_CENTER - (isVeryCompactHeight ? 14 : 12);
const COLOR_STOPS = [
  { progress: 0, color: '#184c9f' },
  { progress: 0.09, color: '#2867c9' },
  { progress: 0.18, color: '#7ccfff' },
  { progress: 0.28, color: '#d8f4ff' },
  { progress: 0.4, color: '#b4db8c' },
  { progress: 0.5, color: '#ffd54a' },
  { progress: 0.64, color: '#ff9f2d' },
  { progress: 0.76, color: '#f06c24' },
  { progress: 0.88, color: '#ea5630' },
  { progress: 0.96, color: '#df3f28' },
  { progress: 1, color: '#b5281f' },
];

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const hexToRgb = (hex) => {
  const normalized = hex.replace('#', '');
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
};

const rgbToHex = ({ r, g, b }) =>
  `#${[r, g, b]
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')}`;

const blendColor = (start, end, amount) => {
  const from = hexToRgb(start);
  const to = hexToRgb(end);

  return rgbToHex({
    r: from.r + (to.r - from.r) * amount,
    g: from.g + (to.g - from.g) * amount,
    b: from.b + (to.b - from.b) * amount,
  });
};

const getRingColorAtProgress = (progress) => {
  const normalized = clamp(progress, 0, 1);

  for (let index = 0; index < COLOR_STOPS.length - 1; index += 1) {
    const current = COLOR_STOPS[index];
    const next = COLOR_STOPS[index + 1];

    if (normalized <= next.progress) {
      const span = next.progress - current.progress || 1;
      const amount = (normalized - current.progress) / span;
      return blendColor(current.color, next.color, amount);
    }
  }

  return COLOR_STOPS[COLOR_STOPS.length - 1].color;
};

const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

function polarToCartesian(cx, cy, r, angle) {
  const rad = (angle * Math.PI) / 180;

  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSector(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const angleDelta = Math.abs(endAngle - startAngle);
  const largeArcFlag = angleDelta <= 180 ? '0' : '1';
  const sweepFlag = '0';

  return ['M', cx, cy, 'L', start.x, start.y, 'A', r, r, 0, largeArcFlag, sweepFlag, end.x, end.y, 'Z'].join(' ');
}

function TimerFill({ progress, isComplete, color }) {
  const safeProgress = clamp(progress, 0, 1);
  const startAngle = -90;
  const endAngle = startAngle - safeProgress * 360;
  const fillPath = describeSector(TIMER_FILL_CENTER, TIMER_FILL_CENTER, TIMER_FILL_RADIUS, startAngle, endAngle);

  if (safeProgress <= 0) {
    return null;
  }

  if (safeProgress >= 0.9999 || isComplete) {
    return (
      <Svg width={TIMER_FILL_SIZE} height={TIMER_FILL_SIZE} style={styles.timerFill}>
        <Circle
          cx={TIMER_FILL_CENTER}
          cy={TIMER_FILL_CENTER}
          r={TIMER_FILL_RADIUS}
          fill={color}
          fillOpacity={0.58}
        />
      </Svg>
    );
  }

  return (
    <Svg width={TIMER_FILL_SIZE} height={TIMER_FILL_SIZE} style={styles.timerFill}>
      <Path d={fillPath} fill={color} fillOpacity={0.58} />
    </Svg>
  );
}

const buildRingSegments = (isComplete) => {
  const segmentLength = CIRCUMFERENCE / RING_SEGMENT_COUNT + 0.9;

  return Array.from({ length: RING_SEGMENT_COUNT }, (_, index) => {
    const clockwiseProgress = index / RING_SEGMENT_COUNT;
    const counterClockwiseProgress = clockwiseProgress === 0 ? 0 : 1 - clockwiseProgress;

    return {
      key: `segment-${index}`,
      color: isComplete ? '#e44226' : getRingColorAtProgress(counterClockwiseProgress),
      offset: -(index * CIRCUMFERENCE) / RING_SEGMENT_COUNT,
      length: segmentLength,
    };
  });
};

export default function TimerCircle({
  remainingSeconds,
  totalSeconds,
  isComplete,
  statusText,
  selectedFood,
  secondTrayFood,
  isSecondTrayPhase,
}) {
  const { t } = useTranslation();
  const progress =
    totalSeconds > 0 ? clamp(1 - remainingSeconds / totalSeconds, 0, 1) : 0;
  const elapsedProgress = isComplete ? 1 : progress;

  const ringSegments = useMemo(() => buildRingSegments(isComplete), [isComplete]);

  const markerAngle = -Math.PI / 2 - elapsedProgress * Math.PI * 2;
  const markerX = CENTER + Math.cos(markerAngle) * RADIUS - 9;
  const markerY = CENTER + Math.sin(markerAngle) * RADIUS - 9;
  const markerColor = isComplete ? '#e44226' : getRingColorAtProgress(elapsedProgress);
  const primaryCenterFood = isSecondTrayPhase && secondTrayFood ? secondTrayFood : selectedFood;
  const secondaryCenterFood = isSecondTrayPhase && secondTrayFood ? selectedFood : secondTrayFood;
  const centerFoodLabel = primaryCenterFood || selectedFood;

  return (
    <View style={styles.wrapper}>
      <View style={styles.knob}>
        <View style={styles.knobStem} />
        <View style={styles.knobTop} />
      </View>

      <View style={styles.circleShell}>
        <Svg width={SIZE} height={SIZE} style={styles.svg}>
          <Circle cx={CENTER} cy={CENTER} r={OUTER_RING_RADIUS} stroke="#ebe3de" strokeWidth={1.6} fill="none" />
          <Circle cx={CENTER} cy={CENTER} r={OUTER_RING_RADIUS - 4} stroke="#f9f6f3" strokeWidth={1} fill="none" />
          <Circle cx={CENTER} cy={CENTER} r={RADIUS} stroke="#ddd7d3" strokeWidth={STROKE_WIDTH} fill="none" />

          {ringSegments.map((segment) => (
            <Circle
              key={`${segment.key}-glow`}
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              stroke={segment.color}
              strokeWidth={STROKE_WIDTH + 6}
              strokeOpacity={isComplete ? 0.16 : 0.11}
              strokeLinecap="butt"
              strokeDasharray={`${segment.length} ${CIRCUMFERENCE}`}
              strokeDashoffset={segment.offset}
              fill="none"
              rotation="-90"
              origin={`${CENTER}, ${CENTER}`}
            />
          ))}

          {ringSegments.map((segment) => (
            <Circle
              key={segment.key}
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              stroke={segment.color}
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="butt"
              strokeDasharray={`${segment.length} ${CIRCUMFERENCE}`}
              strokeDashoffset={segment.offset}
              fill="none"
              rotation="-90"
              origin={`${CENTER}, ${CENTER}`}
            />
          ))}

          {Array.from({ length: 60 }).map((_, index) => {
            const isMinuteTick = index % 5 === 0;
            const distanceFromTop = Math.min(index, 60 - index);
            const isTopAccent = distanceFromTop <= 2;
            const angle = (index / 60) * Math.PI * 2 - Math.PI / 2;
            const inner = RADIUS - (isMinuteTick ? 5 : 4);
            const outer = RADIUS - (isMinuteTick ? 17 : 11);

            return (
              <Line
                key={`tick-${index}`}
                x1={CENTER + Math.cos(angle) * inner}
                y1={CENTER + Math.sin(angle) * inner}
                x2={CENTER + Math.cos(angle) * outer}
                y2={CENTER + Math.sin(angle) * outer}
                stroke={
                  isTopAccent
                    ? isMinuteTick
                      ? '#cfc3bc'
                      : '#ddd2cc'
                    : isMinuteTick
                      ? '#ddd4ce'
                      : '#e8e0db'
                }
                strokeWidth={isTopAccent ? (isMinuteTick ? 2.35 : 1.3) : isMinuteTick ? 2.1 : 1.1}
                strokeLinecap="round"
              />
            );
          })}
        </Svg>

        <View
          style={[
            styles.progressMarker,
            {
              left: markerX,
              top: markerY,
              backgroundColor: markerColor,
              shadowColor: markerColor,
            },
          ]}
        >
          <View style={styles.progressMarkerCore} />
        </View>

        <View style={[styles.innerCircle, isComplete && styles.completeInnerCircle]}>
          <TimerFill progress={elapsedProgress} isComplete={isComplete} color={markerColor} />

          {isComplete ? (
            <View style={styles.completeBadge}>
              <MaterialCommunityIcons name="check" size={20} color="#fffdf9" />
            </View>
          ) : null}

          <View style={styles.centerContent}>
            <Text style={styles.timeText}>{formatTime(remainingSeconds)}</Text>
            {primaryCenterFood ? (
              <View style={styles.foodDisplay}>
                {secondaryCenterFood ? (
                  <View style={styles.dualFoodRow}>
                    <View style={styles.foodColumn}>
                      <View style={styles.foodIconWrap}>
                        <FoodIcon
                          name={primaryCenterFood}
                          color={isComplete ? '#df5c1f' : '#8a837d'}
                          size={42}
                          strokeBoost={0.15}
                        />
                      </View>
                      <Text style={styles.foodName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
                        {getLocalizedFoodName(primaryCenterFood)}
                      </Text>
                    </View>
                    <Text style={styles.plusText}>+</Text>
                    <View style={styles.foodColumn}>
                      <View style={styles.foodIconWrap}>
                        <FoodIcon
                          name={secondaryCenterFood}
                          color={isComplete ? '#df5c1f' : '#9d9690'}
                          size={42}
                          strokeBoost={0.15}
                        />
                      </View>
                      <Text style={styles.foodName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
                        {getLocalizedFoodName(secondaryCenterFood)}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.singleFoodWrap}>
                    <View style={styles.foodIconWrap}>
                      <FoodIcon
                        name={primaryCenterFood}
                        color={isComplete ? '#df5c1f' : '#8a837d'}
                        size={58}
                        strokeBoost={0.2}
                      />
                    </View>
                    <Text style={styles.foodName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                      {getLocalizedFoodName(centerFoodLabel)}
                    </Text>
                  </View>
                )}
              </View>
            ) : null}
            <Text style={styles.caption}>{isComplete ? t('oven.cookingComplete') : statusText}</Text>
          </View>

          {!isComplete ? (
            <MaterialCommunityIcons name="chevron-down" size={28} color="#ed4a22" style={styles.chevron} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    marginTop: 0,
    marginBottom: isVeryCompactHeight ? 4 : 6,
  },
  knob: {
    alignItems: 'center',
    marginBottom: isVeryCompactHeight ? -4 : -7,
    zIndex: 2,
  },
  knobStem: {
    width: isVeryCompactHeight ? 8 : 9,
    height: isVeryCompactHeight ? 10 : 12,
    borderRadius: 6,
    backgroundColor: '#d33a1f',
  },
  knobTop: {
    width: isVeryCompactHeight ? 24 : 30,
    height: isVeryCompactHeight ? 10 : 13,
    borderRadius: 4,
    backgroundColor: '#ef4b23',
    shadowColor: '#c83b1e',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 4,
  },
  circleShell: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: SIZE / 2,
    backgroundColor: 'rgba(252,250,248,0.86)',
    shadowColor: '#8b786e',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  svg: {
    position: 'absolute',
  },
  progressMarker: {
    position: 'absolute',
    width: isVeryCompactHeight ? 13 : 16,
    height: isVeryCompactHeight ? 13 : 16,
    borderRadius: isVeryCompactHeight ? 6.5 : 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fffdf9',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  progressMarkerCore: {
    width: isVeryCompactHeight ? 4 : 5,
    height: isVeryCompactHeight ? 4 : 5,
    borderRadius: isVeryCompactHeight ? 2 : 2.5,
    backgroundColor: '#fffdf9',
  },
  innerCircle: {
    width: INNER_CIRCLE_SIZE,
    height: INNER_CIRCLE_SIZE,
    borderRadius: INNER_CIRCLE_SIZE / 2,
    backgroundColor: 'rgba(255,250,247,0.92)',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.76)',
    shadowColor: '#ffffff',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.65,
    shadowRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeInnerCircle: {
    borderColor: '#f2d5cd',
  },
  centerContent: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: isVeryCompactHeight ? 6 : isCompactHeight ? 8 : 10,
    paddingBottom: isVeryCompactHeight ? 10 : isCompactHeight ? 12 : 14,
    paddingHorizontal: isVeryCompactHeight ? 10 : 14,
  },
  timerFill: {
    position: 'absolute',
  },
  completeBadge: {
    position: 'absolute',
    top: isVeryCompactHeight ? 14 : 22,
    width: isVeryCompactHeight ? 24 : 30,
    height: isVeryCompactHeight ? 24 : 30,
    borderRadius: isVeryCompactHeight ? 12 : 15,
    backgroundColor: '#e44226',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#e44226',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  timeText: {
    fontSize: isVeryCompactHeight ? 28 : isCompactHeight ? 32 : 38,
    lineHeight: isVeryCompactHeight ? 30 : isCompactHeight ? 34 : 40,
    fontWeight: '700',
    color: '#3f403f',
    letterSpacing: -1.8,
  },
  caption: {
    marginTop: isVeryCompactHeight ? 4 : 6,
    fontSize: isVeryCompactHeight ? 10 : 11,
    lineHeight: isVeryCompactHeight ? 11 : 13,
    color: '#8c8580',
    textAlign: 'center',
    letterSpacing: 0.2,
    maxWidth: isVeryCompactHeight ? 120 : 138,
  },
  foodDisplay: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: isVeryCompactHeight ? 1 : 4,
    marginBottom: 0,
    minHeight: isVeryCompactHeight ? 52 : isCompactHeight ? 58 : 62,
    width: '100%',
  },
  singleFoodWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dualFoodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    gap: isVeryCompactHeight ? 4 : 6,
  },
  foodColumn: {
    width: isVeryCompactHeight ? 46 : 56,
    alignItems: 'center',
  },
  foodIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: isVeryCompactHeight ? 34 : 42,
    minHeight: isVeryCompactHeight ? 34 : 42,
  },
  plusText: {
    marginTop: 0,
    fontSize: isVeryCompactHeight ? 14 : 18,
    lineHeight: isVeryCompactHeight ? 16 : 20,
    fontWeight: '700',
    color: '#8b847d',
    textAlign: 'center',
  },
  foodName: {
    marginTop: isVeryCompactHeight ? 1 : 3,
    fontSize: isVeryCompactHeight ? 8 : 9,
    lineHeight: isVeryCompactHeight ? 9 : 11,
    fontWeight: '700',
    color: '#6e6761',
    textAlign: 'center',
    letterSpacing: 0.1,
    maxWidth: isVeryCompactHeight ? 46 : 56,
  },
  chevron: {
    position: 'absolute',
    top: isVeryCompactHeight ? -2 : 2,
  },
});
