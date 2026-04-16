import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { FoodIcon } from './FoodSelector';
import { getLocalizedFoodName, t, useTranslation } from '../locales/i18n';
import { androidTextFix, isAndroid, isVeryCompactHeight, moderateScale, scale, verticalScale } from '../design/responsive';

const blurProps = isAndroid ? { experimentalBlurMethod: 'dimezisBlurView' } : {};

const formatTemperatureByUnit = (temperatureCelsius, temperatureUnit) => {
  if (temperatureUnit === 'fahrenheit') {
    return {
      value: Math.round((temperatureCelsius * 9) / 5 + 32),
      unitLabel: '\u00B0F',
    };
  }

  return {
    value: temperatureCelsius,
    unitLabel: '\u00B0C',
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

const formatSecondTrayStatus = ({ option, seconds, status }) => {
  if (status === 'added') {
    return t('tray.added');
  }

  if (status === 'removed') {
    return t('tray.removed');
  }

  if (!Number.isFinite(seconds) || seconds <= 0) {
    return option?.strategy === 'remove-early' ? t('tray.removeNow') : t('tray.addNow');
  }

  const remainingMinutes = Math.ceil(seconds / 60);
  return option?.strategy === 'remove-early'
    ? t('tray.removeInMinutes', { minutes: remainingMinutes })
    : t('tray.addInMinutes', { minutes: remainingMinutes });
};

function GlassCard({ children, style }) {
  return (
    <View style={[styles.glassCardShellWrap, style]}>
      <View style={styles.glassCardShell}>
        <BlurView intensity={22} tint="light" style={styles.glassCard} {...blurProps}>
          <View pointerEvents="none" style={styles.innerGlow} />
          {children}
        </BlurView>
      </View>
    </View>
  );
}

function SecondTraySummary({ option, secondTrayCountdownSeconds, secondTrayStatus }) {
  if (!option) {
    return null;
  }
  const countdownLabel = formatSecondTrayStatus({
    option,
    seconds: secondTrayCountdownSeconds,
    status: secondTrayStatus,
  });
  const isConfirmed = secondTrayStatus === 'added' || secondTrayStatus === 'removed';
  const strategyLabel =
    option.strategy === 'remove-early' ? t('tray.removeEarlyStrategy') : t('tray.addLaterStrategy');

  return (
    <View style={styles.pairSummary}>
      <View style={styles.pairIconWrap}>
        <FoodIcon name={option.food} color={isConfirmed ? '#5e9b54' : '#f18728'} />
      </View>
      <View style={styles.pairSummaryText}>
        <Text style={styles.pairFood} numberOfLines={1}>
          {getLocalizedFoodName(option.food)}
        </Text>
        <Text style={styles.pairStrategy}>{strategyLabel}</Text>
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
              <MaterialCommunityIcons name="fire" size={scale(22)} color="#e4522a" />
              {item.hasBottom ? <View style={[styles.heatRail, styles.bottomRail]} /> : null}
            </View>
          ) : null}
          {item.hasFan ? (
            <View style={styles.fanIconWrap}>
              <MaterialCommunityIcons name="fan" size={scale(22)} color="#2f2d2b" />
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
      <View style={styles.pairSummaryText}>
        <Text style={styles.pairFood} numberOfLines={1}>
          {getLocalizedFoodName(foodName)}
        </Text>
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

  const handleTrayClose = () => {
    setIsTrayPickerVisible(false);
  };

  const handleTrayOptionSelect = (option) => {
    if (isLocked) {
      return;
    }

    onSecondTraySelect(option);
    setIsTrayPickerVisible(false);
  };

  return (
    <View style={styles.container}>
      {selectedSecondTrayFood ? (
        <View style={styles.infoInlineWrap}>
          <GlassCard style={styles.infoCardShell}>
            <View style={styles.infoCard}>
              <View style={styles.infoTopRow}>
                <View style={styles.infoLeading}>
                  <View style={styles.infoFoodIcon}>
                    <FoodIcon name={selectedSecondTrayFood.food} color="#d9732f" />
                  </View>
                  <View style={styles.infoFoodTextWrap}>
                    <Text style={styles.infoTitle}>{getLocalizedFoodName(selectedSecondTrayFood.food)}</Text>
                    <Text style={styles.infoStrategy}>
                      {selectedSecondTrayFood.strategy === 'remove-early' ? t('tray.removeEarlyStrategy') : t('tray.addLaterStrategy')}
                    </Text>
                  </View>
                </View>
                <View style={styles.infoActionBadge}>
                  <MaterialCommunityIcons
                    name={selectedSecondTrayFood.strategy === 'remove-early' ? 'tray-remove' : 'tray-arrow-down'}
                    size={scale(17)}
                    color="#d9732f"
                  />
                </View>
              </View>
              <Text style={styles.infoCaption}>
                {selectedSecondTrayFood.strategy === 'remove-early' ? t('tray.removeSchedule') : t('tray.addSchedule')}
              </Text>
              <Text style={styles.infoValue}>
                {formatSecondTrayStatus({
                  option: selectedSecondTrayFood,
                  seconds: secondTrayCountdownSeconds,
                  status: secondTrayStatus,
                })}
              </Text>
            </View>
          </GlassCard>
        </View>
      ) : null}

      <View style={isLocked && styles.lockedContainer}>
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
            <View style={styles.addTrayButtonShell}>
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
                  size={scale(16)}
                  color={hasCompatibleFoods ? '#df6f24' : 'rgba(143,135,129,0.42)'}
                />
                <Text style={[styles.addTrayText, hasCompatibleFoods ? styles.addTrayTextActive : styles.addTrayTextInactive]}>
                  {showTrayOptions ? t('oven.removeSecondTray') : t('oven.addSecondTray')}
                </Text>
              </TouchableOpacity>
            </View>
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
      </View>

      {isComplete ? <Text style={styles.completeText}>{t('oven.cookingComplete')}</Text> : null}

      <Modal visible={showTrayOptions} transparent animationType="fade" onRequestClose={handleTrayClose}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity activeOpacity={1} style={styles.modalBackdrop} onPress={handleTrayClose} />
          <View style={styles.modalCardWrap}>
            <GlassCard style={styles.modalCard}>
              <View style={styles.trayPicker}>
                <Text style={styles.modalTitle}>{t('oven.cookTogether')}</Text>
                <Text style={styles.modalSubtitle}>{t('oven.trayAction')}</Text>
                <View style={styles.trayOptionsRow}>
                  {pairWith.map((option) => (
                    <TouchableOpacity
                      key={option.id || `${option.food}-${option.strategy}`}
                      activeOpacity={isLocked ? 1 : 0.9}
                      disabled={isLocked}
                      onPress={() => handleTrayOptionSelect(option)}
                      style={[styles.trayOption, styles.modalTrayOption, isLocked && styles.lockedAction]}
                    >
                      <FoodIcon name={option.food} color="#8d8a88" />
                      <Text style={styles.trayOptionLabel}>{getLocalizedFoodName(option.food)}</Text>
                      <Text style={styles.trayOptionHint}>
                        {option.strategy === 'remove-early' ? t('tray.removeEarlyStrategy') : t('tray.addLaterStrategy')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </GlassCard>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    paddingTop: verticalScale(isVeryCompactHeight ? 3 : isAndroid ? 2 : 2),
    paddingBottom: verticalScale(isVeryCompactHeight ? 0 : 2),
  },
  lockedContainer: {
    width: '100%',
    opacity: 0.56,
  },
  row: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: scale(7),
    marginBottom: verticalScale(isVeryCompactHeight ? 4 : isAndroid ? 4 : 4),
  },
  glassCardShellWrap: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
    borderRadius: scale(22),
  },
  glassCardShell: {
    overflow: 'hidden',
    borderRadius: scale(22),
    borderWidth: 1,
    borderColor: 'rgba(227,219,212,0.95)',
    backgroundColor: 'rgba(255,252,249,0.96)',
  },
  glassCard: {
    backgroundColor: 'rgba(255,252,249,0.94)',
  },
  innerGlow: {
    ...StyleSheet.absoluteFillObject,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
    backgroundColor: 'transparent',
  },
  metricWrap: {
    flex: 1,
  },
  metric: {
    minHeight: verticalScale(isVeryCompactHeight ? 42 : 52),
    paddingVertical: verticalScale(isVeryCompactHeight ? 5 : 7),
    paddingHorizontal: scale(isVeryCompactHeight ? 11 : 14),
    justifyContent: 'center',
  },
  label: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(11, 0.4),
    textTransform: 'uppercase',
    letterSpacing: 1,
    color: '#8d8884',
  },
  value: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(isVeryCompactHeight ? 15 : 18, 0.42),
    fontWeight: '700',
    color: '#353433',
  },
  modeLabel: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(12, 0.4),
    color: '#9a938e',
    letterSpacing: 1,
    textTransform: 'uppercase',
    textAlign: 'center',
    alignSelf: 'center',
    marginTop: verticalScale(isVeryCompactHeight ? 2 : isAndroid ? 2 : 1),
    marginBottom: verticalScale(isVeryCompactHeight ? 3 : isAndroid ? 3 : 2),
  },
  modePanelWrap: {
    width: '100%',
    borderRadius: scale(26),
    alignSelf: 'center',
  },
  modePanel: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: scale(isVeryCompactHeight ? 4 : 5),
    paddingVertical: verticalScale(isVeryCompactHeight ? 2 : 4),
    paddingHorizontal: scale(isVeryCompactHeight ? 8 : 10),
  },
  modeItem: {
    minWidth: scale(isVeryCompactHeight ? 38 : 44),
    alignItems: 'center',
  },
  modeIconShellWrap: {
    borderRadius: scale(16),
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  modeIconShell: {
    minWidth: scale(isVeryCompactHeight ? 38 : 44),
    minHeight: verticalScale(isVeryCompactHeight ? 22 : 30),
    borderRadius: scale(16),
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: scale(isVeryCompactHeight ? 4 : 7),
    paddingHorizontal: scale(isVeryCompactHeight ? 6 : 10),
  },
  heatIconWrap: {
    width: scale(22),
    height: verticalScale(22),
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
    width: scale(16),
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
    ...(androidTextFix || {}),
    marginTop: verticalScale(6),
    fontSize: moderateScale(16, 0.45),
    fontWeight: '700',
    color: '#df5c1f',
  },
  pairSection: {
    width: '100%',
    marginTop: verticalScale(isVeryCompactHeight ? 3 : isAndroid ? 4 : 4),
    alignItems: 'center',
    paddingBottom: 0,
  },
  addTrayButtonShell: {
    width: '100%',
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 0,
    paddingVertical: 0,
  },
  addTrayButton: {
    width: scale(isVeryCompactHeight ? 164 : 176),
    minHeight: verticalScale(isVeryCompactHeight ? 30 : 34),
    paddingHorizontal: scale(18),
    paddingVertical: verticalScale(isVeryCompactHeight ? 5 : 6),
    borderRadius: scale(19),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(6),
    borderWidth: 1,
  },
  addTrayButtonActive: {
    backgroundColor: 'rgba(255,250,246,0.98)',
    borderColor: 'rgba(233,224,217,0.92)',
  },
  addTrayButtonInactive: {
    backgroundColor: 'rgba(255,250,246,0.7)',
    borderColor: 'rgba(233,224,217,0.64)',
  },
  addTrayText: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(isVeryCompactHeight ? 11 : 13, 0.4),
    lineHeight: moderateScale(isVeryCompactHeight ? 14 : 17, 0.4),
    fontWeight: '700',
    textAlign: 'center',
    includeFontPadding: false,
  },
  addTrayTextActive: {
    color: '#df6f24',
  },
  addTrayTextInactive: {
    color: 'rgba(143,135,129,0.7)',
  },
  lockedAction: {
    shadowOpacity: 0,
    elevation: 0,
  },
  trayPickerWrap: {
    width: '100%',
    borderRadius: scale(22),
    marginTop: verticalScale(isVeryCompactHeight ? 7 : isAndroid ? 8 : 6),
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(24),
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(76, 32, 17, 0.38)',
  },
  modalCardWrap: {
    width: '100%',
    maxWidth: scale(340),
  },
  modalCard: {
    width: '100%',
    borderRadius: scale(28),
  },
  trayPicker: {
    paddingVertical: verticalScale(isVeryCompactHeight ? 12 : 16),
    paddingHorizontal: scale(14),
    alignItems: 'center',
  },
  modalTitle: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(18, 0.42),
    fontWeight: '800',
    color: '#433e3a',
    textAlign: 'center',
  },
  modalSubtitle: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(4),
    marginBottom: verticalScale(10),
    fontSize: moderateScale(10, 0.35),
    color: '#9a938e',
    letterSpacing: 1,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  pairHeader: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(10, 0.4),
    color: '#9a938e',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: verticalScale(isVeryCompactHeight ? 3 : 5),
  },
  trayOptionsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: scale(isVeryCompactHeight ? 4 : 6),
  },
  trayOption: {
    width: scale(isVeryCompactHeight ? 68 : 78),
    minHeight: verticalScale(isVeryCompactHeight ? 48 : 58),
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(isVeryCompactHeight ? 3 : 5),
    paddingHorizontal: scale(6),
    borderRadius: scale(18),
    borderWidth: 1,
    borderColor: 'transparent',
  },
  modalTrayOption: {
    width: scale(92),
    minHeight: verticalScale(76),
    backgroundColor: 'rgba(255,252,249,0.84)',
    borderColor: 'rgba(234,225,218,0.9)',
  },
  selectedTrayOption: {
    backgroundColor: 'rgba(255,245,238,0.92)',
    borderColor: 'rgba(255,255,255,0.56)',
  },
  trayOptionLabel: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(isVeryCompactHeight ? 1 : 3),
    fontSize: moderateScale(isVeryCompactHeight ? 9 : 10, 0.35),
    lineHeight: moderateScale(isVeryCompactHeight ? 10 : 12, 0.35),
    textAlign: 'center',
    color: '#8d8a88',
    fontWeight: '600',
    paddingHorizontal: scale(2),
  },
  trayOptionHint: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(2),
    fontSize: moderateScale(isVeryCompactHeight ? 8 : 9, 0.35),
    lineHeight: moderateScale(isVeryCompactHeight ? 9 : 10, 0.35),
    textAlign: 'center',
    color: '#c16d2b',
    fontWeight: '700',
    paddingHorizontal: scale(2),
  },
  selectedTrayOptionLabel: {
    color: '#e87514',
  },
  selectedTrayResult: {
    width: '100%',
    marginTop: verticalScale(isVeryCompactHeight ? 3 : 4),
    alignItems: 'center',
  },
  infoInlineWrap: {
    width: '100%',
    marginTop: verticalScale(isVeryCompactHeight ? 3 : 4),
    alignItems: 'center',
  },
  infoCardShell: {
    width: '100%',
    maxWidth: scale(316),
    borderRadius: scale(24),
  },
  infoCard: {
    paddingHorizontal: scale(isVeryCompactHeight ? 14 : 16),
    paddingVertical: verticalScale(isVeryCompactHeight ? 12 : 13),
    minHeight: verticalScale(isVeryCompactHeight ? 72 : 80),
    justifyContent: 'center',
    backgroundColor: '#fffaf6',
  },
  infoTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(10),
  },
  infoLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: scale(10),
  },
  infoFoodIcon: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(17),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff0e5',
  },
  infoFoodTextWrap: {
    flex: 1,
  },
  infoTitle: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(isVeryCompactHeight ? 14 : 16, 0.42),
    lineHeight: moderateScale(isVeryCompactHeight ? 17 : 20, 0.42),
    fontWeight: '800',
    color: '#382f2a',
  },
  infoStrategy: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(2),
    fontSize: moderateScale(isVeryCompactHeight ? 8.5 : 9.5, 0.36),
    lineHeight: moderateScale(isVeryCompactHeight ? 11 : 13, 0.36),
    color: '#8d8179',
    fontWeight: '600',
  },
  infoActionBadge: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(15),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff0e5',
  },
  infoCaption: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(10),
    fontSize: moderateScale(isVeryCompactHeight ? 8.5 : 9.5, 0.36),
    color: '#8f8781',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  infoValue: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(3),
    fontSize: moderateScale(isVeryCompactHeight ? 14 : 16, 0.42),
    lineHeight: moderateScale(isVeryCompactHeight ? 18 : 22, 0.42),
    fontWeight: '900',
    color: '#df6f24',
    letterSpacing: 0.2,
  },
  infoHint: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(8),
    fontSize: moderateScale(isVeryCompactHeight ? 8 : 9, 0.34),
    color: '#b48d77',
    textTransform: 'uppercase',
  },
  pairSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(isVeryCompactHeight ? 1 : 2),
    paddingHorizontal: scale(6),
    gap: scale(isVeryCompactHeight ? 5 : 6),
    maxWidth: '100%',
  },
  pairIconWrap: {
    width: scale(isVeryCompactHeight ? 26 : 30),
    height: scale(isVeryCompactHeight ? 26 : 30),
    borderRadius: scale(isVeryCompactHeight ? 13 : 15),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,245,238,0.82)',
  },
  pairIconWrapDone: {
    backgroundColor: 'rgba(237,247,232,0.94)',
  },
  pairSummaryText: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    flex: 1,
  },
  pairFood: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(isVeryCompactHeight ? 12 : 13, 0.42),
    fontWeight: '700',
    color: '#403c39',
    textAlign: 'center',
  },
  pairStrategy: {
    ...(androidTextFix || {}),
    marginTop: 0,
    fontSize: moderateScale(isVeryCompactHeight ? 8 : 8.5, 0.38),
    color: '#9b938d',
  },
  pairDelay: {
    ...(androidTextFix || {}),
    marginTop: 0,
    fontSize: moderateScale(isVeryCompactHeight ? 11 : 12, 0.4),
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
