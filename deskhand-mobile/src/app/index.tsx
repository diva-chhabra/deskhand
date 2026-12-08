import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { colors } from "@/components/ui";
import { useAuth } from "@/lib/auth";

/** Sends people to sign-in or home once the saved session has been checked. */
export default function Index() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.ground }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  return <Redirect href={user ? "/home" : "/login"} />;
}
