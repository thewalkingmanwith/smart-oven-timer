import React, { useState } from 'react';
import {
  Alert,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from '../locales/i18n';
import { DEFAULT_APP_SETTINGS } from '../storage/appSettings';

function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.groupCard}>{children}</View>
    </View>
  );
}

function ToggleRow({ label, value, onValueChange, isLast = false }) {
  return (
    <View style={[styles.row, !isLast && styles.rowDivider]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#d8d0ca', true: '#9cd38c' }}
        thumbColor="#ffffff"
        ios_backgroundColor="#d8d0ca"
      />
    </View>
  );
}

function ActionRow({ label, onPress, isLast = false, destructive = false }) {
  return (
    <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={[styles.row, !isLast && styles.rowDivider]}>
      <Text style={[styles.rowLabel, destructive && styles.destructiveLabel]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color="#b2aba5" />
    </TouchableOpacity>
  );
}

function ChoiceRow({ label, isSelected, onPress, isLast = false }) {
  return (
    <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={[styles.row, !isLast && styles.rowDivider]}>
      <Text style={styles.rowLabel}>{label}</Text>
      {isSelected ? <Ionicons name="checkmark" size={20} color="#5e9b54" /> : <View style={styles.checkPlaceholder} />}
    </TouchableOpacity>
  );
}

export default function SettingsScreen({
  visible,
  onClose,
  settings = DEFAULT_APP_SETTINGS,
  onUpdateSetting = async () => {},
}) {
  const { t } = useTranslation();
  const [isSafetyNoticeVisible, setIsSafetyNoticeVisible] = useState(false);

  const handleAboutPress = (label) => {
    Alert.alert(label, t('common.notConfigured', { label }));
  };

  return (
    <Modal animationType="slide" presentationStyle="fullScreen" visible={visible} onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.82} onPress={onClose} style={styles.headerButton}>
            <Ionicons name="chevron-back" size={22} color="#403e3c" />
            <Text style={styles.headerButtonLabel}>{t('common.back')}</Text>
          </TouchableOpacity>
          <Text style={styles.title}>{t('settings.title')}</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Section title={t('settings.notifications')}>
            <ToggleRow
              label={t('settings.secondTrayReminder')}
              value={settings.secondTrayReminder}
              onValueChange={(value) => onUpdateSetting('secondTrayReminder', value)}
            />
            <ToggleRow
              label={t('settings.oneMinuteWarning')}
              value={settings.oneMinuteWarning}
              onValueChange={(value) => onUpdateSetting('oneMinuteWarning', value)}
            />
            <ToggleRow
              label={t('settings.cookingFinishedNotification')}
              value={settings.cookingFinishedNotification}
              onValueChange={(value) => onUpdateSetting('cookingFinishedNotification', value)}
              isLast
            />
          </Section>

          <Section title={t('settings.soundAndVibration')}>
            <ToggleRow
              label={t('settings.alarmSound')}
              value={settings.alarmSound}
              onValueChange={(value) => onUpdateSetting('alarmSound', value)}
            />
            <ToggleRow
              label={t('settings.vibration')}
              value={settings.vibration}
              onValueChange={(value) => onUpdateSetting('vibration', value)}
              isLast
            />
          </Section>

          <Section title={t('settings.temperatureUnit')}>
            <ChoiceRow
              label={t('settings.celsius')}
              isSelected={settings.temperatureUnit === 'celsius'}
              onPress={() => onUpdateSetting('temperatureUnit', 'celsius')}
            />
            <ChoiceRow
              label={t('settings.fahrenheit')}
              isSelected={settings.temperatureUnit === 'fahrenheit'}
              onPress={() => onUpdateSetting('temperatureUnit', 'fahrenheit')}
              isLast
            />
          </Section>

          <Section title={t('settings.language')}>
            <ChoiceRow
              label={t('settings.english')}
              isSelected={settings.language === 'en'}
              onPress={() => onUpdateSetting('language', 'en')}
            />
            <ChoiceRow
              label={t('settings.turkish')}
              isSelected={settings.language === 'tr'}
              onPress={() => onUpdateSetting('language', 'tr')}
              isLast
            />
          </Section>

          <Section title={t('settings.safety')}>
            <ActionRow label={t('settings.safetyNotice')} onPress={() => setIsSafetyNoticeVisible(true)} isLast />
          </Section>

          <Section title={t('settings.about')}>
            <ActionRow label={t('settings.rateApp')} onPress={() => handleAboutPress(t('settings.rateApp'))} />
            <ActionRow
              label={t('settings.privacyPolicy')}
              onPress={() => handleAboutPress(t('settings.privacyPolicy'))}
              isLast
            />
          </Section>
        </ScrollView>

        <Modal
          animationType="fade"
          transparent
          visible={isSafetyNoticeVisible}
          onRequestClose={() => setIsSafetyNoticeVisible(false)}
        >
          <View style={styles.noticeOverlay}>
            <View style={styles.noticeCard}>
              <Text style={styles.noticeTitle}>{t('safety.title')}</Text>
              <Text style={styles.noticeBody}>{t('safety.body')}</Text>
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() => setIsSafetyNoticeVisible(false)}
                style={styles.noticeButton}
              >
                <Text style={styles.noticeButtonLabel}>{t('common.close')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8f4f1',
  },
  header: {
    minHeight: 48,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerButton: {
    minWidth: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  headerButtonLabel: {
    fontSize: 16,
    color: '#403e3c',
    fontWeight: '500',
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: '#2f2d2b',
  },
  headerSpacer: {
    minWidth: 72,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
  },
  section: {
    marginBottom: 18,
  },
  sectionTitle: {
    marginLeft: 12,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#8a837d',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  groupCard: {
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.72)',
    shadowColor: '#b7a79d',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  row: {
    minHeight: 58,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(201,191,184,0.45)',
  },
  rowLabel: {
    flex: 1,
    paddingRight: 16,
    fontSize: 16,
    lineHeight: 20,
    color: '#3f3b38',
    fontWeight: '500',
  },
  destructiveLabel: {
    color: '#cf5f36',
  },
  checkPlaceholder: {
    width: 20,
    height: 20,
  },
  noticeOverlay: {
    flex: 1,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(65, 46, 38, 0.3)',
  },
  noticeCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 18,
    backgroundColor: '#fffaf7',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.86)',
    shadowColor: '#8f6d5d',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 6,
  },
  noticeTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#3f3b38',
    textAlign: 'center',
  },
  noticeBody: {
    marginTop: 14,
    fontSize: 15,
    lineHeight: 22,
    color: '#6a625d',
    textAlign: 'center',
  },
  noticeButton: {
    marginTop: 18,
    minHeight: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e36b3c',
  },
  noticeButtonLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff8f2',
  },
});
