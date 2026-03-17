import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { t } from '../locales/i18n';

const DEFAULT_ANDROID_CHANNEL_ID = 'timer-alerts';
const COOKING_NOTIFICATION_IDS = {
  secondTray: 'cooking-second-tray',
  finalMinute: 'cooking-final-minute',
  complete: 'cooking-complete',
};

const COOKING_NOTIFICATION_TYPES = {
  secondTray: 'second-tray',
  finalMinute: 'final-minute',
  complete: 'complete',
};

let currentAppState = AppState.currentState;
let appStateSubscription = null;
let scheduledNotificationIds = {
  [COOKING_NOTIFICATION_TYPES.secondTray]: null,
  [COOKING_NOTIFICATION_TYPES.finalMinute]: null,
  [COOKING_NOTIFICATION_TYPES.complete]: null,
};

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
    await Notifications.setNotificationChannelAsync(DEFAULT_ANDROID_CHANNEL_ID, {
      name: 'Timer alerts',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      enableVibrate: true,
      vibrationPattern: [0, 250, 200, 250],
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
  totalSeconds,
  finishTimestamp,
}) {
  if (Platform.OS === 'web') {
    return [];
  }

  const cookingDurationSeconds = Number(totalSeconds);
  const secondTrayDelaySeconds =
    secondTraySeconds === null || secondTraySeconds === undefined ? null : Number(secondTraySeconds);
  const explicitFinishTimestamp = Number(finishTimestamp);

  if (!Number.isFinite(cookingDurationSeconds) || cookingDurationSeconds <= 0) {
    throw new Error('scheduleCookingNotifications requires a positive totalSeconds value.');
  }

  await cancelCookingNotifications();

  const requests = [];
  const now = Date.now();
  const resolvedFinishTimestamp =
    Number.isFinite(explicitFinishTimestamp) && explicitFinishTimestamp > now
      ? explicitFinishTimestamp
      : now + cookingDurationSeconds * 1000;

  if (Number.isFinite(secondTrayDelaySeconds) && secondTrayDelaySeconds > 0) {
    console.log('BACKGROUND notification scheduled with sound', COOKING_NOTIFICATION_TYPES.secondTray);
    requests.push(
      Notifications.scheduleNotificationAsync({
        content: {
          title: t('notifications.secondTray.title'),
          body: t('notifications.secondTray.body'),
          sound: 'default',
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

  const finalMinuteTimestamp = resolvedFinishTimestamp - 60 * 1000;

  if (cookingDurationSeconds > 60) {
    console.log(`60s warning scheduled at: ${new Date(finalMinuteTimestamp).toISOString()}`);
    console.log('BACKGROUND notification scheduled with sound', COOKING_NOTIFICATION_TYPES.finalMinute);
    requests.push(
      Notifications.scheduleNotificationAsync({
        content: {
          title: t('notifications.finalMinute.title'),
          body: t('notifications.finalMinute.body'),
          sound: 'default',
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
  } else {
    console.log('60s warning immediate');

    if (currentAppState !== 'active') {
      console.log('BACKGROUND notification scheduled with sound', COOKING_NOTIFICATION_TYPES.finalMinute);
      requests.push(
        Notifications.scheduleNotificationAsync({
        content: {
          title: t('notifications.finalMinute.title'),
          body: t('notifications.finalMinute.body'),
          sound: 'default',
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

  console.log(`FINISH notification scheduled at: ${new Date(resolvedFinishTimestamp).toISOString()}`);
  console.log('BACKGROUND notification scheduled with sound', COOKING_NOTIFICATION_TYPES.complete);
  requests.push(
    Notifications.scheduleNotificationAsync({
      content: {
        title: t('notifications.complete.title'),
        body: t('notifications.complete.body'),
        sound: 'default',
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

  return Promise.all(requests);
}

export async function cancelCookingNotifications() {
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

    if (type === COOKING_NOTIFICATION_TYPES.finalMinute) {
      console.log('60s warning cancelled');
    }

  });

  await Promise.all(cancellationTasks);
}

export function isAppActive() {
  return currentAppState === 'active';
}

export function addNotificationResponseListener(listener) {
  return Notifications.addNotificationResponseReceivedListener(listener);
}

export function addNotificationReceivedListener(listener) {
  return Notifications.addNotificationReceivedListener(listener);
}

export async function getLastNotificationResponse() {
  if (Platform.OS === 'web') {
    return null;
  }

  return Notifications.getLastNotificationResponseAsync();
}

export { COOKING_NOTIFICATION_IDS, COOKING_NOTIFICATION_TYPES };
