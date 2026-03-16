import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import TimerCircle from '../components/TimerCircle';
import FoodSelector from '../components/FoodSelector';
import CookingLevelSelector from '../components/CookingLevelSelector';
import OvenSettings from '../components/OvenSettings';
import StartButton from '../components/StartButton';
import { cookingDatabase } from '../data/cookingDatabase';

const warningSoundAsset = require('../assets/warning-alarm.wav');
const completeSoundAsset = require('../assets/complete-alarm.wav');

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
const formatSecondTrayPrompt = (foodName) => `Put ${foodName} in the oven`;
const getSecondTrayCountdownSeconds = ({ remainingSeconds, totalSeconds, secondTrayDelaySeconds }) => {
  if (!Number.isFinite(secondTrayDelaySeconds)) {
    return null;
  }

  return Math.max(0, remainingSeconds - (totalSeconds - secondTrayDelaySeconds));
};

export default function HomeScreen() {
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
  const intervalRef = useRef(null);
  const warningSoundRef = useRef(null);
  const secondTrayAlarmRef = useRef(null);
  const completionAlarmRef = useRef(null);
  const completeSoundRef = useRef(null);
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
      compatibleFoods,
    };
  }, [databaseKey, selectedLevel]);

  const totalSeconds = selectedSettings.time * 60;
  const statusText = isComplete
    ? 'Done'
    : isRunning
      ? 'Cooking in progress'
      : hasStarted
        ? 'Paused'
        : 'Ready to start';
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
    ? 'Cooking complete. Remove food from oven'
    : isSecondTrayPhase && selectedSecondTrayFood
      ? 'Cooking both trays'
      : null;

  const cleanupSound = async (soundRef) => {
    if (soundRef.current) {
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
      let sound = ref.current;

      if (!sound) {
        sound = await loadSound(asset, ref, { isLooping: true });
      }

      await sound.setIsLoopingAsync(true);
      await sound.setPositionAsync(0);
      await sound.playAsync();
    } catch (error) {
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

  useEffect(() => {
    Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
    }).catch(() => {});

    loadSound(warningSoundAsset, secondTrayAlarmRef, { isLooping: true }).catch(() => {});
    loadSound(completeSoundAsset, completionAlarmRef, { isLooping: true }).catch(() => {});

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }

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
    setIsComplete(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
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

    intervalRef.current = setInterval(() => {
      setRemainingSeconds((current) => {
        if (current <= 1) {
          if (selectedSecondTrayFood && !isSecondTrayPhase) {
            stopWarningAlarm();
            setIsSecondTrayPhase(true);
            setIsSecondTrayAdded(false);
            setIsSecondTrayAlertVisible(false);
            return 10 * 60;
          }

          clearInterval(intervalRef.current);
          intervalRef.current = null;
          setIsRunning(false);
          setIsComplete(true);
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isRunning, isSecondTrayPhase, selectedFood, selectedSecondTrayFood]);

  useEffect(() => {
    if (!isRunning || finalMinuteAlarmStarted || finalMinuteAlarmStopped || remainingSeconds > 60) {
      return;
    }

    setFinalMinuteAlarmStarted(true);
    playAlarm(warningSoundAsset, warningSoundRef);
  }, [finalMinuteAlarmStarted, finalMinuteAlarmStopped, isRunning, remainingSeconds]);

  const handleFoodSelect = (foodName) => {
    const foodKey = getDatabaseKeyFromFoodName(foodName);
    const nextLow = cookingDatabase[foodKey]?.temps?.low || {};

    stopWarningAlarm();
    stopSecondTrayAlarm();
    setSelectedFood(foodName);
    setSelectedLevel('low');
    setIsRunning(false);
    setHasStarted(false);
    setIsComplete(false);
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
    stopCompletionAlarm();
    setRemainingSeconds((nextLow.time ?? 0) * 60);
  };

  const handleLevelSelect = (level) => {
    setSelectedLevel(level);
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
    stopSecondTrayAlarm();
    stopCompletionAlarm();
  };

  const handleSecondTraySelect = (option) => {
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setSelectedSecondTrayFood(option);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    stopSecondTrayAlarm();
    stopCompletionAlarm();
  };

  const handleSecondTrayAdded = () => {
    if (!isSecondTrayAlertVisible) {
      return;
    }

    stopSecondTrayAlarm();
    setIsSecondTrayAdded(true);
    setIsSecondTrayAlertVisible(false);
  };

  const handleCompletionConfirmed = () => {
    if (!isCompletionAlertVisible) {
      return;
    }

    stopCompletionAlarm();
    setIsCompletionConfirmed(true);
    setIsCompletionAlertVisible(false);
  };

  const handleStart = () => {
    setRemainingSeconds((current) => {
      if (isComplete || current <= 0 || !hasStarted) {
        return totalSeconds;
      }

      return current;
    });
    setIsComplete(false);
    setFinalMinuteAlarmStopped(false);
    setHasStarted(true);
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
    stopWarningAlarm();
  };

  const handleStopFinalMinuteAlarm = () => {
    stopWarningAlarm();
    setFinalMinuteAlarmStopped(true);
  };

  const handleRestart = () => {
    setIsRunning(false);
    setHasStarted(false);
    setIsComplete(false);
    setFinalMinuteAlarmStarted(false);
    setFinalMinuteAlarmStopped(false);
    setIsSecondTrayPhase(false);
    setIsSecondTrayAdded(false);
    setIsSecondTrayAlertVisible(false);
    setHasShownSecondTrayAlert(false);
    setIsCompletionAlertVisible(false);
    setHasShownCompletionAlert(false);
    setIsCompletionConfirmed(false);
    stopWarningAlarm();
    stopSecondTrayAlarm();
    stopCompletionAlarm();
    setRemainingSeconds(totalSeconds);
  };

  return (
    <View style={styles.content}>
      <View style={styles.topBar}>
        <View style={styles.topIconWrap}>
          <MaterialCommunityIcons name="pot-steam-outline" size={30} color="#3391f0" />
        </View>
        <View style={styles.topIconWrap}>
          <Ionicons name="settings-outline" size={20} color="#403e3c" />
        </View>
      </View>

      <Text style={styles.title}>Oven Timer</Text>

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

        <FoodSelector foods={foods} selectedFood={selectedFood} onSelect={handleFoodSelect} />
        <CookingLevelSelector selectedLevel={selectedLevel} onSelect={handleLevelSelect} />
        <OvenSettings
          settings={selectedSettings}
          foodName={selectedFood}
          isComplete={isComplete}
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
            <Text style={styles.secondTrayPromptTitle}>ADD TRAY NOW</Text>
            <Text style={styles.secondTrayPromptBody}>{formatSecondTrayPrompt(selectedSecondTrayFood.food)}</Text>
            <Text style={styles.secondTrayPromptHint}>Tap to confirm</Text>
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
            <Text style={[styles.secondTrayPromptTitle, styles.completionPromptTitle]}>COOKING COMPLETE</Text>
            <Text style={styles.secondTrayPromptBody}>Remove food from oven</Text>
            <Text style={styles.secondTrayPromptHint}>Tap to confirm</Text>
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
            <Text style={styles.alarmButtonText}>Stop Alarm</Text>
          </TouchableOpacity>
        ) : null}
      </View>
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
