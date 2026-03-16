import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const DEFAULT_ANDROID_CHANNEL_ID = 'timer-alerts';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function initializeNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(DEFAULT_ANDROID_CHANNEL_ID, {
      name: 'Timer alerts',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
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
