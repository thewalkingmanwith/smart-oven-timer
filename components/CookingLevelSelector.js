import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTranslation } from '../locales/i18n';
import { androidTextFix, isAndroid, isVeryCompactHeight, moderateScale, scale, verticalScale } from '../design/responsive';

const levels = ['low', 'medium', 'high'];
const blurProps = isAndroid ? { experimentalBlurMethod: 'dimezisBlurView' } : {};
const CONTAINER_RADIUS = scale(24);
const HIGHLIGHT_RADIUS = scale(20);
const INNER_PADDING = scale(isVeryCompactHeight ? 5 : 4);

export default function CookingLevelSelector({ selectedLevel, onSelect, disabled = false }) {
  const { t } = useTranslation();
  const selectedIndex = Math.max(levels.indexOf(selectedLevel), 0);

  return (
    <View style={[styles.containerWrap, disabled && styles.disabledContainer]}>
      <View style={styles.container}>
        <BlurView intensity={22} tint="light" style={styles.wrapper} {...blurProps}>
          <View pointerEvents="none" style={styles.innerGlow} />

          {levels.map((level) => {
            const isSelected = level === selectedLevel;

            return (
              <TouchableOpacity
                key={level}
                disabled={disabled}
                onPress={() => onSelect(level)}
                activeOpacity={disabled ? 1 : 0.9}
                style={styles.touchTarget}
              >
                <View style={styles.labelWrap}>
                  <Text style={[styles.optionText, isSelected && styles.selectedText, disabled && styles.disabledText]}>
                    {t(`levels.${level}`)}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}

          <View
            pointerEvents="none"
            style={[
              styles.selectionHighlight,
              {
                left: `${selectedIndex * 33.3333}%`,
              },
            ]}
          >
            <View style={styles.selectionPill} />
          </View>
        </BlurView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  containerWrap: {
    width: '100%',
    marginTop: verticalScale(isVeryCompactHeight ? 3 : isAndroid ? 4 : 3),
    marginBottom: verticalScale(isVeryCompactHeight ? 4 : isAndroid ? 4 : 3),
    shadowColor: '#8c7d74',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 7,
    elevation: 1,
    borderRadius: CONTAINER_RADIUS,
  },
  container: {
    width: '100%',
    borderRadius: CONTAINER_RADIUS,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.48)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  disabledContainer: {
    opacity: 0.5,
  },
  wrapper: {
    flexDirection: 'row',
    borderRadius: CONTAINER_RADIUS,
    padding: INNER_PADDING,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
    position: 'relative',
  },
  innerGlow: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: CONTAINER_RADIUS,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  selectionHighlight: {
    position: 'absolute',
    top: INNER_PADDING,
    bottom: INNER_PADDING,
    width: '33.3333%',
    paddingHorizontal: scale(2),
    zIndex: -1,
  },
  selectionPill: {
    flex: 1,
    borderRadius: HIGHLIGHT_RADIUS,
    backgroundColor: 'rgba(68,66,64,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.36)',
    shadowColor: '#4f4b48',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  touchTarget: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: verticalScale(isVeryCompactHeight ? 30 : 31),
    position: 'relative',
    zIndex: 2,
  },
  labelWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: scale(6),
    paddingVertical: verticalScale(isVeryCompactHeight ? 5 : 6),
    position: 'relative',
    zIndex: 2,
  },
  optionText: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(isVeryCompactHeight ? 12 : 13, 0.42),
    fontWeight: '600',
    color: '#938f8b',
  },
  selectedText: {
    color: '#fffdf9',
    fontWeight: '800',
  },
  disabledText: {
    color: '#918c89',
  },
});
