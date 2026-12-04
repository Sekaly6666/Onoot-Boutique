import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { api } from './api';

const CART_REMINDER_ID_KEY = '@onoot_cart_reminder_notif_id';
const CART_REMINDER_DELAY_SECONDS = 3 * 60 * 60; // 3 heures

// Afficher les notifications même lorsque l'app est ouverte
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Demande la permission, configure le canal Android et enregistre
 * le Expo Push Token de l'appareil auprès du backend Onoot.
 */
export async function registerForPushNotificationsAsync(user?: {
  id?: string;
  role?: string;
} | null): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Onoot Boutique',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#E87C2A',
        sound: 'default',
      });
    }

    if (!Device.isDevice) {
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      (Constants as any).easConfig?.projectId;

    if (!projectId) {
      return null;
    }

    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
    const pushToken = tokenRes?.data;
    if (!pushToken) return null;

    await api.registerPushToken({
      token: pushToken,
      platform: Platform.OS,
      userId: user?.id,
      role: user?.role === 'admin' ? 'admin' : 'customer',
    });

    return pushToken;
  } catch (err) {
    // Silencieux si FCM n'est pas encore configuré en local ou hors-ligne
    console.log('[Push] Registration skipped or failed:', (err as any)?.message || err);
    return null;
  }
}

/**
 * Rappel Panier Abandonné (#4) :
 * Programme une notification locale dans 3 heures si le client quitte sans valider.
 */
export async function scheduleCartReminder(itemCount: number): Promise<void> {
  if (Platform.OS === 'web' || itemCount <= 0) return;

  try {
    await cancelCartReminder();

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Votre panier Onoot vous attend !',
        body:
          itemCount === 1
            ? 'Vous avez 1 article dans votre panier. Finalisez votre commande en un clic !'
            : `Vous avez ${itemCount} articles dans votre panier. Finalisez votre commande en un clic !`,
        sound: 'default',
        data: { route: '/(tabs)/cart', type: 'cart_reminder' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: CART_REMINDER_DELAY_SECONDS,
        repeats: false,
      },
    });

    await AsyncStorage.setItem(CART_REMINDER_ID_KEY, id);
  } catch {
    // ignore
  }
}

/**
 * Annule le rappel de panier abandonné (après validation de commande ou panier vidé).
 */
export async function cancelCartReminder(): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    const existingId = await AsyncStorage.getItem(CART_REMINDER_ID_KEY);
    if (existingId) {
      await Notifications.cancelScheduledNotificationAsync(existingId).catch(() => {});
      await AsyncStorage.removeItem(CART_REMINDER_ID_KEY);
    }
  } catch {
    // ignore
  }
}
