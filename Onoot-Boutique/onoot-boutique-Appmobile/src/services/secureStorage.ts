import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

// SecureStore keys must only contain [a-zA-Z0-9._-]
const SECURE_TOKEN_KEY = 'onoot_auth_token';
const LEGACY_TOKEN_KEY = '@onoot_auth_token';

/**
 * Stores the auth JWT inside the device hardware-backed keystore
 * (Android Keystore / iOS Keychain) via expo-secure-store.
 */
export async function saveAuthToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(LEGACY_TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(SECURE_TOKEN_KEY, token, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  // Clean up any legacy unencrypted copy
  await AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => {});
}

/**
 * Reads the auth JWT from SecureStore, transparently migrating any
 * legacy AsyncStorage token into SecureStore on first launch.
 */
export async function getAuthToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(LEGACY_TOKEN_KEY);
  }
  try {
    const secureToken = await SecureStore.getItemAsync(SECURE_TOKEN_KEY);
    if (secureToken) return secureToken;

    // One-time migration from legacy AsyncStorage
    const legacyToken = await AsyncStorage.getItem(LEGACY_TOKEN_KEY);
    if (legacyToken) {
      await saveAuthToken(legacyToken);
      return legacyToken;
    }
  } catch {
    // Fallback read if keystore temporarily unavailable
    return AsyncStorage.getItem(LEGACY_TOKEN_KEY);
  }
  return null;
}

/**
 * Permanently deletes the auth JWT from SecureStore and legacy AsyncStorage.
 */
export async function deleteAuthToken(): Promise<void> {
  if (Platform.OS !== 'web') {
    await SecureStore.deleteItemAsync(SECURE_TOKEN_KEY).catch(() => {});
  }
  await AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => {});
}
