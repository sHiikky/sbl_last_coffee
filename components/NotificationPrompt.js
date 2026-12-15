import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Modal, View, Pressable, ScrollView, StyleSheet } from 'react-native';
import Text from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PrimaryButton from './PrimaryButton';
import { colors, radius, spacing } from '../theme/tokens';
import {
  getOrderNotificationSupport, getOrderNotificationSettings, enableOrderNotifications,
  setPushPreferences, setReturnReminders, getPushPromptState, markPushPrompt, describeNotificationError,
} from '../lib/notificationService';
import { getUserOrThrow } from '../lib/supabaseClient';

// Show once per launch, until the user accepts or selects "Больше не показывать".
export default function NotificationPrompt({ userId, blocked = false }) {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const waitingForSettings = useRef(false);
  // Once closed in this session the sheet never re-opens by itself (storage writes are async).
  const closed = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (blocked || visible || closed.current) return undefined;
    let active = true;
    (async () => {
      try {
        if (!getOrderNotificationSupport().supported) return;
        const settings = await getOrderNotificationSettings();
        if (!active || settings.userId !== userId) return;
        const prompt = await getPushPromptState(userId);
        if (!active || !prompt.visible || closed.current || (settings.enabled && !prompt.pending)) return;
        setRepeat(prompt.repeat);
        setVisible(true);
      } catch { /* the prompt is optional; the profile still offers notifications */ }
    })();
    return () => { active = false; };
  }, [userId, blocked, visible]);

  const dismiss = async (done = false) => {
    if (busy) return;
    closed.current = true; setBusy(true); setError('');
    try { await markPushPrompt(userId, { done }); }
    finally { setBusy(false); setVisible(false); }
  };

  const enable = useCallback(async () => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const current = await getOrderNotificationSettings();
      if (current.permission === 'denied' && current.canAskAgain === false) {
        waitingForSettings.current = true;
        try { await Linking.openSettings(); }
        catch (cause) { waitingForSettings.current = false; throw cause; }
        return;
      }
      const user = await getUserOrThrow();
      if (userId && user.id !== userId) return;
      const registration = await enableOrderNotifications();
      if (registration.userId !== user.id) return;
      await markPushPrompt(user.id, { pending: true });
      try {
        const currentSettings = await getOrderNotificationSettings();
        if (currentSettings.userId !== user.id) return;
        const prefs = await setPushPreferences({ promotions: true, seriesReminders: true });
        const settings = await getOrderNotificationSettings();
        if (settings.userId !== user.id) return;
        const returnEnabled = await setReturnReminders(true);
        if (!prefs.promotions || !prefs.seriesReminders || !returnEnabled) throw new Error('PREFERENCES_NOT_SAVED');
      } catch {
        setError('Уведомления о заказах включены. Не удалось сохранить остальные категории. Попробуйте ещё раз.');
        return;
      }
      await markPushPrompt(user.id, { done: true });
      closed.current = true; setVisible(false);
    } catch (cause) {
      if (cause?.code === 'PERMISSION_DENIED') {
        const settings = await getOrderNotificationSettings().catch(() => null);
        await markPushPrompt(settings?.userId ?? userId);
        closed.current = true; setVisible(false);
      }
      else setError(describeNotificationError(cause));
    } finally { setBusy(false); }
  }, [busy, userId]);

  useEffect(() => {
    if (!visible) return undefined;
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active' || !waitingForSettings.current || busy) return;
      waitingForSettings.current = false;
      void getOrderNotificationSettings().then(settings => {
        if (settings.permission === 'granted') return enable();
      }).catch(() => {});
    });
    return () => subscription.remove();
  }, [busy, enable, visible]);

  if (!visible) return null;

  return <Modal visible transparent animationType="slide" onRequestClose={() => dismiss()} statusBarTranslucent>
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => dismiss()} accessibilityRole="button" accessibilityLabel="Закрыть" />
      <ScrollView style={styles.sheet} contentContainerStyle={[styles.sheetContent, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.md }]} accessibilityViewIsModal bounces={false}>
        <View style={styles.icon}><Ionicons name="notifications-outline" size={30} color={colors.accent} /></View>
        <Text style={styles.title}>Включить уведомления?</Text>
        <Text style={styles.copy}>Разрешите присылать вам уведомления, чтобы сразу узнавать о статусе заказа и акциях кофейни. Также будем присылать напоминания о серии покупок и приглашения вернуться.</Text>
        {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
        <PrimaryButton fullWidth label="Разрешаю" onPress={enable} loading={busy} haptic="light" variant="holo" />
        <Pressable onPress={() => dismiss()} disabled={busy} accessibilityRole="button" style={styles.option}><Text style={styles.optionText}>Запрещаю</Text></Pressable>
        {repeat && <Pressable onPress={() => dismiss(true)} disabled={busy} accessibilityRole="button" style={styles.option}><Text style={styles.laterText}>Больше не показывать</Text></Pressable>}
        <Text style={styles.footnote}>Выбор можно изменить в профиле в любое время.</Text>
      </ScrollView>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  sheet: { flexGrow: 0, maxHeight: '90%', backgroundColor: colors.surfaceElevated, borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large },
  sheetContent: { padding: spacing.xl },
  icon: { width: spacing.section + spacing.xl, height: spacing.section + spacing.xl, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  title: { fontSize: 22, fontWeight: '800', color: colors.textPrimary, marginTop: spacing.md },
  copy: { fontSize: 15, lineHeight: 22, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.md },
  error: { fontSize: 14, lineHeight: 20, color: colors.danger, marginBottom: spacing.md },
  option: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  optionText: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  laterText: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  footnote: { fontSize: 12, textAlign: 'center', color: colors.textSecondary },
});
