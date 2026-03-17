import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTranslation } from '../locales/i18n';

const levels = ['low', 'medium', 'high'];

export default function CookingLevelSelector({ selectedLevel, onSelect, disabled = false }) {
  const { t } = useTranslation();

  return (
    <View style={[styles.container, disabled && styles.disabledContainer]}>
      <BlurView intensity={22} tint="light" style={styles.wrapper}>
        <View pointerEvents="none" style={styles.innerGlow} />
        {levels.map((level) => {
          const isSelected = level === selectedLevel;
          return (
            <TouchableOpacity
              key={level}
              disabled={disabled}
              onPress={() => onSelect(level)}
              activeOpacity={disabled ? 1 : 0.9}
              style={[styles.option, isSelected && styles.selectedOption, disabled && styles.disabledOption]}
            >
              <Text style={[styles.optionText, isSelected && styles.selectedText, disabled && styles.disabledText]}>
                {t(`levels.${level}`)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 24,
    overflow: 'hidden',
    marginTop: 6,
    marginBottom: 6,
    shadowColor: '#8c7d74',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.48)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  disabledContainer: {
    opacity: 0.5,
  },
  wrapper: {
    flexDirection: 'row',
    borderRadius: 24,
    padding: 4,
    backgroundColor: 'rgba(255,255,255,0.26)',
  },
  innerGlow: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 24,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  option: {
    flex: 1,
    borderRadius: 20,
    paddingVertical: 8,
    alignItems: 'center',
  },
  selectedOption: {
    backgroundColor: 'rgba(68,66,64,0.92)',
  },
  disabledOption: {
    shadowOpacity: 0,
    elevation: 0,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8f8b88',
  },
  selectedText: {
    color: '#fff8f3',
  },
  disabledText: {
    color: '#918c89',
  },
});
