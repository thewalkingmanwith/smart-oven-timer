import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from '../locales/i18n';
import { androidTextFix, isAndroid, isCompactHeight, isVeryCompactHeight, moderateScale, scale, verticalScale } from '../design/responsive';

function PrimaryButton({ label, icon, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.touchable}>
      <LinearGradient
        colors={['#ff6230', '#ff9a22', '#ffc64d']}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 1, y: 0.9 }}
        style={styles.primaryButton}
      >
        <MaterialCommunityIcons name={icon} size={scale(24)} color="#fffefc" />
        <Text style={styles.primaryText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {label}
        </Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

function SecondaryButton({ label, icon, onPress, kind }) {
  const isRestart = kind === 'restart';

  return (
    <TouchableOpacity activeOpacity={0.88} onPress={onPress} style={styles.secondaryTouchable}>
      <LinearGradient
        colors={isRestart ? ['#fff9f5', '#ffe8d9', '#ffd9c2'] : ['#ffffff', '#faf6f2', '#f0ebe7']}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 1, y: 0.95 }}
        style={[styles.secondaryButton, isRestart && styles.restartButton]}
      >
        <MaterialCommunityIcons name={icon} size={scale(22)} color={isRestart ? '#d75d25' : '#4e4b48'} />
        <Text
          style={[styles.secondaryText, isRestart && styles.restartText]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.76}
        >
          {label}
        </Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

export default function StartButton({ isRunning, isPaused, onStart, onPause, onRestart }) {
  const { t } = useTranslation();

  if (isRunning) {
    return (
      <View style={styles.controlsRow}>
        <SecondaryButton label={t('buttons.pause')} icon="pause" onPress={onPause} />
        <SecondaryButton label={t('buttons.restart')} icon="restart" onPress={onRestart} kind="restart" />
      </View>
    );
  }

  return (
    <PrimaryButton
      label={isPaused ? t('buttons.resume') : t('buttons.start')}
      icon={isPaused ? 'play-pause' : 'play'}
      onPress={onStart}
    />
  );
}

const styles = StyleSheet.create({
  touchable: {
    width: '100%',
    marginTop: verticalScale(isVeryCompactHeight ? 5 : isCompactHeight ? 8 : isAndroid ? 14 : 12),
    marginBottom: verticalScale(isVeryCompactHeight ? 2 : isCompactHeight ? 4 : 6),
  },
  primaryButton: {
    width: '100%',
    minHeight: verticalScale(isVeryCompactHeight ? 40 : isCompactHeight ? 44 : isAndroid ? 48 : 50),
    borderRadius: scale(28),
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: scale(7),
    paddingHorizontal: scale(18),
    paddingVertical: verticalScale(isVeryCompactHeight ? 5 : isCompactHeight ? 7 : isAndroid ? 9 : 10),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    shadowColor: '#ef7b22',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 6,
  },
  primaryText: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(isVeryCompactHeight ? 18 : isCompactHeight ? 21 : 24, 0.38),
    lineHeight: moderateScale(isVeryCompactHeight ? 21 : isCompactHeight ? 25 : 28, 0.38),
    fontWeight: '800',
    color: '#fffefc',
    letterSpacing: 0.5,
  },
  controlsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: scale(12),
    marginTop: verticalScale(isVeryCompactHeight ? 5 : isCompactHeight ? 8 : isAndroid ? 14 : 12),
    marginBottom: verticalScale(isVeryCompactHeight ? 2 : isCompactHeight ? 4 : 6),
  },
  secondaryTouchable: {
    flex: 1,
  },
  secondaryButton: {
    minHeight: verticalScale(isVeryCompactHeight ? 38 : isCompactHeight ? 42 : 46),
    borderRadius: scale(28),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: scale(8),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(isVeryCompactHeight ? 4 : isCompactHeight ? 6 : 8),
    shadowColor: '#9b887c',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 4,
  },
  restartButton: {
    borderColor: 'rgba(255,228,214,0.9)',
  },
  secondaryText: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(isVeryCompactHeight ? 12 : isCompactHeight ? 14 : 16, 0.45),
    fontWeight: '700',
    color: '#4e4b48',
    letterSpacing: 0.3,
  },
  restartText: {
    color: '#d75d25',
  },
});
