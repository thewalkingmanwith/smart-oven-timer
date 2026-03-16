import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, StyleSheet } from 'react-native';
import HomeScreen from './screens/HomeScreen';
import { initializeNotifications, requestNotificationPermissions } from './notifications/localNotifications';

export default function App() {
  useEffect(() => {
    const prepareNotifications = async () => {
      try {
        await initializeNotifications();
        await requestNotificationPermissions();
      } catch (error) {
        console.warn('Unable to initialize notifications', error);
      }
    };

    prepareNotifications();
  }, []);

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
