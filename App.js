import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, StyleSheet } from 'react-native';
import HomeScreen from './screens/HomeScreen';
import { initializeNotifications, requestNotificationPermissions } from './notifications/localNotifications';
import { setLanguage } from './locales/i18n';
import { loadAppSettings } from './storage/appSettings';

export default function App() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const prepareNotifications = async () => {
      try {
        const storedSettings = await loadAppSettings();
        setLanguage(storedSettings.language || 'en');
        await initializeNotifications();
        await requestNotificationPermissions();
      } catch (error) {
        console.warn('Unable to initialize notifications', error);
      } finally {
        setIsReady(true);
      }
    };

    prepareNotifications();
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <HomeScreen />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8f4f1',
  },
});
