export async function schedulePersistentAlerts() {}

export function isPersistentAlertsAvailable() {
  return false;
}

export async function cancelPersistentAlerts() {}

export async function stopPersistentAlert() {}

export async function getActivePersistentAlert() {
  return null;
}

export async function canScheduleExactPersistentAlerts() {
  return false;
}

export async function openExactAlarmSettings() {
  return false;
}

export async function isIgnoringPersistentAlertBatteryOptimizations() {
  return false;
}

export async function openPersistentAlertBatteryOptimizationSettings() {
  return false;
}

export async function canUsePersistentAlertFullScreenIntent() {
  return false;
}

export async function openPersistentAlertFullScreenIntentSettings() {
  return false;
}

export async function arePersistentAlertNotificationsEnabled() {
  return false;
}

export async function openPersistentAlertNotificationSettings() {
  return false;
}

export async function canDrawPersistentAlertOverlays() {
  return false;
}

export async function openPersistentAlertOverlaySettings() {
  return false;
}

export function addPersistentAlertTriggeredListener() {
  return { remove() {} };
}

export function addPersistentAlertStoppedListener() {
  return { remove() {} };
}
