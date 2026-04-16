import { NativeModules, Platform } from 'react-native';

const { SystemClockAlarmModule } = NativeModules;

export function isSystemClockAlarmAvailable() {
  return Platform.OS === 'android' && Boolean(SystemClockAlarmModule?.scheduleAlarms);
}

export async function scheduleSystemClockAlarms(alerts) {
  if (!isSystemClockAlarmAvailable()) {
    return [];
  }

  const value = await SystemClockAlarmModule.scheduleAlarms(alerts);
  if (!value) {
    return [];
  }

  return String(value)
    .split('|')
    .map((label) => label.trim())
    .filter(Boolean);
}

export async function dismissSystemClockAlarms(labels) {
  if (!isSystemClockAlarmAvailable() || !Array.isArray(labels) || labels.length === 0) {
    return;
  }

  return SystemClockAlarmModule.dismissAlarms(labels);
}
