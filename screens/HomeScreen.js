import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
  cancelCookingNotifications,
  COOKING_NOTIFICATION_TYPES,
  getLastNotificationResponse,
  isAppActive,
  scheduleCookingNotifications,
} from '../notifications/localNotifications';

const warningSoundAsset = require('../assets/warning-alarm.wav');
const completeSoundAsset = require('../assets/complete-alarm.wav');
const SECOND_TRAY_PHASE_SECONDS = 10 * 60;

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

const LEVEL_KEYS = ['low', 'medium', 'high'];
const getSecondTrayCountdownSeconds = ({ remainingSeconds, totalSeconds, secondTrayDelaySeconds }) => {
  if (!Number.isFinite(secondTrayDelaySeconds)) {
    return null;
  }

  return Math.max(0, remainingSeconds - (totalSeconds - secondTrayDelaySeconds));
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
  const [isSecondTrayAlertVisible, setIsSecondTrayAlertVisible] = useState(false);
  const [hasShownSecondTrayAlert, setHasShownSecondTrayAlert] = useState(false);
  const [isCompletionAlertVisible, setIsCompletionAlertVisible] = useState(false);
  const [hasShownCompletionAlert, setHasShownCompletionAlert] = useState(false);
  const [isCompletionConfirmed, setIsCompletionConfirmed] = useState(false);
  const [isSettingsVisible, setIsSettingsVisible] = useState(false);
  const [appSettings, setAppSettings] = useState(DEFAULT_APP_SETTINGS);
  const [timerStartedAt, setTimerStartedAt] = useState(null);
  const [pausedAt, setPausedAt] = useState(null);
  const [accumulatedPausedMs, setAccumulatedPausedMs] = useState(0);
  const intervalRef = useRef(null);
  const warningSoundRef = useRef(null);
  const secondTrayAlarmRef = useRef(null);
  const completionAlarmRef = useRef(null);
  const completeSoundRef = useRef(null);
  const lastNotificationResponseIdRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);
  const timerStartedAtRef = useRef(timerStartedAt);
  const pausedAtRef = useRef(pausedAt);
  const accumulatedPausedMsRef = useRef(accumulatedPausedMs);
  const isSecondTrayPhaseRef = useRef(isSecondTrayPhase);
  const isSecondTrayAddedRef = useRef(isSecondTrayAdded);
  const hasShownSecondTrayAlertRef = useRef(hasShownSecondTrayAlert);
  const finalMinuteWarningShownRef = useRef(finalMinuteWarningShown);
  const finalMinuteWarningDismissedRef = useRef(finalMinuteWarningDismissed);
  const secondTrayDelaySecondsRef = useRef(null);
  const totalSecondsRef = useRef(null);
  const selectedSecondTrayFoodRef = useRef(selectedSecondTrayFood);
  const databaseKey = getDatabaseKeyFromFoodName(selectedFood);

  const selectedSettings = useMemo(() => {
    const foodData = cookingDatabase[databaseKey] || {};
    const levelData = foodData.temps?.[selectedLevel] || {};
    const mainTime = levelData.time ?? 0;
    const compatibleFoods = Object.entries(cookingDatabase)
      .filter(([foodKey]) => foodKey !== databaseKey)
      .map(([foodKey, candidateFoodData]) => {
        const matchedLevel = LEVEL_KEYS.map((levelKey) => candidateFoodData?.temps?.[levelKey])
          .filter(Boolean)
          .find((candidateLevel) => {
            const candidateTime = candidateLevel.time ?? 0;

            return (
              candidateLevel.mode === levelData.mode &&
              Math.abs((candidateLevel.temperature ?? 0) - (levelData.temperature ?? 0)) <= 15 &&
              Math.abs(candidateTime - mainTime) <= 10 &&
              candidateTime <= mainTime
            );
          });

        if (!matchedLevel) {
          return null;
        }

        return {
          food: formatFoodName(foodKey),
          time: matchedLevel.time ?? 0,
          delay: Math.max(0, mainTime - (matchedLevel.time ?? 0)),
        };
      })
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
  const secondTrayDelaySeconds = (selectedSecondTrayFood?.delay ?? 0) * 60;
  const secondTrayCountdownSeconds = selectedSecondTrayFood
    ? getSecondTrayCountdownSeconds({
        remainingSeconds,
        totalSeconds,
        secondTrayDelaySeconds,
      })
    : null;
  const shouldShowSecondTrayPrompt =
    Boolean(selectedSecondTrayFood) && !isSecondTrayPhase && !isComplete && secondTrayCountdownSeconds === 0;
  const shouldShowSecondTrayCenterAlert = isSecondTrayAlertVisible && !isSecondTrayAdded;
  const secondTrayStatus = isSecondTrayAdded ? 'added' : 'waiting';
  const shouldShowCompletionAlert = isCompletionAlertVisible && !isCompletionConfirmed;
  const guidanceMessage = isCompletionConfirmed
    ? null
    : isComplete
    ? t('guidance.cookingComplete')
    : isSecondTrayPhase && selectedSecondTrayFood
      ? t('guidance.cookingBothTrays')
      : null;

  timerStartedAtRef.current = timerStartedAt;
  pausedAtRef.current = pausedAt;
  accumulatedPausedMsRef.current = accumulatedPausedMs;
  isSecondTrayPhaseRef.current = isSecondTrayPhase;
  isSecondTrayAddedRef.current = isSecondTrayAdded;
  hasShownSecondTrayAlertRef.current = hasShownSecondTrayAlert;
  finalMinuteWarningShownRef.current = finalMinuteWarningShown;
  finalMinuteWarningDismissedRef.current = finalMinuteWarningDismissed;
  secondTrayDelaySecondsRef.current = secondTrayDelaySeconds;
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
        isSecondTrayPhase: false,
        isComplete: false,
        elapsedPrimarySeconds: 0,
      };
    }

    const elapsedSeconds = Math.floor(getElapsedMs(referenceTime) / 1000);

    if (selectedSecondTrayFoodRef.current) {
      if (elapsedSeconds < totalSecondsRef.current) {
        return {
          remainingSeconds: Math.max(totalSecondsRef.current - elapsedSeconds, 0),
          isSecondTrayPhase: false,
          isComplete: false,
          elapsedPrimarySeconds: elapsedSeconds,
        };
      }

      const secondTrayElapsedSeconds = elapsedSeconds - totalSecondsRef.current;

      if (secondTrayElapsedSeconds < SECOND_TRAY_PHASE_SECONDS) {
        return {
          remainingSeconds: Math.max(SECOND_TRAY_PHASE_SECONDS - secondTrayElapsedSeconds, 0),
          isSecondTrayPhase: true,
          isComplete: false,
          elapsedPrimarySeconds: totalSecondsRef.current,
        };
      }

      return {
        remainingSeconds: 0,
        isSecondTrayPhase: true,
        isComplete: true,
        elapsedPrimarySeconds: totalSecondsRef.current,
      };
    }

    return {
      remainingSeconds: Math.max(totalSecondsRef.current - elapsedSeconds, 0),
      isSecondTrayPhase: false,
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

  const stopAllAlarms = async () => {
    await Promise.all([
      stopAlarm(warningSoundRef),
      stopAlarm(secondTrayAlarmRef),
      stopAlarm(completionAlarmRef),
    ]);
    setFinalMinuteAlarmStarted(false);
    console.log('FOREGROUND in-app alarm stopped');
  };

  const syncTimerFromClock = async (referenceTime = Date.now()) => {
    const snapshot = deriveTimerSnapshot(referenceTime);
    const wasInSecondTrayPhase = isSecondTrayPhaseRef.current;

    setRemainingSeconds(snapshot.remainingSeconds);
    setIsSecondTrayPhase(snapshot.isSecondTrayPhase);

    if (
      !snapshot.isSecondTrayPhase &&
      selectedSecondTrayFoodRef.current &&
      !isSecondTrayAddedRef.current &&
      !hasShownSecondTrayAlertRef.current
    ) {
      const secondTrayReached =
        Number.isFinite(secondTrayDelaySecondsRef.current) &&
        snapshot.elapsedPrimarySeconds >= secondTrayDelaySecondsRef.current;

      if (secondTrayReached) {
        setHasShownSecondTrayAlert(true);
        setIsSecondTrayAlertVisible(true);
      }
    }

    if (!wasInSecondTrayPhase && snapshot.isSecondTrayPhase) {
      await stopWarningAlarm();
      setIsSecondTrayAdded(false);
      setIsSecondTrayAlertVisible(false);
    }

    if (snapshot.isComplete) {
      setRemainingSeconds(0);
      setIsRunning(false);
      setIsComplete(true);
      setPausedAt(null);
    }
  };

  const getNotificationSchedule = (nextRemainingSeconds) => {
    return {
      secondTraySeconds: selectedSecondTrayFood && !isSecondTrayAdded ? secondTrayCountdownSeconds : null,
      totalSeconds: nextRemainingSeconds,
      finishTimestamp: Date.now() + nextRemainingSeconds * 1000,
    };
  };

  useEffect(() => {
    loadAppSettings().then((storedSettings) => {
      setLanguage(storedSettings.language || 'en');
      setAppSettings(storedSettings);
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

    loadSound(warningSoundAsset, secondTrayAlarmRef, { isLooping: true }).catch(() => {});
    loadSound(completeSoundAsset, completionAlarmRef, { isLooping: true }).catch(() => {});

    const appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      const wasBackgrounded = appStateRef.current.match(/inactive|background/);
      appStateRef.current = nextAppState;

      if (wasBackgrounded && nextAppState === 'active') {
        stopAllAlarms();
        syncTimerFromClock();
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
        setIsRunning(false);
        setIsComplete(true);
        setHasShownCompletionAlert(true);
        setIsCompletionAlertVisible(true);
      }
    };

    const notificationSubscription = addNotificationResponseListener((response) => {
      applyNotificationResponse(response).catch((error) => {
        console.warn('Unable to apply notification response', error);
      });
    });

    const notificationReceivedSubscription = addNotificationReceivedListener(async (notification) => {
      const notificationType = notification.request.content.data?.type;

      if (notificationType === COOKING_NOTIFICATION_TYPES.secondTray) {
        await stopAllAlarms();
        setHasShownSecondTrayAlert(true);
        setIsSecondTrayAlertVisible(true);
        await playAlarm(warningSoundAsset, secondTrayAlarmRef);
      }

      if (notificationType === COOKING_NOTIFICATION_TYPES.finalMinute) {
        await stopAllAlarms();
        if (finalMinuteWarningDismissedRef.current) {
          return;
        }

        setFinalMinuteWarningShown(true);
        setFinalMinuteAlarmStarted(true);
        await playAlarm(warningSoundAsset, warningSoundRef);
      }

      if (notificationType === COOKING_NOTIFICATION_TYPES.complete) {
        await stopAllAlarms();
        setIsRunning(false);
        setIsComplete(true);
        setHasShownCompletionAlert(true);
        setIsCompletionAlertVisible(true);
        await playAlarm(completeSoundAsset, completionAlarmRef);
      }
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

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }

      appStateSubscription.remove();
      notificationSubscription.remove();
      notificationReceivedSubscription.remove();
      cleanupSound(warningSoundRef);
      cleanupSound(secondTrayAlarmRef);
      cleanupSound(completionAlarmRef);
      cleanupSound(completeSoundRef);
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
    setIsSecondTrayAdded(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    setTimerStartedAt(null);
    setPausedAt(null);
    setAccumulatedPausedMs(0);
  }, [selectedFood, selectedLevel, totalSeconds, isRunning, hasStarted]);

  useEffect(() => {
    if (!selectedSecondTrayFood || isSecondTrayPhase || isComplete || hasShownSecondTrayAlert) {
      return;
    }

    if (secondTrayCountdownSeconds !== null && secondTrayCountdownSeconds <= 0) {
      setHasShownSecondTrayAlert(true);
      setIsSecondTrayAlertVisible(true);
      playAlarm(warningSoundAsset, secondTrayAlarmRef);
    }
  }, [
    hasShownSecondTrayAlert,
    isComplete,
    isSecondTrayPhase,
    secondTrayCountdownSeconds,
    selectedSecondTrayFood,
  ]);

  useEffect(() => {
    if (!isComplete || hasShownCompletionAlert) {
      return;
    }

    setHasShownCompletionAlert(true);
    setIsCompletionAlertVisible(true);
    playAlarm(completeSoundAsset, completionAlarmRef);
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
    hasShownSecondTrayAlert,
    secondTrayDelaySeconds,
  ]);

  const handleFoodSelect = (foodName) => {
    if (isRunning) {
      return;
    }

    const foodKey = getDatabaseKeyFromFoodName(foodName);
    const nextLow = cookingDatabase[foodKey]?.temps?.low || {};

    cancelCookingNotifications();
    stopWarningAlarm();
    stopSecondTrayAlarm();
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
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    setTimerStartedAt(null);
    setPausedAt(null);
    setAccumulatedPausedMs(0);
    stopCompletionAlarm();
    setRemainingSeconds((nextLow.time ?? 0) * 60);
  };

  const handleLevelSelect = (level) => {
    if (isRunning) {
      return;
    }

    cancelCookingNotifications();
    setSelectedLevel(level);
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setFinalMinuteWarningShown(false);
    setFinalMinuteWarningDismissed(false);
    setSelectedSecondTrayFood(null);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    setTimerStartedAt(null);
    setPausedAt(null);
    setAccumulatedPausedMs(0);
    stopSecondTrayAlarm();
    stopCompletionAlarm();
  };

  const handleSecondTraySelect = (option) => {
    if (isRunning) {
      return;
    }

    cancelCookingNotifications();
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setFinalMinuteWarningShown(false);
    setFinalMinuteWarningDismissed(false);
    setSelectedSecondTrayFood(option);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    setTimerStartedAt(null);
    setPausedAt(null);
    setAccumulatedPausedMs(0);
    stopSecondTrayAlarm();
    stopCompletionAlarm();
  };

  const handleSecondTrayAdded = async () => {
    if (!isSecondTrayAlertVisible) {
      return;
    }

    await stopAllAlarms();
    cancelCookingNotifications();
    await stopSecondTrayAlarm();
    setIsSecondTrayAdded(true);
    setIsSecondTrayAlertVisible(false);

    if (isRunning) {
      scheduleCookingNotifications({
        ...getNotificationSchedule(remainingSeconds),
        secondTraySeconds: null,
      }).catch((error) => {
        console.warn('Unable to reschedule cooking notifications', error);
      });

      if (remainingSeconds <= 60 && isAppActive()) {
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
    cancelCookingNotifications();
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
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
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

  const handleStart = async () => {
    const isNewSession = !hasStarted || isComplete || !timerStartedAt;
    const nextRemainingSeconds =
      isComplete || remainingSeconds <= 0 || !hasStarted ? totalSeconds : remainingSeconds;
    const isResuming = hasStarted && !isComplete && pausedAt;
    const nextStartedAt = isNewSession ? Date.now() : timerStartedAt;
    const nextAccumulatedPausedMs = isResuming ? accumulatedPausedMs + (Date.now() - pausedAt) : accumulatedPausedMs;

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
      secondTraySeconds:
        selectedSecondTrayFood && !isSecondTrayAdded && !isSecondTrayPhase ? secondTrayCountdownSeconds : null,
      totalSeconds: nextRemainingSeconds,
      finishTimestamp,
    }).catch((error) => {
      console.warn('Unable to schedule cooking notifications', error);
    });

    if (nextRemainingSeconds <= 60 && isAppActive()) {
      await triggerImmediateFinalMinuteWarning();
    }
  };

  const handlePause = async () => {
    await stopAllAlarms();
    cancelCookingNotifications();
    setIsRunning(false);
    setPausedAt(Date.now());
    await stopWarningAlarm();
  };

  const handleStopFinalMinuteAlarm = async () => {
    await stopAllAlarms();
    await stopWarningAlarm();
    setFinalMinuteAlarmStopped(true);
    setFinalMinuteWarningDismissed(true);
  };

  const handleRestart = async () => {
    await stopAllAlarms();
    cancelCookingNotifications();
    setIsRunning(false);
    setHasStarted(false);
    setIsComplete(false);
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setFinalMinuteWarningShown(false);
    setFinalMinuteWarningDismissed(false);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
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

    if (key === 'language') {
      setLanguage(value);
    }

    setAppSettings(nextSettings);
    await saveAppSettings(nextSettings);
  };

  return (
    <View style={styles.content}>
      <View style={styles.topBar}>
        <View style={styles.topIconWrap}>
          <MaterialCommunityIcons name="pot-steam-outline" size={30} color="#3391f0" />
        </View>
        <TouchableOpacity
          activeOpacity={isRunning ? 1 : 0.86}
          disabled={isRunning}
          onPress={() => setIsSettingsVisible(true)}
          style={[styles.topIconWrap, isRunning && styles.topIconWrapDisabled]}
        >
          <Ionicons name="settings-outline" size={20} color="#403e3c" />
        </TouchableOpacity>
      </View>

      <Text style={styles.title}>{t('app.title')}</Text>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.mainContent}
        contentContainerStyle={styles.mainContentContainer}
      >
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
              <MaterialCommunityIcons name="alarm-light" size={28} color="#fff8f2" />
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

      {shouldShowCompletionAlert ? (
        <View style={styles.secondTrayAlertOverlay}>
          <View style={styles.secondTrayAlertBackdrop} />
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={handleCompletionConfirmed}
            style={[styles.secondTrayPrompt, styles.completionPrompt]}
          >
            <View style={[styles.secondTrayPromptBadge, styles.completionPromptBadge]}>
              <MaterialCommunityIcons name="check-bold" size={28} color="#fff8f2" />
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

        {finalMinuteAlarmStarted ? (
          <TouchableOpacity activeOpacity={0.9} onPress={handleStopFinalMinuteAlarm} style={styles.alarmButton}>
            <MaterialCommunityIcons name="alarm-off" size={18} color="#fffaf6" />
            <Text style={styles.alarmButtonText}>{t('buttons.stopAlarm')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <SettingsScreen
        visible={isSettingsVisible}
        onClose={() => setIsSettingsVisible(false)}
        settings={appSettings}
        onUpdateSetting={handleUpdateSetting}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: '#f8f4f1',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  topIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    shadowColor: '#b2a39b',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  topIconWrapDisabled: {
    opacity: 0.42,
  },
  title: {
    textAlign: 'center',
    fontSize: 28,
    fontWeight: '700',
    color: '#403e3c',
    marginTop: 4,
    marginBottom: 8,
    letterSpacing: -0.4,
  },
  mainContent: {
    flex: 1,
  },
  mainContentContainer: {
    paddingBottom: 18,
  },
  bottomActions: {
    paddingTop: 8,
    paddingBottom: 2,
  },
  guidanceBox: {
    minHeight: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    paddingHorizontal: 12,
  },
  guidanceText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: '#8c8580',
    textAlign: 'center',
    letterSpacing: 0.1,
  },
  secondTrayPrompt: {
    width: '100%',
    maxWidth: 316,
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 22,
    borderRadius: 30,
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
    paddingHorizontal: 24,
    zIndex: 8,
  },
  secondTrayAlertBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(76, 32, 17, 0.24)',
  },
  secondTrayPromptBadge: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#ea5c2a',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: '#d45022',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 7,
  },
  secondTrayPromptTitle: {
    fontSize: 26,
    lineHeight: 30,
    fontWeight: '900',
    color: '#d94b1e',
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  secondTrayPromptBody: {
    marginTop: 10,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    color: '#5f463b',
    textAlign: 'center',
  },
  secondTrayPromptHint: {
    marginTop: 12,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    color: '#b46a49',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  completionPrompt: {
    borderColor: '#cfe4c7',
    shadowColor: '#4c8b42',
  },
  completionPromptBadge: {
    backgroundColor: '#5f9d4f',
    shadowColor: '#4a873e',
  },
  completionPromptTitle: {
    color: '#46873b',
  },
  alarmButton: {
    marginTop: 8,
    height: 40,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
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
    fontSize: 14,
    fontWeight: '700',
    color: '#fffaf6',
    letterSpacing: 0.2,
  },
});
