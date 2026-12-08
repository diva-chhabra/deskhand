import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Button, Card, ErrorNote, StackTags, StatusBadge, colors, styles } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { timeAgo, usd } from "@/lib/format";
import type { CatalogItem, TaskList, TaskSummary } from "@/lib/types";

function TaskRow({ t, money, moneyNote }: { t: TaskSummary; money: number | null; moneyNote?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/task/[id]", params: { id: t.id } })}>
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
          <Text style={[styles.h2, { flex: 1 }]}>{t.title}</Text>
          {money != null && (
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.h2}>{usd(money)}</Text>
              {moneyNote && <Text style={[styles.muted, { fontSize: 11 }]}>{moneyNote}</Text>}
            </View>
          )}
        </View>
        <Text style={styles.muted}>{t.categoryName} · about {t.estimatedHours} h · {timeAgo(t.updatedAt)}</Text>
        <StatusBadge status={t.status} />
      </Card>
    </Pressable>
  );
}

export default function Home() {
  const { user, signOut } = useAuth();
  const [data, setData] = useState<TaskList | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [tasks, cat] = await Promise.all([api.tasks(), api.catalog()]);
      setData(tasks);
      setCatalog(cat.catalog);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load.");
    }
  }, []);

  useFocusEffect(useCallback(() => void load(), [load]));

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function logOut() {
    await signOut();
    router.replace("/login");
  }

  if (!user) return null;
  const firstName = user.name.split(" ")[0];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={logOut} hitSlop={12} style={{ paddingHorizontal: 8 }}>
              <Text style={{ color: colors.muted, fontWeight: "600" }}>Log out</Text>
            </Pressable>
          ),
        }}
      />
      <ErrorNote error={error} />

      {data?.role === "CLIENT" && (
        <>
          <View style={{ gap: 6 }}>
            <Text style={styles.h1}>What needs shipping today, {firstName}?</Text>
            <Text style={styles.muted}>Describe it, see who we recommend and who else can do it, then pick.</Text>
          </View>
          <Button label="+ Describe a new task" variant="dark" onPress={() => router.push("/post")} />

          <Text style={styles.h2}>Popular tasks</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {catalog.map((c) => (
              <Pressable
                key={c.key}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: "/post", params: { category: c.key } })}
                style={({ pressed }) => [styles.card, { width: "48%", opacity: pressed ? 0.8 : 1 }]}
              >
                <Text style={[styles.h2, { fontSize: 15 }]}>{c.name}</Text>
                <Text style={[styles.muted, { fontSize: 13 }]}>{c.effort}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.h2}>Your tasks</Text>
          {data.tasks.length === 0 && <Text style={styles.muted}>Nothing yet.</Text>}
          {data.tasks.map((t) => <TaskRow key={t.id} t={t} money={t.clientTotalCents} />)}
        </>
      )}

      {data?.role === "DEVELOPER" && (
        <>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Card style={{ flex: 1 }}>
              <Text style={styles.muted}>Earned</Text>
              <Text style={[styles.h1, { fontSize: 24 }]}>{usd(data.earnedCents)}</Text>
            </Card>
            <Card style={{ flex: 1 }}>
              <Text style={styles.muted}>Your rate</Text>
              <Text style={[styles.h1, { fontSize: 24 }]}>{usd(user.hourlyRateCents, true)}/h</Text>
            </Card>
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button label="Edit profile" variant="outline" onPress={() => router.push("/profile")} style={{ flex: 1 }} />
            <Button label="View public profile" variant="outline" onPress={() => router.push({ pathname: "/developer/[id]", params: { id: user.id } })} style={{ flex: 1 }} />
          </View>
          {!user.available && <ErrorNote error="You're hidden from clients. Turn on 'Taking new tasks' in your profile." />}
          <StackTags stacks={user.stacks} />

          <Text style={styles.h2}>New offers ({data.offers.length})</Text>
          {data.offers.length === 0 && <Text style={styles.muted}>No offers right now. Clients hire you from your profile.</Text>}
          {data.offers.map((t) => <TaskRow key={t.id} t={t} money={t.developerPayoutCents} moneyNote="you receive" />)}

          <Text style={styles.h2}>In progress ({data.active.length})</Text>
          {data.active.map((t) => <TaskRow key={t.id} t={t} money={t.developerPayoutCents} moneyNote="you receive" />)}

          {data.done.length > 0 && <Text style={styles.h2}>Completed ({data.done.length})</Text>}
          {data.done.map((t) => <TaskRow key={t.id} t={t} money={t.developerPayoutCents} moneyNote="paid" />)}
        </>
      )}
    </ScrollView>
  );
}
