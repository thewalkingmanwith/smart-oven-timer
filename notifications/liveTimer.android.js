import { NativeModules, Platform } from 'react-native';

const { LiveTimerModule } = NativeModules;

const noop = async () => {};

export async function syncLiveTimer(config) {
  if (Platform.OS !== 'android' || !LiveTimerModule?.sync) {
    return noop();
  }

  return LiveTimerModule.sync(config);
}

export async function stopLiveTimer() {
  if (Platform.OS !== 'android' || !LiveTimerModule?.stop) {
    return noop();
  }

  return LiveTimerModule.stop();
}

export async function isLiveTimerAvailable() {
  if (Platform.OS !== 'android' || !LiveTimerModule?.isAvailable) {
    return false;
  }

  return LiveTimerModule.isAvailable();
}
