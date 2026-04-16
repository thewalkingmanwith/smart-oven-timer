import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { t } from '../locales/i18n';
import { DEFAULT_APP_SETTINGS } from '../storage/appSettings';
import {
  addPersistentAlertStoppedListener,
  addPersistentAlertTriggeredListener,
  arePersistentAlertNotificationsEnabled,
  cancelPersistentAlerts,
  canDrawPersistentAlertOverlays,
  canScheduleExactPersistentAlerts,
  canUsePersistentAlertFullScreenIntent,
  getActivePersistentAlert,
  isIgnoringPersistentAlertBatteryOptimizations,
  isPersistentAlertsAvailable,
  openExactAlarmSettings,
  openPersistentAlertBatteryOptimizationSettings,
  openPersistentAlertFullScreenIntentSettings,
  openPersistentAlertNotificationSettings,
  openPersistentAlertOverlaySettings,
  schedulePersistentAlerts,
  stopPersistentAlert,
} from './persistentAlerts';
import {
  dismissSystemClockAlarms,
  isSystemClockAlarmAvailable,
  scheduleSystemClockAlarms,
} from './systemClockAlarms';

const DEFAULT_ANDROID_CHANNEL_ID = 'timer-alerts-v2';
const LEGACY_ANDROID_CHANNEL_IDS = ['timer-alerts'];
const COOKING_NOTIFICATION_IDS = {
  secondTray: 'cooking-second-tray',
  removeSecondTray: 'cooking-remove-second-tray',
  finalMinute: 'cooking-final-minute',
  complete: 'cooking-complete',
};

const COOKING_NOTIFICATION_TYPES = {
  secondTray: 'second-tray',
  removeSecondTray: 'remove-second-tray',
  finalMinute: 'final-minute',
  complete: 'complete',
};

const PERSISTENT_ALERT_TYPES = new Set([
  COOKING_NOTIFICATION_TYPES.secondTray,
  COOKING_NOTIFICATION_TYPES.removeSecondTray,
  COOKING_NOTIFICATION_TYPES.finalMinute,
]);
const SYSTEM_CLOCK_ALERT_TYPES = new Set([
  COOKING_NOTIFICATION_TYPES.secondTray,
  COOKING_NOTIFICATION_TYPES.removeSecondTray,
  COOKING_NOTIFICATION_TYPES.finalMinute,
]);
const KNOWN_SYSTEM_CLOCK_ALARM_LABELS = Object.values(COOKING_NOTIFICATION_TYPES).map((type) => `OvenTimer::${type}`);
let currentAppState = AppState.currentState;
let appStateSubscription = null;
let scheduledNotificationIds = {
  [COOKING_NOTIFICATION_TYPES.secondTray]: null,
  [COOKING_NOTIFICATION_TYPES.removeSecondTray]: null,
  [COOKING_NOTIFICATION_TYPES.finalMinute]: null,
  [COOKING_NOTIFICATION_TYPES.complete]: null,
};
let scheduledSystemClockAlarmLabels = [];
const noopSubscription = { remove() {} };
const SYSTEM_CLOCK_ALARM_LABELS_KEY = 'smart-oven-system-clock-alarm-labels';

async function loadStoredSystemClockAlarmLabels() {
  try {
    const value = await AsyncStorage.getItem(SYSTEM_CLOCK_ALARM_LABELS_KEY);
    if (!value) {
      return [];
    }

    const parsedValue = JSON.parse(value);
    return Array.isArray(parsedValue) ? parsedValue.filter(Boolean) : [];
  } catch (error) {
    console.warn('Unable to load system clock alarm labels', error);
    return [];
  }
}

async function saveStoredSystemClockAlarmLabels(labels) {
  try {
    if (!Array.isArray(labels) || labels.length === 0) {
      await AsyncStorage.removeItem(SYSTEM_CLOCK_ALARM_LABELS_KEY);
      return;
    }

    await AsyncStorage.setItem(SYSTEM_CLOCK_ALARM_LABELS_KEY, JSON.stringify(labels));
  } catch (error) {
    console.warn('Unable to save system clock alarm labels', error);
  }
}

function buildAndroidCookingAlerts({
  now,
  secondTrayDelaySeconds,
  secondTrayRemovalSeconds,
  cookingDurationSeconds,
  resolvedFinishTimestamp,
  finalMinuteTimestamp,
  settings,
  useSystemClockAlarms,
}) {
  const alerts = [];
  const shouldPlaySound = settings.alarmSound;
  const shouldVibrate = settings.vibration;

  if (settings.secondTrayReminder && Number.isFinite(secondTrayDelaySeconds) && secondTrayDelaySeconds > 0) {
    alerts.push({
      type: COOKING_NOTIFICATION_TYPES.secondTray,
      title: t('notifications.secondTray.title'),
      body: t('notifications.secondTray.body'),
      severity: 'warning',
      playSound: shouldPlaySound,
      vibrate: shouldVibrate,
      triggerAtMs: now + secondTrayDelaySeconds * 1000,
    });
  }

  if (settings.secondTrayReminder && Number.isFinite(secondTrayRemovalSeconds) && secondTrayRemovalSeconds > 0) {
    alerts.push({
      type: COOKING_NOTIFICATION_TYPES.removeSecondTray,
      title: t('notifications.removeSecondTray.title'),
      body: t('notifications.removeSecondTray.body'),
      severity: 'warning',
      playSound: shouldPlaySound,
      vibrate: shouldVibrate,
      triggerAtMs: now + secondTrayRemovalSeconds * 1000,
    });
  }

  if (settings.oneMinuteWarning && cookingDurationSeconds > 60) {
    alerts.push({
      type: COOKING_NOTIFICATION_TYPES.finalMinute,
      title: t('notifications.finalMinute.title'),
      body: t('notifications.finalMinute.body'),
      severity: 'warning',
      playSound: shouldPlaySound,
      vibrate: shouldVibrate,
      triggerAtMs: finalMinuteTimestamp,
    });
  } else if (settings.oneMinuteWarning) {
    alerts.push({
      type: COOKING_NOTIFICATION_TYPES.finalMinute,
      title: t('notifications.finalMinute.title'),
      body: t('notifications.finalMinute.body'),
      severity: 'warning',
      playSound: shouldPlaySound,
      vibrate: shouldVibrate,
      triggerAtMs: now,
    });
  }

  if (settings.cookingFinishedNotification && !useSystemClockAlarms) {
    alerts.push({
      type: COOKING_NOTIFICATION_TYPES.complete,
      title: t('notifications.complete.title'),
      body: t('notifications.complete.body'),
      severity: 'alarm',
      playSound: false,
      vibrate: shouldVibrate,
      triggerAtMs: resolvedFinishTimestamp,
    });
  }

  return alerts;
}

async function scheduleExpoAlert(alert, channelId = DEFAULT_ANDROID_CHANNEL_ID) {
  const identifier = await Notifications.scheduleNotificationAsync({
    content: {
      title: alert.title,
      body: alert.body,
      sound: alert.playSound ? 'default' : undefined,
      data: {
        type: alert.type,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(alert.triggerAtMs),
      channelId,
    },
  }).catch(() => null);

  if (identifier) {
    scheduledNotificationIds[alert.type] = identifier;
  }

  return identifier;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: currentAppState !== 'active',
    shouldShowList: currentAppState !== 'active',
    shouldPlaySound: currentAppState !== 'active',
    shouldSetBadge: false,
  }),
});

export async function initializeNotifications() {
  if (!appStateSubscription) {
    appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      currentAppState = nextAppState;
    });
  }

  if (Platform.OS === 'android') {
    await Promise.all(
      LEGACY_ANDROID_CHANNEL_IDS.map((channelId) =>
        Notifications.deleteNotificationChannelAsync(channelId).catch(() => {})
      )
    );

    await Notifications.setNotificationChannelAsync(DEFAULT_ANDROID_CHANNEL_ID, {
      name: 'Timer alerts',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      enableVibrate: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
}

export async function requestNotificationPermissions() {
  if (Platform.OS === 'web') {
    return false;
  }

  const currentPermissions = await Notifications.getPermissionsAsync();

  if (currentPermissions.granted || currentPermissions.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }

  const requestedPermissions = await Notifications.requestPermissionsAsync();

  return (
    requestedPermissions.granted ||
    requestedPermissions.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

export async function scheduleLocalNotification({ title, body, seconds }) {
  if (Platform.OS === 'web') {
    return null;
  }

  const delayInSeconds = Number(seconds);

  if (!title || !body || !Number.isFinite(delayInSeconds) || delayInSeconds < 0) {
    throw new Error('scheduleLocalNotification requires title, body, and a non-negative seconds value.');
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: delayInSeconds,
      channelId: Platform.OS === 'android' ? DEFAULT_ANDROID_CHANNEL_ID : undefined,
    },
  });
}

export async function scheduleCookingNotifications({
  secondTraySeconds,
  removeSecondTraySeconds,
  totalSeconds,
  finishTimestamp,
  settings = DEFAULT_APP_SETTINGS,
  useSystemClockAlarms = true,
  syncSystemClockAlarms = false,
}) {
  if (Platform.OS === 'web') {
    return [];
  }

  const cookingDurationSeconds = Number(totalSeconds);
  const secondTrayDelaySeconds =
    secondTraySeconds === null || secondTraySeconds === undefined ? null : Number(secondTraySeconds);
  const secondTrayRemovalSeconds =
    removeSecondTraySeconds === null || removeSecondTraySeconds === undefined
      ? null
      : Number(removeSecondTraySeconds);
  const explicitFinishTimestamp = Number(finishTimestamp);

  if (!Number.isFinite(cookingDurationSeconds) || cookingDurationSeconds <= 0) {
    throw new Error('scheduleCookingNotifications requires a positive totalSeconds value.');
  }

  const now = Date.now();
  const resolvedFinishTimestamp =
    Number.isFinite(explicitFinishTimestamp) && explicitFinishTimestamp > now
      ? explicitFinishTimestamp
      : now + cookingDurationSeconds * 1000;
  const finalMinuteTimestamp = resolvedFinishTimestamp - 60 * 1000;
  await cancelCookingNotifications({ includeSystemClockAlarms: syncSystemClockAlarms });

  if (Platform.OS === 'android') {
    const alerts = buildAndroidCookingAlerts({
      now,
      secondTrayDelaySeconds,
      secondTrayRemovalSeconds,
      cookingDurationSeconds,
      resolvedFinishTimestamp,
      finalMinuteTimestamp,
      settings,
      useSystemClockAlarms,
    });

    if (alerts.length === 0) {
      return [];
    }

    const persistentCandidateAlerts = alerts.filter((alert) => PERSISTENT_ALERT_TYPES.has(alert.type));
    const expoFallbackAlerts = alerts.filter((alert) => !persistentCandidateAlerts.some((candidate) => candidate.type === alert.type));

    let persistentAlertsScheduled = false;

    if (persistentCandidateAlerts.length > 0 && isPersistentAlertsAvailable()) {
      persistentAlertsScheduled = await schedulePersistentAlerts(persistentCandidateAlerts)
        .then(() => true)
        .catch(() => false);
    }

    const alertsNeedingExpoFallback = persistentAlertsScheduled
      ? expoFallbackAlerts
      : [...persistentCandidateAlerts, ...expoFallbackAlerts];

    if (alertsNeedingExpoFallback.length > 0) {
      await Promise.all(alertsNeedingExpoFallback.map((alert) => scheduleExpoAlert(alert)));
    }

    if (useSystemClockAlarms && syncSystemClockAlarms && isSystemClockAlarmAvailable()) {
      const storedSystemClockAlarmLabels = await loadStoredSystemClockAlarmLabels();
      const systemClockLabelsToDismiss = Array.from(
        new Set([
          ...KNOWN_SYSTEM_CLOCK_ALARM_LABELS,
          ...scheduledSystemClockAlarmLabels,
          ...storedSystemClockAlarmLabels,
        ].filter(Boolean))
      );

      if (systemClockLabelsToDismiss.length > 0) {
        await dismissSystemClockAlarms(systemClockLabelsToDismiss).catch(() => {});
      }

      const systemClockAlerts = alerts.filter((alert) => SYSTEM_CLOCK_ALERT_TYPES.has(alert.type));
      scheduledSystemClockAlarmLabels = await scheduleSystemClockAlarms(systemClockAlerts).catch(() => []);
      await saveStoredSystemClockAlarmLabels(scheduledSystemClockAlarmLabels);
    }

    return alerts.map((alert) => alert.type);
  }

  const requests = [];
  const shouldPlaySound = settings.alarmSound;
  const shouldScheduleSecondTray =
    settings.secondTrayReminder && Number.isFinite(secondTrayDelaySeconds) && secondTrayDelaySeconds > 0;
  const shouldScheduleSecondTrayRemoval =
    settings.secondTrayReminder && Number.isFinite(secondTrayRemovalSeconds) && secondTrayRemovalSeconds > 0;
  const shouldScheduleFinalMinute = settings.oneMinuteWarning;
  const shouldScheduleComplete = settings.cookingFinishedNotification && !useSystemClockAlarms;

  if (shouldScheduleSecondTray) {
    console.log('BACKGROUND notification scheduled with sound', COOKING_NOTIFICATION_TYPES.secondTray);
    requests.push(
      Notifications.scheduleNotificationAsync({
        content: {
          title: t('notifications.secondTray.title'),
          body: t('notifications.secondTray.body'),
          sound: shouldPlaySound ? 'default' : undefined,
          data: {
            type: COOKING_NOTIFICATION_TYPES.secondTray,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(now + secondTrayDelaySeconds * 1000),
          channelId: Platform.OS === 'android' ? DEFAULT_ANDROID_CHANNEL_ID : undefined,
        },
      }).then((identifier) => {
        scheduledNotificationIds[COOKING_NOTIFICATION_TYPES.secondTray] = identifier;
        return identifier;
      })
    );
  }

  if (shouldScheduleFinalMinute && cookingDurationSeconds > 60) {
    console.log(`60s warning scheduled at: ${new Date(finalMinuteTimestamp).toISOString()}`);
    console.log('BACKGROUND notification scheduled with sound', COOKING_NOTIFICATION_TYPES.finalMinute);
    requests.push(
      Notifications.scheduleNotificationAsync({
        content: {
          title: t('notifications.finalMinute.title'),
          body: t('notifications.finalMinute.body'),
          sound: shouldPlaySound ? 'default' : undefined,
          data: {
            type: COOKING_NOTIFICATION_TYPES.finalMinute,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(finalMinuteTimestamp),
          channelId: Platform.OS === 'android' ? DEFAULT_ANDROID_CHANNEL_ID : undefined,
        },
      }).then((identifier) => {
        scheduledNotificationIds[COOKING_NOTIFICATION_TYPES.finalMinute] = identifier;
        return identifier;
      })
    );
  } else if (shouldScheduleFinalMinute) {
    console.log('60s warning immediate');

    if (currentAppState !== 'active') {
      console.log('BACKGROUND notification scheduled with sound', COOKING_NOTIFICATION_TYPES.finalMinute);
      requests.push(
        Notifications.scheduleNotificationAsync({
          content: {
            title: t('notifications.finalMinute.title'),
            body: t('notifications.finalMinute.body'),
            sound: shouldPlaySound ? 'default' : undefined,
            data: {
              type: COOKING_NOTIFICATION_TYPES.finalMinute,
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(now),
            channelId: Platform.OS === 'android' ? DEFAULT_ANDROID_CHANNEL_ID : undefined,
          },
        }).then((identifier) => {
          scheduledNotificationIds[COOKING_NOTIFICATION_TYPES.finalMinute] = identifier;
          return identifier;
        })
      );
    }
  }

  if (shouldScheduleComplete) {
    console.log(`FINISH notification scheduled at: ${new Date(resolvedFinishTimestamp).toISOString()}`);
    console.log('BACKGROUND notification scheduled with sound', COOKING_NOTIFICATION_TYPES.complete);
    requests.push(
      Notifications.scheduleNotificationAsync({
        content: {
          title: t('notifications.complete.title'),
          body: t('notifications.complete.body'),
          sound: shouldPlaySound ? 'default' : undefined,
          data: {
            type: COOKING_NOTIFICATION_TYPES.complete,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(resolvedFinishTimestamp),
          channelId: Platform.OS === 'android' ? DEFAULT_ANDROID_CHANNEL_ID : undefined,
        },
      }).then((identifier) => {
        scheduledNotificationIds[COOKING_NOTIFICATION_TYPES.complete] = identifier;
        return identifier;
      })
    );
  }

  if (shouldScheduleSecondTrayRemoval) {
    requests.push(
      Notifications.scheduleNotificationAsync({
        content: {
          title: t('notifications.removeSecondTray.title'),
          body: t('notifications.removeSecondTray.body'),
          sound: shouldPlaySound ? 'default' : undefined,
          data: {
            type: COOKING_NOTIFICATION_TYPES.removeSecondTray,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(now + secondTrayRemovalSeconds * 1000),
          channelId: Platform.OS === 'android' ? DEFAULT_ANDROID_CHANNEL_ID : undefined,
        },
      }).then((identifier) => {
        scheduledNotificationIds[COOKING_NOTIFICATION_TYPES.removeSecondTray] = identifier;
        return identifier;
      })
    );
  }

  return Promise.all(requests);
}

export async function cancelCookingNotifications({ includeSystemClockAlarms = true } = {}) {
  if (Platform.OS === 'web') {
    return;
  }

  const cancellationTasks = Object.values(COOKING_NOTIFICATION_TYPES).map(async (type) => {
    const identifier = scheduledNotificationIds[type];

    if (!identifier) {
      return;
    }

    await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
    scheduledNotificationIds[type] = null;
  });

  if (Platform.OS === 'android') {
    const storedSystemClockAlarmLabels = await loadStoredSystemClockAlarmLabels();
    const systemClockLabelsToDismiss = Array.from(
      new Set([
        ...KNOWN_SYSTEM_CLOCK_ALARM_LABELS,
        ...scheduledSystemClockAlarmLabels,
        ...storedSystemClockAlarmLabels,
      ].filter(Boolean))
    );

    const androidTasks = [
      cancelPersistentAlerts().catch(() => {}),
      ...cancellationTasks,
    ];

    if (includeSystemClockAlarms) {
      androidTasks.push(dismissSystemClockAlarms(systemClockLabelsToDismiss).catch(() => {}));
    }

    await Promise.all(androidTasks);

    if (includeSystemClockAlarms) {
      scheduledSystemClockAlarmLabels = [];
      await saveStoredSystemClockAlarmLabels([]);
    }
    return;
  }

  await Promise.all(cancellationTasks);
}

export function isAppActive() {
  return currentAppState === 'active';
}

export function addNotificationResponseListener(listener) {
  if (Platform.OS === 'android') {
    return noopSubscription;
  }

  return Notifications.addNotificationResponseReceivedListener(listener);
}

export function addNotificationReceivedListener(listener) {
  if (Platform.OS === 'android') {
    return addPersistentAlertTriggeredListener(listener);
  }

  return Notifications.addNotificationReceivedListener(listener);
}

export async function getLastNotificationResponse() {
  if (Platform.OS === 'web') {
    return null;
  }

  if (Platform.OS === 'android') {
    return null;
  }

  return Notifications.getLastNotificationResponseAsync();
}

export async function getActiveCookingAlert() {
  if (Platform.OS !== 'android') {
    return null;
  }

  return getActivePersistentAlert();
}

export async function stopActiveCookingAlert() {
  if (Platform.OS !== 'android') {
    return;
  }

  await stopPersistentAlert();
}

export function addCookingAlertStoppedListener(listener) {
  if (Platform.OS !== 'android') {
    return noopSubscription;
  }

  return addPersistentAlertStoppedListener(listener);
}

export async function getPersistentAlarmCapabilities() {
  if (Platform.OS !== 'android' || !isPersistentAlertsAvailable()) {
    return {
      available: false,
      exactAlarmAllowed: false,
      ignoringBatteryOptimizations: false,
      fullScreenIntentAllowed: false,
      notificationsEnabled: false,
      overlayAllowed: false,
    };
  }

  const [
    exactAlarmAllowed,
    ignoringBatteryOptimizations,
    fullScreenIntentAllowed,
    notificationsEnabled,
    overlayAllowed,
  ] = await Promise.all([
    canScheduleExactPersistentAlerts().catch(() => false),
    isIgnoringPersistentAlertBatteryOptimizations().catch(() => false),
    canUsePersistentAlertFullScreenIntent().catch(() => false),
    arePersistentAlertNotificationsEnabled().catch(() => false),
    canDrawPersistentAlertOverlays().catch(() => false),
  ]);

  return {
    available: true,
    exactAlarmAllowed,
    ignoringBatteryOptimizations,
    fullScreenIntentAllowed,
    notificationsEnabled,
    overlayAllowed,
  };
}

export async function openPersistentAlarmAccessSettings({
  exactAlarmAllowed,
  fullScreenIntentAllowed,
  ignoringBatteryOptimizations,
  notificationsEnabled,
  overlayAllowed,
}) {
  if (Platform.OS !== 'android') {
    return false;
  }

  if (!notificationsEnabled) {
    return openPersistentAlertNotificationSettings().catch(() => false);
  }

  if (!exactAlarmAllowed) {
    return openExactAlarmSettings().catch(() => false);
  }

  if (!fullScreenIntentAllowed) {
    return openPersistentAlertFullScreenIntentSettings().catch(() => false);
  }

  if (!overlayAllowed) {
    return openPersistentAlertOverlaySettings().catch(() => false);
  }

  if (!ignoringBatteryOptimizations) {
    return openPersistentAlertBatteryOptimizationSettings().catch(() => false);
  }

  return false;
}

export { COOKING_NOTIFICATION_IDS, COOKING_NOTIFICATION_TYPES };
