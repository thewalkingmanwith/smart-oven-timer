import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from '../locales/i18n';

function PrimaryButton({ label, icon, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.touchable}>
      <LinearGradient
        colors={['#ff6230', '#ff9a22', '#ffc64d']}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 1, y: 0.9 }}
        style={styles.primaryButton}
      >
        <MaterialCommunityIcons name={icon} size={24} color="#fffefc" />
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
        <MaterialCommunityIcons name={icon} size={22} color={isRestart ? '#d75d25' : '#4e4b48'} />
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
    marginTop: 8,
    marginBottom: 2,
  },
  primaryButton: {
    height: 54,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    shadowColor: '#ef7b22',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 8,
  },
  primaryText: {
    fontSize: 26,
    lineHeight: 30,
    fontWeight: '800',
    color: '#fffefc',
    letterSpacing: 0.5,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    marginBottom: 2,
  },
  secondaryTouchable: {
    flex: 1,
  },
  secondaryButton: {
    height: 50,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    shadowColor: '#9b887c',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 5,
  },
  restartButton: {
    borderColor: 'rgba(255,228,214,0.9)',
  },
  secondaryText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#4e4b48',
    letterSpacing: 0.3,
  },
  restartText: {
    color: '#d75d25',
  },
});
