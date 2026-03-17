import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { FoodIcon } from './FoodSelector';
import { getLocalizedFoodName, t, useTranslation } from '../locales/i18n';

const formatTemperatureByUnit = (temperatureCelsius, temperatureUnit) => {
  if (temperatureUnit === 'fahrenheit') {
    return {
      value: Math.round((temperatureCelsius * 9) / 5 + 32),
      unitLabel: '°F',
    };
  }

  return {
    value: temperatureCelsius,
    unitLabel: '°C',
  };
};

const getModeItems = (mode) => {
  const normalizedMode = typeof mode === 'string' ? mode.toLowerCase() : '';
  const hasFan = normalizedMode.includes('fan');
  const hasTop = normalizedMode === 'top' || normalizedMode === 'grill' || normalizedMode.includes('top');
  const hasBottom = normalizedMode === 'bottom' || normalizedMode.includes('bottom');

  return [
    {
      key: normalizedMode || 'mode',
      hasTop,
      hasBottom,
      hasFan,
    },
  ];
};

const formatSecondTrayStatus = ({ seconds, status }) => {
  if (status === 'added') {
    return t('tray.added');
  }

  if (!Number.isFinite(seconds) || seconds <= 0) {
    return t('tray.addNow');
  }

  const remainingMinutes = Math.ceil(seconds / 60);
  return t('tray.addInMinutes', { minutes: remainingMinutes });
};

function GlassCard({ children, style }) {
  return (
    <View style={[styles.glassCardShell, style]}>
      <BlurView intensity={22} tint="light" style={styles.glassCard}>
        <View pointerEvents="none" style={styles.innerGlow} />
        {children}
      </BlurView>
    </View>
  );
}

function SecondTraySummary({ option, secondTrayCountdownSeconds, secondTrayStatus }) {
  if (!option) {
    return null;
  }
  const countdownLabel = formatSecondTrayStatus({
    seconds: secondTrayCountdownSeconds,
    status: secondTrayStatus,
  });
  const isConfirmed = secondTrayStatus === 'added';

  return (
    <View style={styles.pairSummary}>
      <View style={styles.pairIconWrap}>
        <FoodIcon name={option.food} color={isConfirmed ? '#5e9b54' : '#f18728'} />
      </View>
      <View style={styles.pairInlineText}>
        <Text style={styles.pairFood} numberOfLines={1}>
          {getLocalizedFoodName(option.food)}
        </Text>
        <Text style={styles.pairBullet}>{'\u2022'}</Text>
        <Text style={styles.pairDelay} numberOfLines={1}>
          <Text style={[styles.pairDelayAccent, isConfirmed && styles.pairDelayAccentConfirmed]}>{countdownLabel}</Text>
        </Text>
      </View>
    </View>
  );
}

function ModeTile({ item }) {
  const showHeat = item.hasTop || item.hasBottom || !item.hasFan;

  return (
    <View style={styles.modeItem}>
      <GlassCard style={styles.modeIconShellWrap}>
        <View style={styles.modeIconShell}>
          {showHeat ? (
            <View style={styles.heatIconWrap}>
              {item.hasTop ? <View style={[styles.heatRail, styles.topRail]} /> : null}
              <MaterialCommunityIcons name="fire" size={22} color="#e4522a" />
              {item.hasBottom ? <View style={[styles.heatRail, styles.bottomRail]} /> : null}
            </View>
          ) : null}
          {item.hasFan ? (
            <View style={styles.fanIconWrap}>
              <MaterialCommunityIcons name="fan" size={22} color="#2f2d2b" />
            </View>
          ) : null}
        </View>
      </GlassCard>
    </View>
  );
}

function CompletionSummary({ foodName }) {
  if (!foodName) {
    return null;
  }

  return (
    <View style={styles.pairSummary}>
      <View style={[styles.pairIconWrap, styles.pairIconWrapDone]}>
        <FoodIcon name={foodName} color="#5e9b54" />
      </View>
      <View style={styles.pairInlineText}>
        <Text style={styles.pairFood} numberOfLines={1}>
          {getLocalizedFoodName(foodName)}
        </Text>
        <Text style={styles.pairBullet}>{'\u2022'}</Text>
        <Text style={styles.pairDelay} numberOfLines={1}>
          <Text style={[styles.pairDelayAccent, styles.pairDelayAccentConfirmed]}>DONE</Text>
        </Text>
      </View>
    </View>
  );
}

export default function OvenSettings({
  settings,
  temperatureUnit = 'celsius',
  foodName,
  isComplete,
  isLocked = false,
  selectedSecondTrayFood,
  onSecondTraySelect,
  secondTrayCountdownSeconds,
  secondTrayStatus,
  showCompletionSummary,
}) {
  const { t } = useTranslation();
  const modeItems = getModeItems(settings.displayMode || settings.mode);
  const safeModeItems = Array.isArray(modeItems) ? modeItems : [];
  const pairWith = Array.isArray(settings.compatibleFoods) ? settings.compatibleFoods : [];
  const [isTrayPickerVisible, setIsTrayPickerVisible] = useState(false);
  const hasCompatibleFoods = pairWith.length > 0;
  const showTrayOptions = isTrayPickerVisible && hasCompatibleFoods && !selectedSecondTrayFood;
  const showTrayButton = !selectedSecondTrayFood;
  const formattedTemperature = formatTemperatureByUnit(settings.temperature, temperatureUnit);

  useEffect(() => {
    setIsTrayPickerVisible(false);
  }, [foodName, settings.time, settings.temperature, settings.mode, settings.displayMode, JSON.stringify(pairWith)]);

  const handleTrayToggle = () => {
    if (isLocked || !hasCompatibleFoods) {
      return;
    }

    setIsTrayPickerVisible((current) => !current);
  };

  const handleTrayOptionSelect = (option) => {
    if (isLocked) {
      return;
    }

    onSecondTraySelect(option);
    setIsTrayPickerVisible(false);
  };

  return (
    <View style={[styles.container, isLocked && styles.lockedContainer]}>
      <Text style={styles.foodTitle}>{getLocalizedFoodName(foodName)}</Text>
      <View style={styles.row}>
        <GlassCard style={styles.metricWrap}>
          <View style={styles.metric}>
            <Text style={styles.label}>{t('oven.temperature')}</Text>
            <Text style={styles.value}>
              {formattedTemperature.value}
              {formattedTemperature.unitLabel}
            </Text>
          </View>
        </GlassCard>
        <GlassCard style={styles.metricWrap}>
          <View style={styles.metric}>
            <Text style={styles.label}>{t('oven.time')}</Text>
            <Text style={styles.value}>
              {settings.time} {t('oven.minutesShort')}
            </Text>
          </View>
        </GlassCard>
      </View>

      <Text style={styles.modeLabel}>{t('oven.mode')}</Text>
      <GlassCard style={styles.modePanelWrap}>
        <View style={styles.modePanel}>
          {safeModeItems.map((item) => (
            <ModeTile key={item.key} item={item} />
          ))}
        </View>
      </GlassCard>
      <View style={styles.pairSection}>
        {showTrayButton ? (
          <TouchableOpacity
            activeOpacity={!isLocked && hasCompatibleFoods ? 0.9 : 1}
            disabled={isLocked || !hasCompatibleFoods}
            onPress={handleTrayToggle}
            style={[
              styles.addTrayButton,
              hasCompatibleFoods ? styles.addTrayButtonActive : styles.addTrayButtonInactive,
              isLocked && styles.lockedAction,
            ]}
          >
            <MaterialCommunityIcons
              name={hasCompatibleFoods && showTrayOptions ? 'minus' : 'plus'}
              size={16}
              color={hasCompatibleFoods ? '#df6f24' : 'rgba(143,135,129,0.42)'}
            />
            <Text style={[styles.addTrayText, hasCompatibleFoods ? styles.addTrayTextActive : styles.addTrayTextInactive]}>
              {showTrayOptions ? t('oven.removeSecondTray') : t('oven.addSecondTray')}
            </Text>
          </TouchableOpacity>
        ) : null}

        {showTrayOptions ? (
          <GlassCard style={styles.trayPickerWrap}>
            <View style={styles.trayPicker}>
              <Text style={styles.pairHeader}>{t('oven.cookTogether')}</Text>
              <View style={styles.trayOptionsRow}>
                {pairWith.map((option) => (
                  <TouchableOpacity
                    key={option.food}
                    activeOpacity={isLocked ? 1 : 0.9}
                    disabled={isLocked}
                    onPress={() => handleTrayOptionSelect(option)}
                    style={[styles.trayOption, isLocked && styles.lockedAction]}
                  >
                    <FoodIcon name={option.food} color="#8d8a88" />
                    <Text style={styles.trayOptionLabel}>{getLocalizedFoodName(option.food)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </GlassCard>
        ) : null}

        {selectedSecondTrayFood ? (
          <View style={styles.selectedTrayResult}>
            <SecondTraySummary
              option={selectedSecondTrayFood}
              secondTrayCountdownSeconds={secondTrayCountdownSeconds}
              secondTrayStatus={secondTrayStatus}
            />
          </View>
        ) : null}

        {showCompletionSummary ? (
          <View style={styles.selectedTrayResult}>
            <CompletionSummary foodName={foodName} />
          </View>
        ) : null}
      </View>

      {isComplete ? <Text style={styles.completeText}>{t('oven.cookingComplete')}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  lockedContainer: {
    opacity: 0.56,
  },
  foodTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4c4946',
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  row: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  glassCardShell: {
    overflow: 'hidden',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.54)',
    backgroundColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#9e8c82',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  glassCard: {
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  innerGlow: {
    ...StyleSheet.absoluteFillObject,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  metricWrap: {
    flex: 1,
  },
  metric: {
    paddingVertical: 12,
    paddingHorizontal: 15,
  },
  label: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1,
    color: '#8d8884',
    marginBottom: 4,
  },
  value: {
    fontSize: 20,
    fontWeight: '700',
    color: '#353433',
  },
  modeLabel: {
    fontSize: 12,
    color: '#9a938e',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 2,
    marginBottom: 4,
  },
  modePanelWrap: {
    width: '100%',
    borderRadius: 26,
  },
  modePanel: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  modeItem: {
    minWidth: 44,
    alignItems: 'center',
  },
  modeIconShellWrap: {
    borderRadius: 16,
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  modeIconShell: {
    minWidth: 44,
    height: 38,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
  },
  heatIconWrap: {
    width: 22,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  fanIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heatRail: {
    position: 'absolute',
    width: 16,
    height: 2,
    borderRadius: 999,
    backgroundColor: '#e4522a',
  },
  topRail: {
    top: 0,
  },
  bottomRail: {
    bottom: 0,
  },
  completeText: {
    marginTop: 6,
    fontSize: 16,
    fontWeight: '700',
    color: '#df5c1f',
  },
  pairSection: {
    width: '100%',
    marginTop: 8,
    alignItems: 'center',
  },
  addTrayButton: {
    minHeight: 34,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
  },
  addTrayButtonActive: {
    backgroundColor: 'rgba(255,255,255,0.62)',
    borderColor: 'rgba(255,255,255,0.72)',
  },
  addTrayButtonInactive: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.22)',
  },
  addTrayText: {
    fontSize: 13,
    fontWeight: '700',
  },
  addTrayTextActive: {
    color: '#df6f24',
  },
  addTrayTextInactive: {
    color: 'rgba(143,135,129,0.42)',
  },
  lockedAction: {
    shadowOpacity: 0,
    elevation: 0,
  },
  trayPickerWrap: {
    width: '100%',
    borderRadius: 22,
    marginTop: 6,
  },
  trayPicker: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  pairHeader: {
    fontSize: 10,
    color: '#9a938e',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  trayOptionsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  trayOption: {
    width: 74,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    paddingHorizontal: 5,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  selectedTrayOption: {
    backgroundColor: 'rgba(255,245,238,0.92)',
    borderColor: 'rgba(255,255,255,0.56)',
  },
  trayOptionLabel: {
    marginTop: 3,
    fontSize: 9,
    lineHeight: 11,
    textAlign: 'center',
    color: '#8d8a88',
    fontWeight: '600',
  },
  selectedTrayOptionLabel: {
    color: '#e87514',
  },
  selectedTrayResult: {
    width: '100%',
    marginTop: 6,
    alignItems: 'center',
  },
  pairSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 8,
  },
  pairIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,245,238,0.82)',
  },
  pairIconWrapDone: {
    backgroundColor: 'rgba(237,247,232,0.94)',
  },
  pairInlineText: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  pairFood: {
    fontSize: 15,
    fontWeight: '700',
    color: '#403c39',
    textAlign: 'left',
  },
  pairBullet: {
    fontSize: 12,
    color: '#8f8781',
  },
  pairDelay: {
    fontSize: 12,
    color: '#8f8781',
    textAlign: 'left',
  },
  pairDelayAccent: {
    color: '#df6f24',
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  pairDelayAccentConfirmed: {
    color: '#5e9b54',
  },
});
