// Keeps the sign-in token: the device keychain/keystore on iOS and Android,
// localStorage in the web preview (expo-secure-store has no web support).

import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY = "deskhand.token";

export async function getToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return globalThis.localStorage?.getItem(KEY) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(KEY);
}

export async function setToken(token: string | null): Promise<void> {
  if (Platform.OS === "web") {
    try {
      if (token) globalThis.localStorage?.setItem(KEY, token);
      else globalThis.localStorage?.removeItem(KEY);
    } catch {
      // Storage unavailable (private mode): stay signed in for this session only.
    }
    return;
  }
  if (token) await SecureStore.setItemAsync(KEY, token);
  else await SecureStore.deleteItemAsync(KEY);
}
