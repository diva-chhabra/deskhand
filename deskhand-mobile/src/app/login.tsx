import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Chip, ErrorNote, Field, colors, styles } from "@/components/ui";
import { API_URL } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";

const STACKS = ["Next.js", "React", "Node", "TypeScript", "Python", "Django", "Rails", "Postgres", "Prisma", "AWS", "Vercel", "Docker", "Stripe", "Auth.js"];

export default function Login() {
  const { signIn } = useAuth();
  const [role, setRole] = useState<Role>("CLIENT");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [rate, setRate] = useState("");
  const [headline, setHeadline] = useState("");
  const [stacks, setStacks] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = (s: string) => setStacks((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await signIn({
        email: email.trim(),
        name: name.trim(),
        role,
        stacks,
        hourlyRate: role === "DEVELOPER" && rate ? Number(rate) : undefined,
        headline: headline.trim() || undefined,
      });
      router.replace("/home");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={[styles.content, { paddingTop: 32 }]} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: colors.white, fontWeight: "700", fontFamily: "Courier" }}>{">_"}</Text>
            </View>
            <Text style={{ fontSize: 24, fontWeight: "800", color: colors.ink }}>Deskhand</Text>
          </View>
          <Text style={styles.h1}>Small dev tasks, done by developers you choose.</Text>
          <Text style={styles.muted}>Demo sign-in: any email works, and the same email logs you back in. Try client@demo.dev or maya@demo.dev.</Text>

          <View style={{ flexDirection: "row", gap: 8 }} accessibilityRole="radiogroup">
            {(["CLIENT", "DEVELOPER"] as const).map((r) => (
              <Button key={r} label={r === "CLIENT" ? "Hire developers" : "I'm a developer"} variant={role === r ? "dark" : "outline"} onPress={() => setRole(r)} style={{ flex: 1, minHeight: 46 }} />
            ))}
          </View>

          <Field label="Name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />

          {role === "DEVELOPER" && (
            <>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Field label="Hourly rate (USD)" value={rate} onChangeText={setRate} keyboardType="number-pad" placeholder="e.g. 85" />
                </View>
                <View style={{ flex: 1.4 }}>
                  <Field label="Headline" value={headline} onChangeText={setHeadline} placeholder="e.g. Senior full-stack" />
                </View>
              </View>
              <View style={{ gap: 8 }}>
                <Text style={styles.label}>Stacks you're vetted in</Text>
                <View style={styles.wrap}>
                  {STACKS.map((s) => <Chip key={s} label={s} selected={stacks.includes(s)} onPress={() => toggle(s)} />)}
                </View>
              </View>
            </>
          )}

          <ErrorNote error={error} />
          <Button label="Continue" onPress={submit} loading={busy} disabled={!email || !name} />
          <Text style={[styles.muted, { fontSize: 12, textAlign: "center" }]}>Server: {API_URL}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
