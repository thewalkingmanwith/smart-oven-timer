import AsyncStorage from '@react-native-async-storage/async-storage';

const APP_SETTINGS_KEY = 'smart-oven-timer-settings';

export const DEFAULT_APP_SETTINGS = {
  secondTrayReminder: true,
  oneMinuteWarning: true,
  cookingFinishedNotification: true,
  alarmSound: true,
  vibration: true,
  temperatureUnit: 'celsius',
  language: 'en',
  legalAccepted: false,
  legalAcceptedAt: null,
  legalAcceptedVersion: null,
  privacyNoticeSeen: false,
  privacyNoticeSeenAt: null,
  privacyNoticeVersion: null,
  notificationPermissionRequested: false,
};

export async function loadAppSettings() {
  try {
    const storedValue = await AsyncStorage.getItem(APP_SETTINGS_KEY);

    if (!storedValue) {
      return DEFAULT_APP_SETTINGS;
    }

    const parsedValue = JSON.parse(storedValue);
    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsedValue,
    };
  } catch (error) {
    console.warn('Unable to load app settings', error);
    return DEFAULT_APP_SETTINGS;
  }
}

export async function saveAppSettings(nextSettings) {
  try {
    await AsyncStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(nextSettings));
  } catch (error) {
    console.warn('Unable to save app settings', error);
  }
}
