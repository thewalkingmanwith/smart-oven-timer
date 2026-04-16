import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import TimerCircle from '../components/TimerCircle';
import FoodSelector from '../components/FoodSelector';
import CookingLevelSelector from '../components/CookingLevelSelector';
import OvenSettings from '../components/OvenSettings';
import StartButton from '../components/StartButton';
import SettingsScreen from './SettingsScreen';
import { cookingDatabase } from '../data/cookingDatabase';
import { getLocalizedFoodName, setLanguage, useTranslation } from '../locales/i18n';
import { DEFAULT_APP_SETTINGS, loadAppSettings, saveAppSettings } from '../storage/appSettings';
import {
  addNotificationReceivedListener,
  addNotificationResponseListener,
  addCookingAlertStoppedListener,
  cancelCookingNotifications,
  COOKING_NOTIFICATION_TYPES,
  getActiveCookingAlert,
  getLastNotificationResponse,
  getPersistentAlarmCapabilities,
  isAppActive,
  openPersistentAlarmAccessSettings,
  requestNotificationPermissions,
  scheduleCookingNotifications,
  stopActiveCookingAlert,
} from '../notifications/localNotifications';
import { syncLiveTimer as syncNativeLiveTimer, stopLiveTimer as stopNativeLiveTimer } from '../notifications/liveTimer';
import { LEGAL_VERSIONS } from '../legal/legalConfig';
import {
  androidBottomInset,
  androidTextFix,
  isAndroid,
  isCompactHeight,
  isVeryCompactHeight,
  moderateScale,
  scale,
  verticalScale,
} from '../design/responsive';

const warningSoundAsset = require('../assets/warning-alarm.wav');
const completeSoundAsset = require('../assets/complete-alarm.wav');
const usesNativePersistentAlerts = Platform.OS === 'android';
const TEST_ADVANCE_SECONDS = 3 * 60;

const getFoodNameFromKey = (foodKey) =>
  foodKey.replace(/([A-Z])/g, ' $1').replace(/^./, (char) => char.toUpperCase());

const getDatabaseKeyFromFoodName = (foodName) =>
  foodName
    ? foodName.charAt(0).toLowerCase() + foodName.slice(1).replace(/\s+(\w)/g, (_, letter) => letter.toUpperCase())
    : 'pizza';

const formatFoodName = (foodKey) =>
  String(foodKey || '')
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (char) => char.toUpperCase());

const getSecondTrayCountdownSeconds = ({ remainingSeconds, totalSeconds, eventAtSeconds }) => {
  if (!Number.isFinite(eventAtSeconds)) {
    return null;
  }

  return Math.max(0, remainingSeconds - (totalSeconds - eventAtSeconds));
};

export default function HomeScreen() {
  const { t } = useTranslation();
  const foods = useMemo(
    () =>
      Object.keys(cookingDatabase).map((key) => ({
        key,
        name: getFoodNameFromKey(key),
      })),
    []
  );
  const [selectedFood, setSelectedFood] = useState(foods[0]?.name || 'Pizza');
  const [selectedLevel, setSelectedLevel] = useState('low');
  const [isRunning, setIsRunning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [finalMinuteAlarmStarted, setFinalMinuteAlarmStarted] = useState(false);
  const [finalMinuteAlarmStopped, setFinalMinuteAlarmStopped] = useState(false);
  const [finalMinuteWarningShown, setFinalMinuteWarningShown] = useState(false);
  const [finalMinuteWarningDismissed, setFinalMinuteWarningDismissed] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [selectedSecondTrayFood, setSelectedSecondTrayFood] = useState(null);
  const [isSecondTrayPhase, setIsSecondTrayPhase] = useState(false);
  const [isSecondTrayAdded, setIsSecondTrayAdded] = useState(false);
  const [isSecondTrayRemoved, setIsSecondTrayRemoved] = useState(false);
  const [isSecondTrayAlertVisible, setIsSecondTrayAlertVisible] = useState(false);
  const [hasShownSecondTrayAlert, setHasShownSecondTrayAlert] = useState(false);
  const [isSecondTrayRemovalAlertVisible, setIsSecondTrayRemovalAlertVisible] = useState(false);
  const [hasShownSecondTrayRemovalAlert, setHasShownSecondTrayRemovalAlert] = useState(false);
  const [isCompletionAlertVisible, setIsCompletionAlertVisible] = useState(false);
  const [hasShownCompletionAlert, setHasShownCompletionAlert] = useState(false);
  const [isCompletionConfirmed, setIsCompletionConfirmed] = useState(false);
  const [isAlarmModePickerVisible, setIsAlarmModePickerVisible] = useState(false);
  const [pendingAlarmModeSelection, setPendingAlarmModeSelection] = useState(null);
  const [isSettingsVisible, setIsSettingsVisible] = useState(false);
  const [hasLoadedAppSettings, setHasLoadedAppSettings] = useState(false);
  const [appSettings, setAppSettings] = useState(DEFAULT_APP_SETTINGS);
  const [timerStartedAt, setTimerStartedAt] = useState(null);
  const [pausedAt, setPausedAt] = useState(null);
  const [accumulatedPausedMs, setAccumulatedPausedMs] = useState(0);
  const intervalRef = useRef(null);
  const warningSoundRef = useRef(null);
  const secondTrayAlarmRef = useRef(null);
  const completionAlarmRef = useRef(null);
  const lastNotificationResponseIdRef = useRef(null);
  const hasShownPersistentAlarmSetupRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  const isRunningRef = useRef(isRunning);
  const hasStartedRef = useRef(hasStarted);
  const isCompleteRef = useRef(isComplete);
  const appSettingsRef = useRef(appSettings);
  const timerStartedAtRef = useRef(timerStartedAt);
  const pausedAtRef = useRef(pausedAt);
  const accumulatedPausedMsRef = useRef(accumulatedPausedMs);
  const isSecondTrayPhaseRef = useRef(isSecondTrayPhase);
  const isSecondTrayAddedRef = useRef(isSecondTrayAdded);
  const isSecondTrayRemovedRef = useRef(isSecondTrayRemoved);
  const hasShownSecondTrayAlertRef = useRef(hasShownSecondTrayAlert);
  const hasShownSecondTrayRemovalAlertRef = useRef(hasShownSecondTrayRemovalAlert);
  const hasShownCompletionAlertRef = useRef(hasShownCompletionAlert);
  const finalMinuteWarningShownRef = useRef(finalMinuteWarningShown);
  const finalMinuteWarningDismissedRef = useRef(finalMinuteWarningDismissed);
  const secondTrayAddAtSecondsRef = useRef(null);
  const secondTrayRemoveAtSecondsRef = useRef(null);
  const totalSecondsRef = useRef(null);
  const selectedSecondTrayFoodRef = useRef(selectedSecondTrayFood);
  const useSystemClockAlarmsRef = useRef(false);
  const alarmModeResolverRef = useRef(null);
  const alarmModeCloseTimeoutRef = useRef(null);
  const databaseKey = getDatabaseKeyFromFoodName(selectedFood);
  const shouldUseNativePersistentAlerts = () =>
    usesNativePersistentAlerts && useSystemClockAlarmsRef.current;

  const selectedSettings = useMemo(() => {
    const foodData = cookingDatabase[databaseKey] || {};
    const levelData = foodData.temps?.[selectedLevel] || {};
    const mainTime = levelData.time ?? 0;
    const compatibleFoods = Object.entries(cookingDatabase)
      .filter(([foodKey]) => foodKey !== databaseKey)
      .map(([foodKey, candidateFoodData]) => {
        const candidateLevel = candidateFoodData?.temps?.[selectedLevel];

        if (!candidateLevel) {
          return null;
        }

        const candidateTime = candidateLevel.time ?? 0;
        const isCompatible =
          candidateLevel.mode === levelData.mode &&
          Math.abs((candidateLevel.temperature ?? 0) - (levelData.temperature ?? 0)) <= 15 &&
          Math.abs(candidateTime - mainTime) <= 10 &&
          candidateTime <= mainTime;

        if (!isCompatible) {
          return null;
        }

        const delay = Math.max(0, mainTime - candidateTime);
        const baseOption = {
          food: formatFoodName(foodKey),
          time: candidateTime,
        };

        if (delay === 0) {
          return [
            {
              ...baseOption,
              id: `${foodKey}-add-now`,
              strategy: 'add-later',
              delay,
              addAtSeconds: 0,
              removeAtSeconds: null,
            },
          ];
        }

        return [
          {
            ...baseOption,
            id: `${foodKey}-add-later`,
            strategy: 'add-later',
            delay,
            addAtSeconds: delay * 60,
            removeAtSeconds: null,
          },
          {
            ...baseOption,
            id: `${foodKey}-remove-early`,
            strategy: 'remove-early',
            delay,
            addAtSeconds: 0,
            removeAtSeconds: candidateTime * 60,
          },
        ];
      })
      .flat()
      .filter(Boolean);

    return {
      temperature: levelData.temperature ?? 0,
      time: levelData.time ?? 0,
      mode: levelData.mode ?? 'fan',
      displayMode: levelData.displayMode ?? levelData.mode ?? 'fan',
      compatibleFoods,
    };
  }, [databaseKey, selectedLevel]);

  const totalSeconds = selectedSettings.time * 60;
  const statusText = isComplete
    ? t('status.done')
    : isRunning
      ? t('status.cookingInProgress')
      : hasStarted
      ? t('status.paused')
      : t('status.readyToStart');
  const isPaused = hasStarted && !isRunning && !isComplete;
  const secondTrayAddAtSeconds = selectedSecondTrayFood?.addAtSeconds ?? null;
  const secondTrayRemoveAtSeconds = selectedSecondTrayFood?.removeAtSeconds ?? null;
  const secondTrayAddCountdownSeconds = selectedSecondTrayFood
    ? getSecondTrayCountdownSeconds({
        remainingSeconds,
        totalSeconds,
        eventAtSeconds: secondTrayAddAtSeconds,
      })
    : null;
  const secondTrayRemoveCountdownSeconds = selectedSecondTrayFood
    ? getSecondTrayCountdownSeconds({
        remainingSeconds,
        totalSeconds,
        eventAtSeconds: secondTrayRemoveAtSeconds,
      })
    : null;
  const secondTrayCountdownSeconds =
    selectedSecondTrayFood?.strategy === 'remove-early' ? secondTrayRemoveCountdownSeconds : secondTrayAddCountdownSeconds;
  const shouldShowSecondTrayCenterAlert = isSecondTrayAlertVisible && !isSecondTrayAdded;
  const shouldShowSecondTrayRemovalCenterAlert = isSecondTrayRemovalAlertVisible && !isSecondTrayRemoved;
  const shouldShowStopAlarmButton =
    (finalMinuteAlarmStarted || (finalMinuteWarningShown && !finalMinuteWarningDismissed)) && !isComplete;
  const secondTrayStatus =
    selectedSecondTrayFood?.strategy === 'remove-early'
      ? isSecondTrayRemoved
        ? 'removed'
        : 'waiting'
      : isSecondTrayAdded
        ? 'added'
        : 'waiting';
  const shouldShowCompletionAlert = isCompletionAlertVisible && !isCompletionConfirmed;
  const guidanceMessage = isCompletionConfirmed
    ? null
    : isComplete
    ? t('guidance.cookingComplete')
    : isSecondTrayRemovalAlertVisible
      ? t('guidance.removeSecondTray')
      : isSecondTrayPhase && selectedSecondTrayFood
      ? t('guidance.cookingBothTrays')
      : null;

  timerStartedAtRef.current = timerStartedAt;
  pausedAtRef.current = pausedAt;
  accumulatedPausedMsRef.current = accumulatedPausedMs;
  isSecondTrayPhaseRef.current = isSecondTrayPhase;
  isSecondTrayAddedRef.current = isSecondTrayAdded;
  isSecondTrayRemovedRef.current = isSecondTrayRemoved;
  hasShownSecondTrayAlertRef.current = hasShownSecondTrayAlert;
  hasShownSecondTrayRemovalAlertRef.current = hasShownSecondTrayRemovalAlert;
  hasShownCompletionAlertRef.current = hasShownCompletionAlert;
  isRunningRef.current = isRunning;
  hasStartedRef.current = hasStarted;
  isCompleteRef.current = isComplete;
  appSettingsRef.current = appSettings;
  finalMinuteWarningShownRef.current = finalMinuteWarningShown;
  finalMinuteWarningDismissedRef.current = finalMinuteWarningDismissed;
  secondTrayAddAtSecondsRef.current = secondTrayAddAtSeconds;
  secondTrayRemoveAtSecondsRef.current = secondTrayRemoveAtSeconds;
  totalSecondsRef.current = totalSeconds;
  selectedSecondTrayFoodRef.current = selectedSecondTrayFood;

  const getElapsedMs = (referenceTime = Date.now()) => {
    if (!timerStartedAtRef.current) {
      return 0;
    }

    const effectiveNow = pausedAtRef.current ?? referenceTime;
    return Math.max(0, effectiveNow - timerStartedAtRef.current - accumulatedPausedMsRef.current);
  };

  const deriveTimerSnapshot = (referenceTime = Date.now()) => {
    if (!timerStartedAtRef.current) {
      return {
        remainingSeconds: totalSecondsRef.current,
        isComplete: false,
        elapsedPrimarySeconds: 0,
      };
    }

    const elapsedSeconds = Math.floor(getElapsedMs(referenceTime) / 1000);

    return {
      remainingSeconds: Math.max(totalSecondsRef.current - elapsedSeconds, 0),
      isComplete: elapsedSeconds >= totalSecondsRef.current,
      elapsedPrimarySeconds: Math.min(elapsedSeconds, totalSecondsRef.current),
    };
  };

  const cleanupSound = async (soundRef) => {
    if (soundRef.current) {
      console.log('sound stopped');
      await soundRef.current.unloadAsync();
      soundRef.current = null;
    }
  };

  const loadSound = async (asset, ref, options = {}) => {
    await cleanupSound(ref);
    const { sound } = await Audio.Sound.createAsync(asset, {
      isLooping: options.isLooping ?? false,
    });
    ref.current = sound;
    console.log('sound file loaded');
    return sound;
  };

  const playSound = async (asset, ref, options = {}) => {
    try {
      const sound = await loadSound(asset, ref, options);
      await sound.playAsync();
    } catch (error) {
      console.warn('Unable to play sound', error);
    }
  };

  const playAlarm = async (asset, ref) => {
    if (!appSettings.alarmSound) {
      return;
    }

    try {
      await Promise.all([
        stopAlarm(warningSoundRef),
        stopAlarm(secondTrayAlarmRef),
        stopAlarm(completionAlarmRef),
      ]);

      let sound = ref.current;

      if (!sound) {
        sound = await loadSound(asset, ref, { isLooping: true });
      }

      await sound.setIsLoopingAsync(true);
      await sound.setPositionAsync(0);
      await sound.playAsync();
      console.log('sound playback started');
      console.log('FOREGROUND in-app alarm started');
    } catch (error) {
      console.warn('sound playback failed', error);
      console.warn('Unable to play alarm', error);
    }
  };

  const stopAlarm = async (soundRef) => {
    if (!soundRef.current) {
      return;
    }

    try {
      await soundRef.current.stopAsync();
      await soundRef.current.setPositionAsync(0);
      console.log('sound stopped');
    } catch (error) {
      console.warn('Unable to stop alarm', error);
    }
  };

  const stopWarningAlarm = async () => {
    await stopAlarm(warningSoundRef);
    setFinalMinuteAlarmStarted(false);
  };

  const stopSecondTrayAlarm = async () => {
    await stopAlarm(secondTrayAlarmRef);
  };

  const stopCompletionAlarm = async () => {
    await stopAlarm(completionAlarmRef);
  };

  const stopAllAlarms = async ({ includePersistent = true } = {}) => {
    await Promise.all([
      stopAlarm(warningSoundRef),
      stopAlarm(secondTrayAlarmRef),
      stopAlarm(completionAlarmRef),
    ]);
    if (shouldUseNativePersistentAlerts() && includePersistent) {
      await stopActiveCookingAlert().catch(() => {});
    }
    setFinalMinuteAlarmStarted(false);
    console.log('FOREGROUND in-app alarm stopped');
  };

  const clearScheduledDeviceAlerts = async () => {
    await cancelCookingNotifications();
    await stopActiveCookingAlert().catch(() => {});
  };

  const finalizeCompletedTimer = async () => {
    await clearScheduledDeviceAlerts();
    setRemainingSeconds(0);
    setIsRunning(false);
    setIsComplete(true);
    setHasShownCompletionAlert(true);
    setIsCompletionAlertVisible(true);
    setPausedAt(null);
    setIsSecondTrayPhase(false);
  };

  const rescheduleActiveCookingNotifications = async (nextRemainingSeconds) => {
    if (!isRunningRef.current) {
      return;
    }

    if (!Number.isFinite(nextRemainingSeconds) || nextRemainingSeconds <= 0) {
      await clearScheduledDeviceAlerts();
      return;
    }

    const shouldUseImmediateFinalMinuteWarning =
      appSettingsRef.current.oneMinuteWarning &&
      Number.isFinite(nextRemainingSeconds) &&
      nextRemainingSeconds <= 60 &&
      isAppActive();
    const secondTraySeconds =
      appSettingsRef.current.secondTrayReminder &&
      selectedSecondTrayFoodRef.current &&
      !isSecondTrayAddedRef.current
        ? getSecondTrayCountdownSeconds({
            remainingSeconds: nextRemainingSeconds,
            totalSeconds: totalSecondsRef.current,
            eventAtSeconds: secondTrayAddAtSecondsRef.current,
          })
        : null;
    const removeSecondTraySeconds =
      appSettingsRef.current.secondTrayReminder &&
      selectedSecondTrayFoodRef.current?.strategy === 'remove-early' &&
      isSecondTrayAddedRef.current &&
      !isSecondTrayRemovedRef.current
        ? getSecondTrayCountdownSeconds({
            remainingSeconds: nextRemainingSeconds,
            totalSeconds: totalSecondsRef.current,
            eventAtSeconds: secondTrayRemoveAtSecondsRef.current,
          })
        : null;

    scheduleCookingNotifications({
      secondTraySeconds,
      removeSecondTraySeconds,
      totalSeconds: nextRemainingSeconds,
      finishTimestamp: Date.now() + nextRemainingSeconds * 1000,
      settings: appSettingsRef.current,
      useSystemClockAlarms: useSystemClockAlarmsRef.current,
    }).catch((error) => {
      console.warn('Unable to reschedule cooking notifications', error);
    });
  };

  const applyCookingAlertType = async (notificationType) => {
    if (notificationType === COOKING_NOTIFICATION_TYPES.secondTray) {
      await stopAlarm(warningSoundRef);
      setHasShownSecondTrayAlert(true);
      setIsSecondTrayAlertVisible(true);

      if (isAppActive()) {
        if (shouldUseNativePersistentAlerts()) {
          await stopActiveCookingAlert().catch(() => {});
        }

        await playAlarm(warningSoundAsset, secondTrayAlarmRef);
      }
    }

    if (notificationType === COOKING_NOTIFICATION_TYPES.removeSecondTray) {
      await stopAlarm(warningSoundRef);
      setHasShownSecondTrayRemovalAlert(true);
      setIsSecondTrayRemovalAlertVisible(true);

      if (isAppActive()) {
        if (shouldUseNativePersistentAlerts()) {
          await stopActiveCookingAlert().catch(() => {});
        }

        await playAlarm(warningSoundAsset, secondTrayAlarmRef);
      }
    }

    if (notificationType === COOKING_NOTIFICATION_TYPES.finalMinute) {
      if (finalMinuteWarningDismissedRef.current) {
        return;
      }

      setFinalMinuteWarningShown(true);
      setFinalMinuteAlarmStarted(true);

      if (isAppActive() || !shouldUseNativePersistentAlerts()) {
        await playAlarm(warningSoundAsset, warningSoundRef);
      }
    }

    if (notificationType === COOKING_NOTIFICATION_TYPES.complete) {
      await finalizeCompletedTimer();

      if (isAppActive()) {
        await playAlarm(completeSoundAsset, completionAlarmRef);
      }
    }
  };

  const syncActiveCookingAlert = async () => {
    if (!shouldUseNativePersistentAlerts()) {
      return;
    }

    const activeAlert = await getActiveCookingAlert();

    if (!activeAlert?.type) {
      return;
    }

    await applyCookingAlertType(activeAlert.type);
  };

  const syncTimerFromClock = async (referenceTime = Date.now()) => {
    const snapshot = deriveTimerSnapshot(referenceTime);
    setRemainingSeconds(snapshot.remainingSeconds);
    const appIsActive = isAppActive();

    if (
      selectedSecondTrayFoodRef.current &&
      !isSecondTrayAddedRef.current &&
      !hasShownSecondTrayAlertRef.current
    ) {
      const secondTrayReached =
        Number.isFinite(secondTrayAddAtSecondsRef.current) &&
        snapshot.elapsedPrimarySeconds >= secondTrayAddAtSecondsRef.current;

      if (secondTrayReached) {
        if (appIsActive) {
          await applyCookingAlertType(COOKING_NOTIFICATION_TYPES.secondTray);
        } else {
          setHasShownSecondTrayAlert(true);
          setIsSecondTrayAlertVisible(true);
        }
      }
    }

    if (
      selectedSecondTrayFoodRef.current?.strategy === 'remove-early' &&
      isSecondTrayAddedRef.current &&
      !isSecondTrayRemovedRef.current &&
      !hasShownSecondTrayRemovalAlertRef.current
    ) {
      const secondTrayRemovalReached =
        Number.isFinite(secondTrayRemoveAtSecondsRef.current) &&
        snapshot.elapsedPrimarySeconds >= secondTrayRemoveAtSecondsRef.current;

      if (secondTrayRemovalReached) {
        if (appIsActive) {
          await applyCookingAlertType(COOKING_NOTIFICATION_TYPES.removeSecondTray);
        } else {
          setHasShownSecondTrayRemovalAlert(true);
          setIsSecondTrayRemovalAlertVisible(true);
        }
      }
    }

    if (
      appSettings.oneMinuteWarning &&
      !finalMinuteWarningShownRef.current &&
      !finalMinuteWarningDismissedRef.current &&
      snapshot.remainingSeconds <= 60 &&
      snapshot.remainingSeconds > 0 &&
      appIsActive
    ) {
      await applyCookingAlertType(COOKING_NOTIFICATION_TYPES.finalMinute);
    }

    const nextSecondTrayPhase =
      Boolean(selectedSecondTrayFoodRef.current) &&
      isSecondTrayAddedRef.current &&
      !isSecondTrayRemovedRef.current &&
      !snapshot.isComplete;
    setIsSecondTrayPhase(nextSecondTrayPhase);

    if (snapshot.isComplete) {
      if (!hasShownCompletionAlertRef.current) {
        if (appIsActive) {
          await applyCookingAlertType(COOKING_NOTIFICATION_TYPES.complete);
        } else {
          await finalizeCompletedTimer();
        }
      } else {
        setRemainingSeconds(0);
        setIsRunning(false);
        setIsComplete(true);
      }
      setPausedAt(null);
      setIsSecondTrayPhase(false);
    }
  };

  const getNotificationSchedule = (nextRemainingSeconds) => {
    return {
      secondTraySeconds:
        appSettings.secondTrayReminder && selectedSecondTrayFood && !isSecondTrayAdded ? secondTrayAddCountdownSeconds : null,
      removeSecondTraySeconds:
        appSettings.secondTrayReminder &&
        selectedSecondTrayFood?.strategy === 'remove-early' &&
        isSecondTrayAdded &&
        !isSecondTrayRemoved
          ? secondTrayRemoveCountdownSeconds
          : null,
      totalSeconds: nextRemainingSeconds,
      finishTimestamp: Date.now() + nextRemainingSeconds * 1000,
      settings: appSettings,
      useSystemClockAlarms: useSystemClockAlarmsRef.current,
    };
  };

  const askAlarmMode = () =>
    new Promise((resolve) => {
      if (Platform.OS !== 'android') {
        resolve(false);
        return;
      }

      alarmModeResolverRef.current = resolve;
      setIsAlarmModePickerVisible(true);
    });

  const closeAlarmModePicker = (useSystemClockAlarms = false) => {
    if (alarmModeCloseTimeoutRef.current) {
      clearTimeout(alarmModeCloseTimeoutRef.current);
      alarmModeCloseTimeoutRef.current = null;
    }

    setPendingAlarmModeSelection(null);
    setIsAlarmModePickerVisible(false);

    if (alarmModeResolverRef.current) {
      alarmModeResolverRef.current(useSystemClockAlarms);
      alarmModeResolverRef.current = null;
    }
  };

  const handleAlarmModeSelection = (useSystemClockAlarms) => {
    const nextSelection = useSystemClockAlarms ? 'alarm' : 'notification';
    setPendingAlarmModeSelection(nextSelection);

    if (alarmModeCloseTimeoutRef.current) {
      clearTimeout(alarmModeCloseTimeoutRef.current);
    }

    alarmModeCloseTimeoutRef.current = setTimeout(() => {
      closeAlarmModePicker(useSystemClockAlarms);
    }, 140);
  };

  useEffect(() => {
    clearScheduledDeviceAlerts().catch(() => {});

    loadAppSettings().then((storedSettings) => {
      setLanguage(storedSettings.language || 'en');
      const needsPrivacyRefresh = storedSettings.privacyNoticeVersion !== LEGAL_VERSIONS.privacyNotice;
      const needsAgreementRefresh = storedSettings.legalAcceptedVersion !== LEGAL_VERSIONS.userAgreement;
      const normalizedSettings = {
        ...storedSettings,
        privacyNoticeSeen: needsPrivacyRefresh ? false : Boolean(storedSettings.privacyNoticeSeen),
        privacyNoticeSeenAt: needsPrivacyRefresh ? null : storedSettings.privacyNoticeSeenAt,
        privacyNoticeVersion: needsPrivacyRefresh ? null : storedSettings.privacyNoticeVersion,
        legalAccepted: needsAgreementRefresh ? false : Boolean(storedSettings.legalAccepted),
        legalAcceptedAt: needsAgreementRefresh ? null : storedSettings.legalAcceptedAt,
        legalAcceptedVersion: needsAgreementRefresh ? null : storedSettings.legalAcceptedVersion,
      };

      setAppSettings(normalizedSettings);
      setHasLoadedAppSettings(true);

      if (needsPrivacyRefresh || needsAgreementRefresh) {
        saveAppSettings(normalizedSettings).catch(() => {});
      }

      if (!normalizedSettings.legalAccepted) {
        setIsSettingsVisible(true);
        return;
      }

      if (!normalizedSettings.notificationPermissionRequested) {
        requestNotificationPermissions()
          .catch(() => false)
          .then(() => {
            const nextSettings = {
              ...normalizedSettings,
              notificationPermissionRequested: true,
            };
            setAppSettings(nextSettings);
            saveAppSettings(nextSettings).catch(() => {});
          });
      }
    }).catch(() => {
      setHasLoadedAppSettings(true);
    });
  }, []);

  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: false,
      interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
      interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
    }).catch(() => {});

    loadSound(warningSoundAsset, warningSoundRef, { isLooping: true }).catch(() => {});
    loadSound(completeSoundAsset, completionAlarmRef, { isLooping: true }).catch(() => {});

    const appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      const wasBackgrounded = appStateRef.current.match(/inactive|background/);
      const wasActive = appStateRef.current === 'active';
      appStateRef.current = nextAppState;

      if (wasActive && nextAppState.match(/inactive|background/)) {
        const snapshot = deriveTimerSnapshot();
        rescheduleActiveCookingNotifications(snapshot.remainingSeconds).catch(() => {});
      }

      if (wasBackgrounded && nextAppState === 'active') {
        stopAllAlarms({ includePersistent: false }).catch(() => {});
        syncTimerFromClock();
        const snapshot = deriveTimerSnapshot();
        rescheduleActiveCookingNotifications(snapshot.remainingSeconds).catch(() => {});
        syncActiveCookingAlert().catch(() => {});
      }
    });

    const applyNotificationResponse = async (response) => {
      const notificationId = response?.notification?.request?.identifier;

      if (!notificationId || lastNotificationResponseIdRef.current === notificationId) {
        return;
      }

      lastNotificationResponseIdRef.current = notificationId;

      const notificationType = response.notification.request.content.data?.type;

      if (notificationType === COOKING_NOTIFICATION_TYPES.secondTray) {
        await stopAllAlarms();
        setHasShownSecondTrayAlert(true);
        setIsSecondTrayAlertVisible(true);
      }

      if (notificationType === COOKING_NOTIFICATION_TYPES.removeSecondTray) {
        await stopAllAlarms();
        setHasShownSecondTrayRemovalAlert(true);
        setIsSecondTrayRemovalAlertVisible(true);
      }

      if (notificationType === COOKING_NOTIFICATION_TYPES.finalMinute) {
        await stopAllAlarms();
        if (finalMinuteWarningDismissedRef.current) {
          return;
        }

        setFinalMinuteWarningShown(true);
        setFinalMinuteAlarmStarted(true);
      }

      if (notificationType === COOKING_NOTIFICATION_TYPES.complete) {
        await stopAllAlarms();
        await finalizeCompletedTimer();
      }
    };

    const notificationSubscription = addNotificationResponseListener((response) => {
      applyNotificationResponse(response).catch((error) => {
        console.warn('Unable to apply notification response', error);
      });
    });

    const notificationReceivedSubscription = addNotificationReceivedListener(async (notification) => {
      const notificationType = notification?.request?.content?.data?.type || notification?.type;
      await applyCookingAlertType(notificationType);
    });

    const alarmStoppedSubscription = addCookingAlertStoppedListener(() => {
      setFinalMinuteAlarmStarted(false);
    });

    getLastNotificationResponse()
      .then((response) => {
        if (response) {
          applyNotificationResponse(response).catch((error) => {
            console.warn('Unable to restore last notification response', error);
          });
        }
      })
      .catch(() => {});

    syncActiveCookingAlert().catch(() => {});

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }

      if (alarmModeCloseTimeoutRef.current) {
        clearTimeout(alarmModeCloseTimeoutRef.current);
      }

      appStateSubscription.remove();
      notificationSubscription.remove();
      notificationReceivedSubscription.remove();
      alarmStoppedSubscription.remove();
      cleanupSound(warningSoundRef);
      cleanupSound(secondTrayAlarmRef);
      cleanupSound(completionAlarmRef);
    };
  }, []);

  useEffect(() => {
    if (isRunning || hasStarted) {
      return;
    }

    setRemainingSeconds(totalSeconds);
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setFinalMinuteWarningShown(false);
    setFinalMinuteWarningDismissed(false);
    setIsComplete(false);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayRemoved(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsSecondTrayRemovalAlertVisible(false);
    setHasShownSecondTrayRemovalAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    setTimerStartedAt(null);
    setPausedAt(null);
    setAccumulatedPausedMs(0);
  }, [selectedFood, selectedLevel, totalSeconds, isRunning, hasStarted]);

  useEffect(() => {
    const syncLiveTimerState = async () => {
      if (!hasStarted || isComplete) {
        await stopNativeLiveTimer();
        return;
      }

      const snapshot = deriveTimerSnapshot();
      const liveFoodName = getLocalizedFoodName(
        isSecondTrayPhase && selectedSecondTrayFood ? selectedSecondTrayFood.food : selectedFood
      );

      await syncNativeLiveTimer({
        state: isRunning ? 'running' : isPaused ? 'paused' : 'stopped',
        title: liveFoodName,
        body: isRunning
          ? isSecondTrayPhase && selectedSecondTrayFood
            ? t('guidance.cookingBothTrays')
            : t('status.cookingInProgress')
          : t('status.paused'),
        foodName: liveFoodName,
        finishAtMs: isRunning ? Date.now() + snapshot.remainingSeconds * 1000 : 0,
        remainingMs: snapshot.remainingSeconds * 1000,
      });
    };

    syncLiveTimerState().catch((error) => {
      console.warn('Unable to sync live timer', error);
    });
  }, [
    accumulatedPausedMs,
    appSettings.language,
    hasStarted,
    isComplete,
    isPaused,
    isRunning,
    isSecondTrayPhase,
    pausedAt,
    selectedFood,
    selectedSecondTrayFood,
    timerStartedAt,
    t,
  ]);

  useEffect(() => {
    if (
      !selectedSecondTrayFood ||
      isSecondTrayPhase ||
      isComplete ||
      hasShownSecondTrayAlert ||
      selectedSecondTrayFood.strategy === 'remove-early'
    ) {
      return;
    }

    if (!appSettings.secondTrayReminder) {
      return;
    }

    if (secondTrayAddCountdownSeconds !== null && secondTrayAddCountdownSeconds <= 0) {
      setHasShownSecondTrayAlert(true);
      setIsSecondTrayAlertVisible(true);
      if (!shouldUseNativePersistentAlerts()) {
        playAlarm(warningSoundAsset, secondTrayAlarmRef);
      }
    }
  }, [
    appSettings.secondTrayReminder,
    hasShownSecondTrayAlert,
    isComplete,
    isSecondTrayPhase,
    secondTrayAddCountdownSeconds,
    selectedSecondTrayFood,
  ]);

  useEffect(() => {
    if (
      !selectedSecondTrayFood ||
      selectedSecondTrayFood.strategy !== 'remove-early' ||
      isComplete ||
      !isSecondTrayAdded ||
      isSecondTrayRemoved ||
      hasShownSecondTrayRemovalAlert
    ) {
      return;
    }

    if (!appSettings.secondTrayReminder) {
      return;
    }

    if (secondTrayRemoveCountdownSeconds !== null && secondTrayRemoveCountdownSeconds <= 0) {
      setHasShownSecondTrayRemovalAlert(true);
      setIsSecondTrayRemovalAlertVisible(true);
      if (!shouldUseNativePersistentAlerts()) {
        playAlarm(warningSoundAsset, secondTrayAlarmRef);
      }
    }
  }, [
    appSettings.secondTrayReminder,
    hasShownSecondTrayRemovalAlert,
    isComplete,
    isSecondTrayAdded,
    isSecondTrayRemoved,
    secondTrayRemoveCountdownSeconds,
    selectedSecondTrayFood,
  ]);

  useEffect(() => {
    if (!isComplete || hasShownCompletionAlert) {
      return;
    }

    setHasShownCompletionAlert(true);
    setIsCompletionAlertVisible(true);
    if (!shouldUseNativePersistentAlerts()) {
      playAlarm(completeSoundAsset, completionAlarmRef);
    }
  }, [hasShownCompletionAlert, isComplete]);

  useEffect(() => {
    if (!isRunning) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    syncTimerFromClock();
    intervalRef.current = setInterval(() => {
      syncTimerFromClock();
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [
    isRunning,
    timerStartedAt,
    pausedAt,
    accumulatedPausedMs,
    selectedFood,
    selectedSecondTrayFood,
    totalSeconds,
    isSecondTrayPhase,
    isSecondTrayAdded,
    isSecondTrayRemoved,
    hasShownSecondTrayAlert,
    hasShownSecondTrayRemovalAlert,
    secondTrayAddAtSeconds,
    secondTrayRemoveAtSeconds,
  ]);

  const handleFoodSelect = async (foodName) => {
    if (isRunning) {
      return;
    }

    const foodKey = getDatabaseKeyFromFoodName(foodName);
    const nextLow = cookingDatabase[foodKey]?.temps?.low || {};

    await clearScheduledDeviceAlerts();
    await stopWarningAlarm();
    await stopSecondTrayAlarm();
    setSelectedFood(foodName);
    setSelectedLevel('low');
    setIsRunning(false);
    setHasStarted(false);
    setIsComplete(false);
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setFinalMinuteWarningShown(false);
    setFinalMinuteWarningDismissed(false);
    setSelectedSecondTrayFood(null);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayRemoved(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsSecondTrayRemovalAlertVisible(false);
    setHasShownSecondTrayRemovalAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    setTimerStartedAt(null);
    setPausedAt(null);
    setAccumulatedPausedMs(0);
    await stopCompletionAlarm();
    setRemainingSeconds((nextLow.time ?? 0) * 60);
  };

  const handleLevelSelect = async (level) => {
    if (isRunning) {
      return;
    }

    await clearScheduledDeviceAlerts();
    setSelectedLevel(level);
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setFinalMinuteWarningShown(false);
    setFinalMinuteWarningDismissed(false);
    setSelectedSecondTrayFood(null);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayRemoved(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsSecondTrayRemovalAlertVisible(false);
    setHasShownSecondTrayRemovalAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    setTimerStartedAt(null);
    setPausedAt(null);
    setAccumulatedPausedMs(0);
    await stopSecondTrayAlarm();
    await stopCompletionAlarm();
  };

  const handleSecondTraySelect = async (option) => {
    if (isRunning) {
      return;
    }

    await clearScheduledDeviceAlerts();
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setFinalMinuteWarningShown(false);
    setFinalMinuteWarningDismissed(false);
    setSelectedSecondTrayFood(option);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayRemoved(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsSecondTrayRemovalAlertVisible(false);
    setHasShownSecondTrayRemovalAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    setTimerStartedAt(null);
    setPausedAt(null);
    setAccumulatedPausedMs(0);
    await stopSecondTrayAlarm();
    await stopCompletionAlarm();
  };

  const handleSecondTrayAdded = async () => {
    if (!isSecondTrayAlertVisible) {
      return;
    }

    await stopAllAlarms();
    await clearScheduledDeviceAlerts();
    await stopSecondTrayAlarm();
    setIsSecondTrayAdded(true);
    setIsSecondTrayPhase(true);
    setIsSecondTrayAlertVisible(false);

    if (isRunning) {
      scheduleCookingNotifications({
        ...getNotificationSchedule(remainingSeconds),
        secondTraySeconds: null,
        useSystemClockAlarms: useSystemClockAlarmsRef.current,
      }).catch((error) => {
        console.warn('Unable to reschedule cooking notifications', error);
      });

      if (appSettings.oneMinuteWarning && remainingSeconds <= 60 && isAppActive()) {
        await triggerImmediateFinalMinuteWarning();
      }
    }
  };

  const handleCompletionConfirmed = async () => {
    if (!isCompletionAlertVisible) {
      return;
    }

    const defaultFoodName = foods[0]?.name || 'Pizza';
    const defaultFoodKey = getDatabaseKeyFromFoodName(defaultFoodName);
    const defaultLowSettings = cookingDatabase[defaultFoodKey]?.temps?.low || {};

    await stopAllAlarms();
    await stopCompletionAlarm();
    await clearScheduledDeviceAlerts();
    setSelectedFood(defaultFoodName);
    setSelectedLevel('low');
    setIsRunning(false);
    setHasStarted(false);
    setIsComplete(false);
    setRemainingSeconds((defaultLowSettings.time ?? 0) * 60);
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setSelectedSecondTrayFood(null);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayRemoved(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsSecondTrayRemovalAlertVisible(false);
    setHasShownSecondTrayRemovalAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    setTimerStartedAt(null);
    setPausedAt(null);
    setAccumulatedPausedMs(0);
  };

  const triggerImmediateFinalMinuteWarning = async () => {
    console.log('60s warning immediate');
    await stopAllAlarms();

    if (finalMinuteWarningDismissedRef.current) {
      return;
    }

    setFinalMinuteWarningShown(true);
    setFinalMinuteAlarmStarted(true);
    await playAlarm(warningSoundAsset, warningSoundRef);
  };

  const startTimerSession = async (useSystemClockAlarms) => {
    if (!appSettings.legalAccepted) {
      setIsSettingsVisible(true);
      return;
    }

    useSystemClockAlarmsRef.current = useSystemClockAlarms;

    if (Platform.OS === 'android' && !hasShownPersistentAlarmSetupRef.current) {
      const capabilities = await getPersistentAlarmCapabilities().catch(() => null);

      if (
        capabilities?.available &&
        useSystemClockAlarms &&
        (
          !capabilities.notificationsEnabled ||
          !capabilities.exactAlarmAllowed ||
          !capabilities.fullScreenIntentAllowed ||
          !capabilities.overlayAllowed ||
          !capabilities.ignoringBatteryOptimizations
        )
      ) {
        hasShownPersistentAlarmSetupRef.current = true;

        Alert.alert(
          'Kilit Ekran Alarm Ayari',
          !capabilities.notificationsEnabled
            ? 'Bu cihazda uygulama bildirimleri kapali. Kilit ekranda alarm ve popup icin once bildirimleri acman gerekiyor.'
            : !capabilities.exactAlarmAllowed
            ? 'Kilit ekranda alarmin calismasi icin exact alarm iznini acman gerekiyor.'
              : !capabilities.fullScreenIntentAllowed
                ? 'Kilit ekranda alarm ekraninin acilabilmesi icin tam ekran alarm iznini acman gerekiyor.'
              : !capabilities.overlayAllowed
                ? 'Samsung kilit ekranda alarmi daha guclu gosterebilmek icin diger uygulamalar uzerinde goster iznini acman gerekiyor.'
              : 'Kilit ekranda alarmin daha guvenilir calismasi icin pil optimizasyonunu kapatman gerekiyor.',
          [
            { text: 'Daha Sonra', style: 'cancel' },
            {
              text: 'Ayari Ac',
              onPress: () => {
                openPersistentAlarmAccessSettings(capabilities).catch(() => {});
              },
            },
          ]
        );
      }
    }

    const isNewSession = !hasStarted || isComplete || !timerStartedAt;
    const nextRemainingSeconds =
      isComplete || remainingSeconds <= 0 || !hasStarted ? totalSeconds : remainingSeconds;
    const isResuming = hasStarted && !isComplete && pausedAt;
    const nextStartedAt = isNewSession ? Date.now() : timerStartedAt;
    const nextAccumulatedPausedMs = isResuming ? accumulatedPausedMs + (Date.now() - pausedAt) : accumulatedPausedMs;
    const shouldStartSecondTrayActive = Boolean(selectedSecondTrayFood) && selectedSecondTrayFood.addAtSeconds === 0;
    const nextSecondTrayAddCountdownSeconds =
      appSettings.secondTrayReminder &&
      selectedSecondTrayFood &&
      !(isNewSession ? shouldStartSecondTrayActive : isSecondTrayAdded)
        ? getSecondTrayCountdownSeconds({
            remainingSeconds: nextRemainingSeconds,
            totalSeconds,
            eventAtSeconds: selectedSecondTrayFood.addAtSeconds,
          })
        : null;
    const nextSecondTrayRemoveCountdownSeconds =
      appSettings.secondTrayReminder &&
      selectedSecondTrayFood?.strategy === 'remove-early' &&
      (isNewSession ? shouldStartSecondTrayActive : isSecondTrayAdded) &&
      !isSecondTrayRemoved
        ? getSecondTrayCountdownSeconds({
            remainingSeconds: nextRemainingSeconds,
            totalSeconds,
            eventAtSeconds: selectedSecondTrayFood.removeAtSeconds,
          })
        : null;

    setRemainingSeconds((current) => {
      if (isComplete || current <= 0 || !hasStarted) {
        return totalSeconds;
      }

      return current;
    });
    setIsComplete(false);
    setFinalMinuteAlarmStopped(false);
    if (isNewSession) {
      setFinalMinuteWarningShown(false);
      setFinalMinuteWarningDismissed(false);
      setIsSecondTrayAdded(shouldStartSecondTrayActive);
      setIsSecondTrayRemoved(false);
      setIsSecondTrayPhase(shouldStartSecondTrayActive);
      setIsSecondTrayAlertVisible(false);
      setHasShownSecondTrayAlert(shouldStartSecondTrayActive);
      setIsSecondTrayRemovalAlertVisible(false);
      setHasShownSecondTrayRemovalAlert(false);
    }
    setHasStarted(true);
    setIsRunning(true);
    setTimerStartedAt(nextStartedAt);
    setPausedAt(null);
    setAccumulatedPausedMs(nextAccumulatedPausedMs);

    if (isResuming) {
      console.log('60s warning rescheduled');
    }

    const finishTimestamp = Date.now() + nextRemainingSeconds * 1000;

    scheduleCookingNotifications({
      secondTraySeconds: nextSecondTrayAddCountdownSeconds,
      removeSecondTraySeconds: nextSecondTrayRemoveCountdownSeconds,
      totalSeconds: nextRemainingSeconds,
      finishTimestamp,
      settings: appSettings,
      useSystemClockAlarms,
      syncSystemClockAlarms: useSystemClockAlarms && (isNewSession || isResuming),
    }).catch((error) => {
      console.warn('Unable to schedule cooking notifications', error);
    });

    if (appSettings.oneMinuteWarning && nextRemainingSeconds <= 60 && isAppActive()) {
      await triggerImmediateFinalMinuteWarning();
    }
  };

  const handleStart = async () => {
    const useSystemClockAlarms = await askAlarmMode();
    await startTimerSession(useSystemClockAlarms);
  };

  const handleSecondTrayRemoved = async () => {
    if (!isSecondTrayRemovalAlertVisible) {
      return;
    }

    await stopAllAlarms();
    await cancelCookingNotifications();
    await stopSecondTrayAlarm();
    setIsSecondTrayRemoved(true);
    setIsSecondTrayPhase(false);
    setIsSecondTrayRemovalAlertVisible(false);

    if (isRunning) {
      scheduleCookingNotifications({
        ...getNotificationSchedule(remainingSeconds),
        removeSecondTraySeconds: null,
        useSystemClockAlarms: useSystemClockAlarmsRef.current,
      }).catch((error) => {
        console.warn('Unable to reschedule cooking notifications', error);
      });

      if (appSettings.oneMinuteWarning && remainingSeconds <= 60 && isAppActive()) {
        await triggerImmediateFinalMinuteWarning();
      }
    }
  };

  const handlePause = async () => {
    const pauseTimestamp = Date.now();
    setPausedAt(pauseTimestamp);
    await stopAllAlarms();
    await clearScheduledDeviceAlerts();
    setIsRunning(false);
    await stopWarningAlarm();
  };

  const handleTestAdvance = async () => {
    if (!hasStarted || isComplete || !timerStartedAtRef.current) {
      return;
    }

    const nextTimerStartedAt = timerStartedAtRef.current - TEST_ADVANCE_SECONDS * 1000;
    const referenceTime = pausedAtRef.current ?? Date.now();

    setTimerStartedAt(nextTimerStartedAt);
    timerStartedAtRef.current = nextTimerStartedAt;

    await syncTimerFromClock(referenceTime);

    const nextRemainingSeconds = Math.max(deriveTimerSnapshot(referenceTime).remainingSeconds, 0);

    if (!isRunning) {
      return;
    }

    if (nextRemainingSeconds <= 0) {
      await clearScheduledDeviceAlerts();
      return;
    }

    scheduleCookingNotifications({
      secondTraySeconds:
        appSettings.secondTrayReminder &&
        selectedSecondTrayFoodRef.current &&
        !isSecondTrayAddedRef.current
          ? getSecondTrayCountdownSeconds({
              remainingSeconds: nextRemainingSeconds,
              totalSeconds: totalSecondsRef.current,
              eventAtSeconds: secondTrayAddAtSecondsRef.current,
            })
          : null,
      removeSecondTraySeconds:
        appSettings.secondTrayReminder &&
        selectedSecondTrayFoodRef.current?.strategy === 'remove-early' &&
        isSecondTrayAddedRef.current &&
        !isSecondTrayRemovedRef.current
          ? getSecondTrayCountdownSeconds({
              remainingSeconds: nextRemainingSeconds,
              totalSeconds: totalSecondsRef.current,
              eventAtSeconds: secondTrayRemoveAtSecondsRef.current,
            })
          : null,
      totalSeconds: nextRemainingSeconds,
      finishTimestamp: Date.now() + nextRemainingSeconds * 1000,
      settings: appSettings,
      useSystemClockAlarms: useSystemClockAlarmsRef.current,
    }).catch((error) => {
      console.warn('Unable to reschedule cooking notifications', error);
    });

    if (appSettings.oneMinuteWarning && nextRemainingSeconds <= 60 && isAppActive()) {
      await triggerImmediateFinalMinuteWarning();
    }
  };

  const handleStopFinalMinuteAlarm = async () => {
    await stopAllAlarms();
    await stopWarningAlarm();
    setFinalMinuteAlarmStopped(true);
    setFinalMinuteWarningDismissed(true);
  };

  const handleRestart = async () => {
    await stopAllAlarms();
    await clearScheduledDeviceAlerts();
    setIsRunning(false);
    setHasStarted(false);
    setIsComplete(false);
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setFinalMinuteWarningShown(false);
    setFinalMinuteWarningDismissed(false);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayRemoved(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsSecondTrayRemovalAlertVisible(false);
    setHasShownSecondTrayRemovalAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    setTimerStartedAt(null);
    setPausedAt(null);
    setAccumulatedPausedMs(0);
    setRemainingSeconds(totalSeconds);
  };

  const handleUpdateSetting = async (key, value) => {
    const nextSettings = {
      ...appSettings,
      [key]: value,
    };

    if (key === 'privacyNoticeSeen' && value === true) {
      nextSettings.privacyNoticeSeen = true;
      nextSettings.privacyNoticeSeenAt = new Date().toISOString();
      nextSettings.privacyNoticeVersion = LEGAL_VERSIONS.privacyNotice;
    }

    if (key === 'legalAccepted' && value === true) {
      nextSettings.legalAccepted = true;
      nextSettings.legalAcceptedAt = new Date().toISOString();
      nextSettings.legalAcceptedVersion = LEGAL_VERSIONS.userAgreement;
    }

    if (key === 'language') {
      setLanguage(value);
    }

    setAppSettings(nextSettings);
    await saveAppSettings(nextSettings);

    if (key === 'legalAccepted' && value === true && !appSettings.notificationPermissionRequested) {
      await requestNotificationPermissions().catch(() => false);
      const permissionMarkedSettings = {
        ...nextSettings,
        notificationPermissionRequested: true,
      };
      setAppSettings(permissionMarkedSettings);
      await saveAppSettings(permissionMarkedSettings);
    }
  };

  if (!hasLoadedAppSettings) {
    return <View style={styles.content} />;
  }

  if (!appSettings.legalAccepted) {
    return (
      <View style={styles.settingsGateScreen}>
        <SettingsScreen
          onClose={() => {}}
          settings={appSettings}
          onUpdateSetting={handleUpdateSetting}
          isLegalAcceptanceRequired
        />
      </View>
    );
  }

  return (
    <View style={styles.content}>
      <View style={styles.topBar}>
        <TouchableOpacity activeOpacity={0.86} onPress={handleTestAdvance} style={styles.topIconWrap}>
          <MaterialCommunityIcons name="pot-steam-outline" size={scale(30)} color="#3391f0" />
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={isRunning ? 1 : 0.86}
          disabled={isRunning}
          onPress={() => setIsSettingsVisible(true)}
          style={[styles.topIconWrap, isRunning && styles.topIconWrapDisabled]}
        >
          <Ionicons name="settings-outline" size={scale(20)} color="#403e3c" />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.mainContent}
        contentContainerStyle={styles.mainContentContainer}
      >
        <View style={styles.heroSection}>
          <Text style={styles.title}>{t('app.title')}</Text>
          <TimerCircle
            remainingSeconds={remainingSeconds}
            totalSeconds={totalSeconds}
            isRunning={isRunning}
            isComplete={isComplete}
            statusText={statusText}
            selectedFood={selectedFood}
            secondTrayFood={selectedSecondTrayFood?.food}
            isSecondTrayPhase={isSecondTrayPhase}
          />
        </View>

        <View style={styles.controlsSection}>
          <FoodSelector foods={foods} selectedFood={selectedFood} onSelect={handleFoodSelect} disabled={isRunning} />
          <CookingLevelSelector selectedLevel={selectedLevel} onSelect={handleLevelSelect} disabled={isRunning} />
          <OvenSettings
            settings={selectedSettings}
            temperatureUnit={appSettings.temperatureUnit}
            foodName={selectedFood}
            isComplete={isComplete}
            isLocked={isRunning}
            selectedSecondTrayFood={selectedSecondTrayFood}
            onSecondTraySelect={handleSecondTraySelect}
            secondTrayCountdownSeconds={secondTrayCountdownSeconds}
            secondTrayStatus={secondTrayStatus}
            showCompletionSummary={isCompletionConfirmed}
          />
        </View>
      </ScrollView>

      {shouldShowSecondTrayCenterAlert ? (
        <View style={styles.secondTrayAlertOverlay}>
          <View style={styles.secondTrayAlertBackdrop} />
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={handleSecondTrayAdded}
            style={styles.secondTrayPrompt}
          >
            <View style={styles.secondTrayPromptBadge}>
              <MaterialCommunityIcons name="alarm-light" size={scale(28)} color="#fff8f2" />
            </View>
            <Text
              style={styles.secondTrayPromptTitle}
              adjustsFontSizeToFit
              minimumFontScale={0.76}
              numberOfLines={2}
            >
              {t('alerts.secondTrayTitle')}
            </Text>
            <Text style={styles.secondTrayPromptBody}>
              {t('tray.putFoodInOven', { food: getLocalizedFoodName(selectedSecondTrayFood.food) })}
            </Text>
            <Text style={styles.secondTrayPromptHint}>{t('common.tapToConfirm')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {shouldShowSecondTrayRemovalCenterAlert ? (
        <View style={styles.secondTrayAlertOverlay}>
          <View style={styles.secondTrayAlertBackdrop} />
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={handleSecondTrayRemoved}
            style={[styles.secondTrayPrompt, styles.removalPrompt]}
          >
            <View style={[styles.secondTrayPromptBadge, styles.removalPromptBadge]}>
              <MaterialCommunityIcons name="arrow-up-bold-circle" size={scale(28)} color="#fff8f2" />
            </View>
            <Text
              style={[styles.secondTrayPromptTitle, styles.removalPromptTitle]}
              adjustsFontSizeToFit
              minimumFontScale={0.76}
              numberOfLines={2}
            >
              {t('alerts.removeSecondTrayTitle')}
            </Text>
            <Text style={styles.secondTrayPromptBody}>
              {t('tray.removeFoodFromOven', { food: getLocalizedFoodName(selectedSecondTrayFood.food) })}
            </Text>
            <Text style={styles.secondTrayPromptHint}>{t('common.tapToConfirm')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {shouldShowCompletionAlert ? (
        <View style={styles.secondTrayAlertOverlay}>
          <View style={styles.secondTrayAlertBackdrop} />
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={handleCompletionConfirmed}
            style={[styles.secondTrayPrompt, styles.completionPrompt]}
          >
            <View style={[styles.secondTrayPromptBadge, styles.completionPromptBadge]}>
              <MaterialCommunityIcons name="check-bold" size={scale(28)} color="#fff8f2" />
            </View>
            <Text
              style={[styles.secondTrayPromptTitle, styles.completionPromptTitle]}
              adjustsFontSizeToFit
              minimumFontScale={0.76}
              numberOfLines={2}
            >
              {t('alerts.completionTitle')}
            </Text>
            <Text style={styles.secondTrayPromptBody}>{t('alerts.removeFood')}</Text>
            <Text style={styles.secondTrayPromptHint}>{t('common.tapToConfirm')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {isAlarmModePickerVisible ? (
        <View style={styles.alarmModeOverlay}>
          <View style={styles.alarmModeBackdrop} />
          <View style={styles.alarmModeCard}>
            <View style={styles.alarmModeBadge}>
              <MaterialCommunityIcons name="alarm-panel-outline" size={scale(24)} color="#fff9f4" />
            </View>
            <Text style={styles.alarmModeTitle}>{t('alarmMode.title')}</Text>
            <Text style={styles.alarmModeBody}>{t('alarmMode.body')}</Text>

            <TouchableOpacity
              activeOpacity={0.92}
              onPress={() => handleAlarmModeSelection(false)}
              style={[
                styles.alarmModeOption,
                styles.alarmModeOptionSoft,
                pendingAlarmModeSelection === 'notification' && styles.alarmModeOptionSelected,
              ]}
            >
              <View
                style={[
                  styles.alarmModeOptionIcon,
                  styles.alarmModeOptionIconSoft,
                  pendingAlarmModeSelection === 'notification' && styles.alarmModeOptionIconSelected,
                ]}
              >
                <MaterialCommunityIcons name="bell-ring-outline" size={scale(20)} color="#6d625b" />
              </View>
              <View style={styles.alarmModeOptionText}>
                <Text style={styles.alarmModeOptionTitle}>{t('alarmMode.notificationOnly')}</Text>
                <Text style={styles.alarmModeOptionHint}>{t('alarmMode.notificationOnlyHint')}</Text>
              </View>
              {pendingAlarmModeSelection === 'notification' ? (
                <MaterialCommunityIcons name="check-circle" size={scale(20)} color="#d96c2f" />
              ) : null}
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.92}
              onPress={() => handleAlarmModeSelection(true)}
              style={[
                styles.alarmModeOption,
                styles.alarmModeOptionStrong,
                pendingAlarmModeSelection === 'alarm' && styles.alarmModeOptionSelected,
              ]}
            >
              <View
                style={[
                  styles.alarmModeOptionIcon,
                  styles.alarmModeOptionIconStrong,
                  pendingAlarmModeSelection === 'alarm' && styles.alarmModeOptionIconSelected,
                ]}
              >
                <MaterialCommunityIcons name="alarm-check" size={scale(20)} color="#df6a22" />
              </View>
              <View style={styles.alarmModeOptionText}>
                <Text style={styles.alarmModeOptionTitle}>{t('alarmMode.alarmAndNotification')}</Text>
                <Text style={styles.alarmModeOptionHint}>{t('alarmMode.alarmAndNotificationHint')}</Text>
              </View>
              {pendingAlarmModeSelection === 'alarm' ? (
                <MaterialCommunityIcons name="check-circle" size={scale(20)} color="#d96c2f" />
              ) : null}
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      <View style={styles.bottomActions}>
        {guidanceMessage ? (
          <View style={styles.guidanceBox}>
            <Text style={styles.guidanceText}>{guidanceMessage}</Text>
          </View>
        ) : null}

        <StartButton
          isRunning={isRunning}
          isPaused={isPaused}
          onStart={handleStart}
          onPause={handlePause}
          onRestart={handleRestart}
        />

        {shouldShowStopAlarmButton ? (
          <TouchableOpacity activeOpacity={0.9} onPress={handleStopFinalMinuteAlarm} style={styles.alarmButton}>
            <MaterialCommunityIcons name="alarm-off" size={scale(18)} color="#fffaf6" />
            <Text style={styles.alarmButtonText}>{t('buttons.stopAlarm')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {isSettingsVisible ? (
        <View style={styles.settingsOverlay}>
          <SettingsScreen
            onClose={() => setIsSettingsVisible(false)}
            settings={appSettings}
            onUpdateSetting={handleUpdateSetting}
            isLegalAcceptanceRequired={!appSettings.legalAccepted}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: scale(isVeryCompactHeight ? 14 : isCompactHeight ? 18 : 24),
    paddingTop: verticalScale(isVeryCompactHeight ? 10 : isCompactHeight ? 16 : 22),
    paddingBottom: verticalScale(isCompactHeight ? 2 : isAndroid ? 4 : 10),
    backgroundColor: '#f8f4f1',
  },
  settingsGateScreen: {
    flex: 1,
    backgroundColor: '#f8f4f1',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: scale(2),
    paddingTop: verticalScale(isVeryCompactHeight ? 16 : isCompactHeight ? 12 : isAndroid ? 12 : 6),
    marginBottom: verticalScale(isVeryCompactHeight ? 6 : isCompactHeight ? 8 : isAndroid ? 10 : 6),
  },
  topIconWrap: {
    width: scale(isVeryCompactHeight ? 36 : 34),
    height: scale(isVeryCompactHeight ? 36 : 34),
    borderRadius: scale(isVeryCompactHeight ? 18 : 17),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    shadowColor: '#b2a39b',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 2,
  },
  topIconWrapDisabled: {
    opacity: 0.42,
  },
  title: {
    ...(androidTextFix || {}),
    textAlign: 'center',
    fontSize: moderateScale(isVeryCompactHeight ? 20 : 25, 0.4),
    fontWeight: '700',
    color: '#403e3c',
    marginTop: 0,
    marginBottom: verticalScale(isVeryCompactHeight ? 12 : isCompactHeight ? 10 : isAndroid ? 12 : 8),
    letterSpacing: -0.3,
  },
  mainContent: {
    flex: 1,
  },
  mainContentContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingTop: verticalScale(isVeryCompactHeight ? 6 : isCompactHeight ? 12 : 14),
    paddingBottom: verticalScale(isVeryCompactHeight ? 3 : isCompactHeight ? 4 : isAndroid ? 6 : 8),
  },
  heroSection: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: verticalScale(isVeryCompactHeight ? 4 : 8),
    paddingBottom: verticalScale(isVeryCompactHeight ? 3 : 6),
  },
  controlsSection: {
    width: '100%',
    marginTop: verticalScale(isVeryCompactHeight ? 0 : 2),
  },
  bottomActions: {
    width: '100%',
    flexShrink: 0,
    paddingTop: verticalScale(isVeryCompactHeight ? 2 : isCompactHeight ? 4 : isAndroid ? 6 : 6),
    paddingBottom: verticalScale(isVeryCompactHeight ? 6 : isCompactHeight ? 10 : isAndroid ? 10 : 8) + androidBottomInset,
  },
  guidanceBox: {
    minHeight: verticalScale(isVeryCompactHeight ? 14 : 18),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: verticalScale(isVeryCompactHeight ? 2 : isCompactHeight ? 3 : 5),
    paddingHorizontal: scale(12),
  },
  guidanceText: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(isVeryCompactHeight ? 10 : 12, 0.38),
    lineHeight: moderateScale(isVeryCompactHeight ? 12 : 15, 0.38),
    fontWeight: '600',
    color: '#8c8580',
    textAlign: 'center',
    letterSpacing: 0.1,
  },
  secondTrayPrompt: {
    width: '100%',
    maxWidth: scale(316),
    paddingHorizontal: scale(24),
    paddingTop: verticalScale(26),
    paddingBottom: verticalScale(22),
    borderRadius: scale(30),
    backgroundColor: '#fff7f0',
    borderWidth: 2,
    borderColor: '#ffcfb3',
    alignItems: 'center',
    shadowColor: '#c9481f',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.24,
    shadowRadius: 24,
    elevation: 10,
  },
  secondTrayAlertOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: scale(24),
    zIndex: 8,
  },
  alarmModeOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: scale(22),
    zIndex: 12,
  },
  alarmModeBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(54, 28, 15, 0.34)',
  },
  alarmModeCard: {
    width: '100%',
    maxWidth: scale(320),
    borderRadius: scale(30),
    paddingHorizontal: scale(18),
    paddingTop: verticalScale(20),
    paddingBottom: verticalScale(16),
    backgroundColor: '#fff9f4',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.78)',
    shadowColor: '#bf7d4f',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  settingsOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    elevation: 20,
  },
  secondTrayAlertBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(76, 32, 17, 0.42)',
  },
  secondTrayPromptBadge: {
    width: scale(62),
    height: scale(62),
    borderRadius: scale(31),
    backgroundColor: '#ea5c2a',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: verticalScale(14),
    shadowColor: '#d45022',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 7,
  },
  alarmModeBadge: {
    width: scale(48),
    height: scale(48),
    borderRadius: scale(24),
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#df6a22',
    marginBottom: verticalScale(10),
  },
  secondTrayPromptTitle: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(26, 0.4),
    lineHeight: moderateScale(30, 0.4),
    fontWeight: '900',
    color: '#d94b1e',
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  alarmModeTitle: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(18, 0.42),
    fontWeight: '800',
    color: '#3f3732',
    textAlign: 'center',
  },
  secondTrayPromptBody: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(10),
    fontSize: moderateScale(17, 0.42),
    lineHeight: moderateScale(22, 0.42),
    fontWeight: '700',
    color: '#5f463b',
    textAlign: 'center',
  },
  alarmModeBody: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(6),
    marginBottom: verticalScale(14),
    fontSize: moderateScale(11.5, 0.38),
    lineHeight: moderateScale(16, 0.38),
    color: '#7a7069',
    textAlign: 'center',
    paddingHorizontal: scale(6),
  },
  secondTrayPromptHint: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(12),
    fontSize: moderateScale(12, 0.35),
    lineHeight: moderateScale(16, 0.35),
    fontWeight: '700',
    color: '#b46a49',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  alarmModeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(12),
    borderRadius: scale(22),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(13),
    borderWidth: 1,
  },
  alarmModeOptionSoft: {
    backgroundColor: '#fffefd',
    borderColor: 'rgba(230,221,213,0.9)',
  },
  alarmModeOptionStrong: {
    marginTop: verticalScale(10),
    backgroundColor: '#fffefd',
    borderColor: 'rgba(230,221,213,0.9)',
  },
  alarmModeOptionSelected: {
    borderColor: '#db7a3a',
    backgroundColor: '#ffe6da',
    transform: [{ scale: 0.985 }],
    shadowColor: '#db7a3a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 3,
  },
  alarmModeOptionIcon: {
    width: scale(40),
    height: scale(40),
    borderRadius: scale(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  alarmModeOptionIconSoft: {
    backgroundColor: '#f4efea',
  },
  alarmModeOptionIconStrong: {
    backgroundColor: '#f4efea',
  },
  alarmModeOptionIconSelected: {
    backgroundColor: '#f7c7b4',
  },
  alarmModeOptionText: {
    flex: 1,
  },
  alarmModeOptionTitle: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(14, 0.4),
    lineHeight: moderateScale(18, 0.4),
    fontWeight: '800',
    color: '#3e3732',
  },
  alarmModeOptionHint: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(2),
    fontSize: moderateScale(10.2, 0.36),
    lineHeight: moderateScale(13, 0.36),
    color: '#8a7f77',
  },
  completionPrompt: {
    borderColor: '#cfe4c7',
    shadowColor: '#4c8b42',
  },
  removalPrompt: {
    borderColor: '#ffd7ba',
    shadowColor: '#cd6b2c',
  },
  completionPromptBadge: {
    backgroundColor: '#5f9d4f',
    shadowColor: '#4a873e',
  },
  removalPromptBadge: {
    backgroundColor: '#ec7b34',
    shadowColor: '#ce6726',
  },
  completionPromptTitle: {
    color: '#46873b',
  },
  removalPromptTitle: {
    color: '#d86a1f',
  },
  alarmButton: {
    marginTop: verticalScale(isVeryCompactHeight ? 5 : 8),
    minHeight: verticalScale(isVeryCompactHeight ? 34 : 40),
    borderRadius: scale(22),
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: scale(8),
    paddingHorizontal: scale(isVeryCompactHeight ? 14 : 16),
    paddingVertical: verticalScale(isVeryCompactHeight ? 7 : 10),
    backgroundColor: '#e35d33',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
    shadowColor: '#d45c35',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 5,
  },
  alarmButtonText: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(isVeryCompactHeight ? 12 : 14, 0.4),
    fontWeight: '700',
    color: '#fffaf6',
    letterSpacing: 0.2,
  },
});
