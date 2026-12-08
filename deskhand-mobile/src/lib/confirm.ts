import { Alert, Platform } from "react-native";

/** Yes/no confirmation that works on iOS, Android and the web preview. */
export function confirm(title: string, message: string, okLabel = "Confirm"): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? true);
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: okLabel, onPress: () => resolve(true) },
    ]),
  );
}
