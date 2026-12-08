import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Switch, Text, View } from "react-native";
import { Button, Chip, ErrorNote, Field, colors, styles } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/** Developers edit what clients see: rate, headline, bio, stacks and availability. */
export default function ProfileScreen() {
  const { user, setUser } = useAuth();
  const [options, setOptions] = useState<string[]>([]);
  const [rate, setRate] = useState(String((user?.hourlyRateCents ?? 0) / 100));
  const [headline, setHeadline] = useState(user?.headline ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [stacks, setStacks] = useState<string[]>(user?.stacks ?? []);
  const [available, setAvailable] = useState(user?.available ?? true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.catalog().then((c) => setOptions(c.stacks)).catch(() => undefined);
  }, []);

  // Fill the form once the signed-in user is known (e.g. when opened straight from a link).
  const userId = user?.id;
  useEffect(() => {
    if (!user) return;
    setRate(String(user.hourlyRateCents / 100));
    setHeadline(user.headline);
    setBio(user.bio);
    setStacks(user.stacks);
    setAvailable(user.available);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (!user || user.role !== "DEVELOPER") return null;
  const toggle = (s: string) => setStacks((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  async function save() {
    setError(null);
    setBusy(true);
    try {
      const { user: updated } = await api.updateProfile({ hourlyRate: Number(rate), headline, bio, stacks, available });
      setUser(updated);
      if (router.canGoBack()) router.back();
      else router.replace("/home");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.muted}>Clients see this when choosing who to hire.</Text>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="Hourly rate (USD)" value={rate} onChangeText={setRate} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1.4 }}>
          <Field label="Headline" value={headline} onChangeText={setHeadline} maxLength={80} />
        </View>
      </View>
      <Field label="About you" value={bio} onChangeText={setBio} multiline placeholder="What you're best at and the tasks you love." />
      <View style={{ gap: 8 }}>
        <Text style={styles.label}>Stacks</Text>
        <View style={styles.wrap}>
          {options.map((s) => <Chip key={s} label={s} selected={stacks.includes(s)} onPress={() => toggle(s)} />)}
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={styles.body}>Taking new tasks</Text>
        <Switch accessibilityLabel="Taking new tasks" value={available} onValueChange={setAvailable} trackColor={{ true: colors.accent, false: colors.field }} />
      </View>
      <ErrorNote error={error} />
      <Button label="Save profile" onPress={save} loading={busy} />
    </ScrollView>
  );
}
