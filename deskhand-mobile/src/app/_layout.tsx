import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.ground },
            headerShadowVisible: false,
            headerTintColor: colors.ink,
            headerTitleStyle: { fontWeight: "700" },
            contentStyle: { backgroundColor: colors.ground },
            headerBackTitle: "Back",
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="home" options={{ title: "Deskhand" }} />
          <Stack.Screen name="post" options={{ title: "Describe your task" }} />
          <Stack.Screen name="task/[id]" options={{ title: "Task" }} />
          <Stack.Screen name="developer/[id]" options={{ title: "Developer" }} />
          <Stack.Screen name="profile" options={{ title: "Your profile" }} />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
