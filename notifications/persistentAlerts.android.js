import { NativeEventEmitter, NativeModules, Platform } from 'react-native';

const { AlarmAlertModule } = NativeModules;
const alarmAlertEmitter = AlarmAlertModule ? new NativeEventEmitter(AlarmAlertModule) : null;

const noopSubscription = { remove() {} };

export function isPersistentAlertsAvailable() {
  return Platform.OS === 'android' && Boolean(AlarmAlertModule?.scheduleAlerts);
}

export async function schedulePersistentAlerts(alerts) {
  if (!isPersistentAlertsAvailable()) {
    return;
  }

  return AlarmAlertModule.scheduleAlerts(alerts);
}

export async function cancelPersistentAlerts() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.cancelScheduledAlerts) {
    return;
  }

  return AlarmAlertModule.cancelScheduledAlerts();
}

export async function stopPersistentAlert() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.stopActiveAlert) {
    return;
  }

  return AlarmAlertModule.stopActiveAlert();
}

export async function getActivePersistentAlert() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.getActiveAlert) {
    return null;
  }

  return AlarmAlertModule.getActiveAlert();
}

export async function canScheduleExactPersistentAlerts() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.canScheduleExactAlarms) {
    return false;
  }

  return AlarmAlertModule.canScheduleExactAlarms();
}

export async function openExactAlarmSettings() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.openExactAlarmSettings) {
    return false;
  }

  return AlarmAlertModule.openExactAlarmSettings();
}

export async function isIgnoringPersistentAlertBatteryOptimizations() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.isIgnoringBatteryOptimizations) {
    return false;
  }

  return AlarmAlertModule.isIgnoringBatteryOptimizations();
}

export async function openPersistentAlertBatteryOptimizationSettings() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.openBatteryOptimizationSettings) {
    return false;
  }

  return AlarmAlertModule.openBatteryOptimizationSettings();
}

export async function canUsePersistentAlertFullScreenIntent() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.canUseFullScreenIntent) {
    return false;
  }

  return AlarmAlertModule.canUseFullScreenIntent();
}

export async function openPersistentAlertFullScreenIntentSettings() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.openFullScreenIntentSettings) {
    return false;
  }

  return AlarmAlertModule.openFullScreenIntentSettings();
}

export async function arePersistentAlertNotificationsEnabled() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.areNotificationsEnabled) {
    return false;
  }

  return AlarmAlertModule.areNotificationsEnabled();
}

export async function openPersistentAlertNotificationSettings() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.openNotificationSettings) {
    return false;
  }

  return AlarmAlertModule.openNotificationSettings();
}

export async function canDrawPersistentAlertOverlays() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.canDrawOverlays) {
    return false;
  }

  return AlarmAlertModule.canDrawOverlays();
}

export async function openPersistentAlertOverlaySettings() {
  if (Platform.OS !== 'android' || !AlarmAlertModule?.openOverlaySettings) {
    return false;
  }

  return AlarmAlertModule.openOverlaySettings();
}

export function addPersistentAlertTriggeredListener(listener) {
  if (!alarmAlertEmitter) {
    return noopSubscription;
  }

  return alarmAlertEmitter.addListener('ovenAlertTriggered', listener);
}

export function addPersistentAlertStoppedListener(listener) {
  if (!alarmAlertEmitter) {
    return noopSubscription;
  }

  return alarmAlertEmitter.addListener('ovenAlertStopped', listener);
}
