import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from '../locales/i18n';
import { LEGAL_VERSIONS } from '../legal/legalConfig';
import { DEFAULT_APP_SETTINGS } from '../storage/appSettings';
import {
  getPersistentAlarmCapabilities,
  openPersistentAlarmAccessSettings,
  requestNotificationPermissions,
} from '../notifications/localNotifications';
import {
  androidBottomInset,
  androidTextFix,
  isAndroid,
  isVeryCompactHeight,
  moderateScale,
  scale,
  verticalScale,
} from '../design/responsive';
import appConfig from '../app.json';

function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.groupCardWrapper}>
        <View style={styles.groupCard}>{children}</View>
      </View>
    </View>
  );
}

function ToggleRow({ label, value, onValueChange, isLast = false }) {
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={() => onValueChange(!value)}
      style={[styles.row, !isLast && styles.rowDivider]}
    >
      <Text style={styles.rowLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#d8d0ca', true: '#9cd38c' }}
        thumbColor="#ffffff"
        ios_backgroundColor="#d8d0ca"
      />
    </TouchableOpacity>
  );
}

function ActionRow({
  label,
  onPress,
  isLast = false,
  destructive = false,
  detail = null,
  description = null,
  showChevron = true,
}) {
  return (
    <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={[styles.row, !isLast && styles.rowDivider]}>
      <View style={styles.rowMain}>
        <Text style={[styles.rowLabel, destructive && styles.destructiveLabel]}>{label}</Text>
        {description ? <Text style={styles.rowDescription}>{description}</Text> : null}
      </View>
      <View style={styles.rowTrailing}>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
        {showChevron ? <Ionicons name="chevron-forward" size={scale(18)} color="#b2aba5" /> : null}
      </View>
    </TouchableOpacity>
  );
}

function ChoiceRow({ label, description = null, isSelected, onPress, isLast = false }) {
  return (
    <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={[styles.row, !isLast && styles.rowDivider]}>
      <View style={styles.rowMain}>
        <Text style={styles.rowLabel}>{label}</Text>
        {description ? <Text style={styles.rowDescription}>{description}</Text> : null}
      </View>
      {isSelected ? <Ionicons name="checkmark" size={scale(20)} color="#5e9b54" /> : <View style={styles.checkPlaceholder} />}
    </TouchableOpacity>
  );
}

export default function SettingsScreen({
  onClose,
  settings = DEFAULT_APP_SETTINGS,
  onUpdateSetting = async () => {},
  isLegalAcceptanceRequired = false,
}) {
  const { t } = useTranslation();
  const [activeModal, setActiveModal] = useState(null);
  const [hasAcceptedAgreement, setHasAcceptedAgreement] = useState(Boolean(settings.legalAccepted));
  const [notificationAccessGranted, setNotificationAccessGranted] = useState(false);
  const [alarmCapabilities, setAlarmCapabilities] = useState(null);

  const appVersion = appConfig?.expo?.version || '1.0.0';
  const buildNumber = String(appConfig?.expo?.android?.versionCode || '-');
  const packageName = appConfig?.expo?.android?.package || '';
  const temperatureUnitLabel =
    settings.temperatureUnit === 'fahrenheit' ? t('settings.fahrenheit') : t('settings.celsius');
  const languageLabel = settings.language === 'tr' ? t('settings.turkish') : t('settings.english');

  useEffect(() => {
    setHasAcceptedAgreement(Boolean(settings.legalAccepted));
  }, [settings.legalAccepted]);

  useEffect(() => {
    const syncAccessState = async () => {
      const permissions = await Notifications.getPermissionsAsync().catch(() => null);
      const granted =
        Boolean(permissions?.granted) ||
        permissions?.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
      setNotificationAccessGranted(granted);

      const capabilities = await getPersistentAlarmCapabilities().catch(() => null);
      setAlarmCapabilities(capabilities);
    };

    syncAccessState().catch(() => {});
  }, []);

  useEffect(() => {
    if (!isLegalAcceptanceRequired) {
      return;
    }

    if (settings.privacyNoticeVersion !== LEGAL_VERSIONS.privacyNotice || !settings.privacyNoticeSeen) {
      setActiveModal('privacy');
      return;
    }

    if (!settings.legalAccepted || settings.legalAcceptedVersion !== LEGAL_VERSIONS.userAgreement) {
      setActiveModal('legal');
    }
  }, [
    isLegalAcceptanceRequired,
    settings.legalAccepted,
    settings.legalAcceptedVersion,
    settings.privacyNoticeSeen,
    settings.privacyNoticeVersion,
  ]);

  const canClose = !isLegalAcceptanceRequired || settings.legalAccepted;
  const alarmAccessOptimized =
    alarmCapabilities?.available &&
    alarmCapabilities.notificationsEnabled &&
    alarmCapabilities.exactAlarmAllowed &&
    alarmCapabilities.fullScreenIntentAllowed &&
    alarmCapabilities.overlayAllowed &&
    alarmCapabilities.ignoringBatteryOptimizations;

  const handleRateAppPress = async () => {
    const trimmedPackageName = packageName.trim();

    if (!trimmedPackageName) {
      Alert.alert(t('settings.rateApp'), t('common.notConfigured', { label: t('settings.rateApp') }));
      return;
    }

    const primaryUrl =
      Platform.OS === 'android'
        ? `market://details?id=${trimmedPackageName}`
        : `https://apps.apple.com/app/id${trimmedPackageName}`;
    const fallbackUrl =
      Platform.OS === 'android'
        ? `https://play.google.com/store/apps/details?id=${trimmedPackageName}`
        : null;

    const openUrl = async (url) => {
      if (!url) {
        return false;
      }

      const supported = await Linking.canOpenURL(url).catch(() => false);

      if (!supported) {
        return false;
      }

      await Linking.openURL(url);
      return true;
    };

    const openedPrimary = await openUrl(primaryUrl).catch(() => false);

    if (openedPrimary) {
      return;
    }

    const openedFallback = await openUrl(fallbackUrl).catch(() => false);

    if (!openedFallback) {
      Alert.alert(t('settings.rateApp'), t('common.notConfigured', { label: t('settings.rateApp') }));
    }
  };

  const handlePrivacyContinue = async () => {
    if (settings.privacyNoticeVersion !== LEGAL_VERSIONS.privacyNotice || !settings.privacyNoticeSeen) {
      await onUpdateSetting('privacyNoticeSeen', true);
    }

    if (isLegalAcceptanceRequired && (!settings.legalAccepted || settings.legalAcceptedVersion !== LEGAL_VERSIONS.userAgreement)) {
      setActiveModal('legal');
      return;
    }

    setActiveModal(null);
  };

  const handleLegalAccept = async () => {
    if (!settings.legalAccepted && !hasAcceptedAgreement) {
      return;
    }

    if (!settings.legalAccepted) {
      await onUpdateSetting('legalAccepted', true);
    }

    setActiveModal(null);
  };

  const handleNotificationAccess = async () => {
    const granted = await requestNotificationPermissions().catch(() => false);
    setNotificationAccessGranted(Boolean(granted));

    Alert.alert(
      t('settings.notificationAccess'),
      granted ? t('settings.notificationAccessGrantedBody') : t('settings.notificationAccessDeniedBody')
    );
  };

  const handleAlarmAccess = async () => {
    const latestCapabilities = await getPersistentAlarmCapabilities().catch(() => null);
    setAlarmCapabilities(latestCapabilities);

    if (!latestCapabilities?.available) {
      Alert.alert(t('settings.alarmAccess'), t('settings.alarmAccessUnavailableBody'));
      return;
    }

    if (
      latestCapabilities.notificationsEnabled &&
      latestCapabilities.exactAlarmAllowed &&
      latestCapabilities.fullScreenIntentAllowed &&
      latestCapabilities.overlayAllowed &&
      latestCapabilities.ignoringBatteryOptimizations
    ) {
      Alert.alert(t('settings.alarmAccess'), t('settings.alarmAccessReadyBody'));
      return;
    }

    await openPersistentAlarmAccessSettings(latestCapabilities).catch(() => false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          activeOpacity={canClose ? 0.82 : 1}
          disabled={!canClose}
          onPress={onClose}
          style={[styles.headerButton, !canClose && styles.headerButtonDisabled]}
        >
          <Ionicons name="chevron-back" size={scale(22)} color="#403e3c" />
          <Text style={styles.headerButtonLabel}>{t('common.back')}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('settings.title')}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        overScrollMode="always"
        scrollEventThrottle={16}
      >
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{t('settings.smartKitchenTitle')}</Text>
          <Text
            style={styles.summaryBody}
          >
            {t('settings.smartKitchenBody', { language: languageLabel, unit: temperatureUnitLabel })}
          </Text>
        </View>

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

        <Section title={t('settings.deviceAccess')}>
          <ActionRow
            label={t('settings.notificationAccess')}
            description={t('settings.notificationAccessDescription')}
            detail={notificationAccessGranted ? t('settings.accessAllowed') : t('settings.accessNeeded')}
            onPress={handleNotificationAccess}
          />
          <ActionRow
            label={t('settings.alarmAccess')}
            description={t('settings.alarmAccessDescription')}
            detail={
              alarmCapabilities?.available
                ? alarmAccessOptimized
                  ? t('settings.accessOptimized')
                  : t('settings.accessRecommended')
                : t('settings.accessUnavailable')
            }
            onPress={handleAlarmAccess}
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
            description={t('settings.temperatureUnitDescription')}
            isSelected={settings.temperatureUnit === 'celsius'}
            onPress={() => onUpdateSetting('temperatureUnit', 'celsius')}
          />
          <ChoiceRow
            label={t('settings.fahrenheit')}
            description={t('settings.temperatureUnitDescription')}
            isSelected={settings.temperatureUnit === 'fahrenheit'}
            onPress={() => onUpdateSetting('temperatureUnit', 'fahrenheit')}
            isLast
          />
        </Section>

        <Section title={t('settings.language')}>
          <ChoiceRow
            label={t('settings.english')}
            description={t('settings.languageDescription')}
            isSelected={settings.language === 'en'}
            onPress={() => onUpdateSetting('language', 'en')}
          />
          <ChoiceRow
            label={t('settings.turkish')}
            description={t('settings.languageDescription')}
            isSelected={settings.language === 'tr'}
            onPress={() => onUpdateSetting('language', 'tr')}
            isLast
          />
        </Section>

        <Section title={t('settings.safety')}>
          <ActionRow
            label={t('settings.safetyNotice')}
            description={t('settings.safetyNoticeDescription')}
            detail={t('settings.review')}
            onPress={() => setActiveModal('safety')}
            isLast
          />
        </Section>

        <Section title={t('settings.legal')}>
          <ActionRow
            label={t('settings.privacyNotice')}
            description={t('settings.privacyNoticeDescription')}
            detail={settings.privacyNoticeSeen ? t('settings.legalStatusViewed') : t('settings.legalStatusPending')}
            onPress={() => setActiveModal('privacy')}
          />
          <ActionRow
            label={t('settings.userAgreement')}
            description={t('settings.userAgreementDescription')}
            detail={settings.legalAccepted ? t('settings.legalStatusAccepted') : t('settings.legalStatusPending')}
            onPress={() => setActiveModal('legal')}
            isLast
          />
        </Section>

        <Section title={t('settings.about')}>
          <ActionRow
            label={t('settings.rateApp')}
            description={t('settings.rateAppDescription')}
            onPress={handleRateAppPress}
          />
          <ActionRow
            label={t('settings.version')}
            detail={appVersion}
            description={t('settings.versionDescription')}
            onPress={() => {}}
            showChevron={false}
          />
          <ActionRow
            label={t('settings.buildNumber')}
            detail={buildNumber}
            description={t('settings.buildNumberDescription')}
            onPress={() => {}}
            showChevron={false}
          />
          <ActionRow
            label={t('settings.packageName')}
            detail={packageName || '-'}
            description={t('settings.packageNameDescription')}
            onPress={() => {}}
            isLast
            showChevron={false}
          />
        </Section>
      </ScrollView>

      <Modal
        animationType="fade"
        transparent
        visible={activeModal === 'safety'}
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.noticeOverlay}>
          <View style={styles.noticeCard}>
            <Text style={styles.noticeTitle}>{t('safety.title')}</Text>
            <Text style={styles.noticeBody}>{t('safety.body')}</Text>
            <TouchableOpacity
              activeOpacity={0.86}
              onPress={() => setActiveModal(null)}
              style={styles.noticeButton}
            >
              <Text style={styles.noticeButtonLabel}>{t('common.close')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        transparent
        visible={activeModal === 'privacy'}
        onRequestClose={() => (!isLegalAcceptanceRequired ? setActiveModal(null) : null)}
      >
        <View style={[styles.noticeOverlay, styles.legalOverlay]}>
          <View style={[styles.noticeCard, styles.legalCard]}>
            <Text style={styles.noticeTitle}>{t('privacy.title')}</Text>
            <Text style={styles.legalIntro}>{t('privacy.intro')}</Text>
            <ScrollView
              style={styles.legalBodyScroll}
              contentContainerStyle={styles.legalBodyContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.legalBody}>{t('privacy.body')}</Text>
            </ScrollView>

            <TouchableOpacity activeOpacity={0.86} onPress={handlePrivacyContinue} style={styles.noticeButton}>
              <Text style={styles.noticeButtonLabel}>{t('common.continue')}</Text>
            </TouchableOpacity>

            {!isLegalAcceptanceRequired ? (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => setActiveModal(null)}
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryButtonLabel}>{t('common.close')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        transparent
        visible={activeModal === 'legal'}
        onRequestClose={() => (!isLegalAcceptanceRequired || settings.legalAccepted ? setActiveModal(null) : null)}
      >
        <View style={[styles.noticeOverlay, styles.legalOverlay]}>
          <View style={[styles.noticeCard, styles.legalCard]}>
            <Text style={styles.noticeTitle}>{t('legal.title')}</Text>
            <Text style={styles.legalIntro}>{t('legal.intro')}</Text>
            <ScrollView
              style={styles.legalBodyScroll}
              contentContainerStyle={styles.legalBodyContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.legalBody}>{t('legal.body')}</Text>
            </ScrollView>

            {!settings.legalAccepted ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => setHasAcceptedAgreement((current) => !current)}
                  style={styles.legalCheckboxRow}
                >
                  <Ionicons
                    name={hasAcceptedAgreement ? 'checkbox' : 'square-outline'}
                    size={scale(22)}
                    color={hasAcceptedAgreement ? '#e36b3c' : '#b59a8e'}
                  />
                  <Text style={styles.legalCheckboxLabel}>{t('legal.checkbox')}</Text>
                </TouchableOpacity>
                <Text style={styles.legalHint}>{t('legal.requiredHint')}</Text>
              </>
            ) : null}

            <TouchableOpacity
              activeOpacity={hasAcceptedAgreement || settings.legalAccepted ? 0.86 : 1}
              disabled={!hasAcceptedAgreement && !settings.legalAccepted}
              onPress={handleLegalAccept}
              style={[
                styles.noticeButton,
                !hasAcceptedAgreement && !settings.legalAccepted && styles.noticeButtonDisabled,
              ]}
            >
              <Text style={styles.noticeButtonLabel}>
                {settings.legalAccepted ? t('common.close') : t('legal.accept')}
              </Text>
            </TouchableOpacity>

            {!isLegalAcceptanceRequired || settings.legalAccepted ? (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => setActiveModal(null)}
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryButtonLabel}>{t('common.cancel')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8f4f1',
    paddingTop: verticalScale(isVeryCompactHeight ? 18 : isAndroid ? 16 : 4),
  },
  header: {
    minHeight: verticalScale(isAndroid ? 50 : 54),
    paddingHorizontal: scale(18),
    paddingTop: verticalScale(isAndroid ? 6 : 4),
    paddingBottom: verticalScale(2),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerButton: {
    minWidth: scale(72),
    minHeight: verticalScale(isAndroid ? 38 : 36),
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(2),
  },
  headerButtonDisabled: {
    opacity: 0.45,
  },
  headerButtonLabel: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(16, 0.4),
    color: '#403e3c',
    fontWeight: '500',
  },
  title: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(19, 0.42),
    fontWeight: '700',
    color: '#2f2d2b',
  },
  headerSpacer: {
    minWidth: scale(72),
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: scale(18),
    paddingTop: verticalScale(14),
    paddingBottom: verticalScale(isAndroid ? 24 : 28) + androidBottomInset,
  },
  summaryCard: {
    marginBottom: verticalScale(18),
    paddingHorizontal: scale(18),
    paddingVertical: verticalScale(16),
    borderRadius: scale(22),
    backgroundColor: '#fff8f3',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.78)',
    shadowColor: '#c79d83',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  summaryTitle: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(17, 0.42),
    lineHeight: moderateScale(21, 0.42),
    fontWeight: '800',
    color: '#3e3732',
  },
  summaryBody: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(6),
    fontSize: moderateScale(13.5, 0.38),
    lineHeight: moderateScale(19, 0.38),
    color: '#7a6d66',
  },
  section: {
    marginBottom: verticalScale(18),
  },
  sectionTitle: {
    ...(androidTextFix || {}),
    marginLeft: scale(12),
    marginBottom: verticalScale(8),
    fontSize: moderateScale(13, 0.4),
    fontWeight: '700',
    color: '#8a837d',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  groupCardWrapper: {
    shadowColor: '#b7a79d',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
    borderRadius: scale(18),
    backgroundColor: 'rgba(255,255,255,0.82)',
  },
  groupCard: {
    borderRadius: scale(18),
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.72)',
  },
  row: {
    minHeight: verticalScale(58),
    paddingHorizontal: scale(16),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowMain: {
    flex: 1,
    paddingRight: scale(16),
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(201,191,184,0.45)',
  },
  rowTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  rowLabel: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(16, 0.4),
    lineHeight: moderateScale(20, 0.4),
    color: '#3f3b38',
    fontWeight: '500',
  },
  rowDescription: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(3),
    fontSize: moderateScale(11.5, 0.36),
    lineHeight: moderateScale(15, 0.36),
    color: '#9b8f88',
  },
  destructiveLabel: {
    color: '#cf5f36',
  },
  rowDetail: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(12, 0.38),
    color: '#a0735d',
    fontWeight: '700',
  },
  checkPlaceholder: {
    width: scale(20),
    height: scale(20),
  },
  noticeOverlay: {
    flex: 1,
    paddingHorizontal: scale(24),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(65, 46, 38, 0.3)',
  },
  legalOverlay: {
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(8),
  },
  noticeCard: {
    width: '100%',
    maxWidth: scale(340),
    borderRadius: scale(24),
    paddingHorizontal: scale(22),
    paddingTop: verticalScale(22),
    paddingBottom: verticalScale(18),
    backgroundColor: '#fffaf7',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.86)',
    shadowColor: '#8f6d5d',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 6,
  },
  legalCard: {
    width: '100%',
    maxWidth: scale(430),
    maxHeight: '96%',
    paddingHorizontal: scale(24),
    paddingTop: verticalScale(24),
    paddingBottom: verticalScale(20),
  },
  noticeTitle: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(24, 0.42),
    lineHeight: moderateScale(29, 0.42),
    fontWeight: '700',
    color: '#3f3b38',
    textAlign: 'center',
  },
  noticeBody: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(14),
    fontSize: moderateScale(15, 0.4),
    lineHeight: moderateScale(22, 0.4),
    color: '#6a625d',
    textAlign: 'center',
  },
  legalIntro: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(12),
    fontSize: moderateScale(16, 0.42),
    lineHeight: moderateScale(23, 0.42),
    color: '#5d514b',
    textAlign: 'center',
    fontWeight: '600',
  },
  legalBodyScroll: {
    marginTop: verticalScale(16),
    maxHeight: verticalScale(isVeryCompactHeight ? 300 : 380),
    width: '100%',
  },
  legalBodyContent: {
    paddingBottom: verticalScale(14),
  },
  legalBody: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(17, 0.4),
    lineHeight: moderateScale(26, 0.4),
    color: '#6a625d',
  },
  legalCheckboxRow: {
    marginTop: verticalScale(18),
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: scale(10),
  },
  legalCheckboxLabel: {
    ...(androidTextFix || {}),
    flex: 1,
    fontSize: moderateScale(16, 0.4),
    lineHeight: moderateScale(23, 0.4),
    color: '#473f3a',
    fontWeight: '600',
  },
  legalHint: {
    ...(androidTextFix || {}),
    marginTop: verticalScale(8),
    fontSize: moderateScale(13.5, 0.36),
    lineHeight: moderateScale(19, 0.36),
    color: '#9a7a69',
  },
  noticeButton: {
    marginTop: verticalScale(18),
    minHeight: verticalScale(44),
    borderRadius: scale(14),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e36b3c',
  },
  noticeButtonDisabled: {
    backgroundColor: '#d7c7bf',
  },
  noticeButtonLabel: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(15, 0.4),
    fontWeight: '700',
    color: '#fff8f2',
  },
  secondaryButton: {
    marginTop: verticalScale(10),
    minHeight: verticalScale(42),
    borderRadius: scale(14),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(201,191,184,0.55)',
    backgroundColor: '#fffaf7',
  },
  secondaryButtonLabel: {
    ...(androidTextFix || {}),
    fontSize: moderateScale(14, 0.38),
    fontWeight: '700',
    color: '#7c6d65',
  },
});
