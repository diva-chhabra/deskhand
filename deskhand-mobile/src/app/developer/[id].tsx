import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Avatar, Stars } from "@/components/developer";
import { Button, Card, ErrorNote, StackTags, colors, styles } from "@/components/ui";
import { api } from "@/lib/api";
import { confirm } from "@/lib/confirm";
import { usd } from "@/lib/format";
import type { DeveloperProfile, TaskDetail } from "@/lib/types";

/** Public developer profile: rate, skills, record and reviews. Opened from a task, it can hire directly. */
export default function DeveloperScreen() {
  const { id, taskId } = useLocalSearchParams<{ id: string; taskId?: string }>();
  const [dev, setDev] = useState<DeveloperProfile | null>(null);
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hiring, setHiring] = useState(false);

  useEffect(() => {
    api.developer(id).then((r) => setDev(r.developer)).catch((e) => setError(e.message));
    if (taskId) api.task(taskId).then((r) => setTask(r.task)).catch(() => undefined);
  }, [id, taskId]);

  async function hire() {
    if (!dev || !task) return;
    const total = Math.round(dev.hourlyRateCents * task.estimatedHours * 1.1);
    if (!(await confirm(`Hire ${dev.name}?`, `${usd(total)} goes into escrow (${task.estimatedHours} h at ${usd(dev.hourlyRateCents, true)}/h plus the 10% fee). Released only when you approve the PR.`, "Hire"))) return;
    setHiring(true);
    try {
      await api.hire(task.id, dev.id);
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: "/task/[id]", params: { id: task.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't hire.");
    } finally {
      setHiring(false);
    }
  }

  if (!dev) {
    return (
      <View style={[styles.screen, styles.content]}>
        <ErrorNote error={error} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: dev.name }} />
      <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
        <Avatar name={dev.name} size={68} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.h1, { fontSize: 24 }]}>{dev.name}</Text>
          <Text style={styles.muted}>{dev.headline}{dev.yearsExperience ? ` · ${dev.yearsExperience} years` : ""}</Text>
          <Stars avg={dev.avgRating} count={dev.reviewCount} />
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Card style={{ flex: 1 }}>
          <Text style={styles.muted}>Hourly rate</Text>
          <Text style={[styles.h1, { fontSize: 22 }]}>{usd(dev.hourlyRateCents, true)}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={styles.muted}>Delivered</Text>
          <Text style={[styles.h1, { fontSize: 22 }]}>{dev.completedCount} tasks</Text>
        </Card>
      </View>
      {!dev.available && <ErrorNote error="Not taking new tasks right now." />}
      <StackTags stacks={dev.stacks} />
      {!!dev.bio && <Text style={styles.body}>{dev.bio}</Text>}

      {task?.viewer.canHire && dev.available && (
        <Button label={`Hire ${dev.name.split(" ")[0]} for "${task.title}"`} onPress={hire} loading={hiring} />
      )}
      <ErrorNote error={error} />

      <Text style={styles.h2}>Reviews ({dev.reviews.length})</Text>
      {dev.reviews.length === 0 && <Text style={styles.muted}>No reviews yet.</Text>}
      {dev.reviews.map((r) => (
        <Card key={r.id}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text accessibilityLabel={`${r.rating} out of 5`} style={{ color: "#F59E0B", fontSize: 16 }}>
              {"★".repeat(r.rating)}
              <Text style={{ color: "#D4D4D0" }}>{"★".repeat(5 - r.rating)}</Text>
            </Text>
            <Text style={[styles.muted, { fontSize: 12 }]}>{r.createdAt.slice(0, 10)}</Text>
          </View>
          {!!r.body && <Text style={styles.body}>{r.body}</Text>}
          <Text style={[styles.muted, { fontSize: 12 }]}>
            {r.authorName} · {r.category}: {r.taskTitle}
          </Text>
        </Card>
      ))}
      <View style={{ height: 1, backgroundColor: colors.line }} />
    </ScrollView>
  );
}
