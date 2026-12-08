import { Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View, type ScrollViewInstance } from "react-native";
import { CandidateCard } from "@/components/developer";
import { Button, Card, ErrorNote, Field, Row, StackTags, StatusBadge, colors, styles } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { confirm } from "@/lib/confirm";
import { usd } from "@/lib/format";
import type { Candidate, TaskActionType, TaskDetail } from "@/lib/types";

const POLL_MS = 10_000; // refresh chat and status while the screen is open

export default function TaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [candidates, setCandidates] = useState<{ recommended: Candidate | null; others: Candidate[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [prUrl, setPrUrl] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const scrollRef = useRef<ScrollViewInstance>(null);

  const load = useCallback(async () => {
    try {
      const { task } = await api.task(id);
      setTask(task);
      if (task.viewer.canHire) setCandidates(await api.candidates(id));
      else setCandidates(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the task.");
    }
  }, [id]);

  useFocusEffect(useCallback(() => void load(), [load]));
  useEffect(() => {
    const t = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  async function run(label: string, fn: () => Promise<{ task: TaskDetail }>) {
    setError(null);
    setBusy(label);
    try {
      const { task } = await fn();
      setTask(task);
      if (task.viewer.canHire) setCandidates(await api.candidates(id));
      else setCandidates(null);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  const act = (type: TaskActionType) => run(type, () => api.act(id, type, type === "submit" ? prUrl : undefined));

  async function hire(c: Candidate) {
    const ok = await confirm(
      `Hire ${c.developer.name}?`,
      `${usd(c.clientTotalCents)} goes into escrow (${task?.estimatedHours} h at ${usd(c.developer.hourlyRateCents, true)}/h plus the 10% fee). It's only released when you approve the pull request, and refunded if they decline.`,
      "Hire",
    );
    if (ok) await run(`hire-${c.developer.id}`, () => api.hire(id, c.developer.id));
  }

  async function send() {
    if (!message.trim()) return;
    if (await run("send", () => api.message(id, message))) {
      setMessage("");
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }

  if (!task || !user) {
    return (
      <View style={[styles.screen, styles.content]}>
        <ErrorNote error={error} />
        {!error && <Text style={styles.muted}>Loading…</Text>}
      </View>
    );
  }

  const { isClient, isDeveloper } = task.viewer;
  const left = 2 - task.revisionsUsed;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: task.viewer.canHire ? "Choose a developer" : "Task" }} />
      <ScrollView
        ref={scrollRef}
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <View style={{ gap: 8 }}>
          <StatusBadge status={task.status} />
          <Text style={styles.h1}>{task.title}</Text>
          <Text style={styles.muted}>
            {task.categoryName} · about {task.estimatedHours} h{task.budgetCents ? ` · budget ${usd(task.budgetCents, true)}` : ""}
          </Text>
          <StackTags stacks={task.stacks} />
        </View>

        <ErrorNote error={error} />

        {/* Client choosing who does it */}
        {task.viewer.canHire && candidates && (
          <View style={{ gap: 14 }}>
            <Text style={styles.muted}>Our pick is first, based on stack fit, reviews, track record and price. Tap anyone to see their full profile.</Text>
            {candidates.recommended ? (
              <CandidateCard c={candidates.recommended} hours={task.estimatedHours} taskId={task.id} recommended onHire={() => hire(candidates.recommended!)} hiring={busy === `hire-${candidates.recommended.developer.id}`} />
            ) : (
              <Card><Text style={styles.body}>No available developers cover this stack yet. Try adding a related stack.</Text></Card>
            )}
            {candidates.others.length > 0 && <Text style={styles.h2}>Others who can do this ({candidates.others.length})</Text>}
            {candidates.others.map((c) => (
              <CandidateCard key={c.developer.id} c={c} hours={task.estimatedHours} taskId={task.id} onHire={() => hire(c)} hiring={busy === `hire-${c.developer.id}`} />
            ))}
          </View>
        )}

        {/* Actions for whoever's turn it is */}
        {isDeveloper && task.status === "OFFERED" && (
          <Card accent>
            <Text style={styles.h2}>{task.client.name} wants to hire you</Text>
            <Text style={styles.body}>{task.estimatedHours} h at your rate. You'll receive {usd(task.fees?.developerPayoutCents ?? 0)} when they approve your PR.</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <Button label="Decline" variant="outline" onPress={() => act("decline")} loading={busy === "decline"} style={{ flex: 1 }} />
              <Button label="Accept task" onPress={() => act("accept")} loading={busy === "accept"} style={{ flex: 1.4 }} />
            </View>
          </Card>
        )}
        {isClient && task.status === "OFFERED" && (
          <Card><Text style={styles.body}>Waiting for {task.developer?.name} to accept. If they decline you'll be refunded and can pick someone else.</Text></Card>
        )}
        {isDeveloper && (task.status === "CLAIMED" || task.status === "CHANGES_REQUESTED") && (
          <Card>
            <Field label="Pull request link" value={prUrl} onChangeText={setPrUrl} autoCapitalize="none" keyboardType="url" placeholder="https://github.com/org/repo/pull/123" />
            <Button label={task.status === "CHANGES_REQUESTED" ? "Submit revision" : "Submit for review"} onPress={() => act("submit")} loading={busy === "submit"} />
          </Card>
        )}

        {task.prUrl && (
          <Card accent>
            <Text style={{ fontSize: 12, fontWeight: "800", color: colors.accentDark, letterSpacing: 0.4 }}>PULL REQUEST</Text>
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL(task.prUrl!)}>
              <Text style={{ color: colors.accent, fontFamily: "Courier", fontSize: 13 }}>{task.prUrl}</Text>
            </Pressable>
            <Text style={styles.muted}>Revisions used: {task.revisionsUsed} of 2</Text>
            {isClient && task.status === "SUBMITTED" && (
              <View style={{ gap: 10, marginTop: 6 }}>
                <Button label="Approve and pay" onPress={() => act("approve")} loading={busy === "approve"} />
                {left > 0 ? (
                  <Button label={`Request changes (${left} left)`} variant="outline" onPress={() => act("requestChanges")} loading={busy === "requestChanges"} />
                ) : (
                  <Button label="Open a dispute" variant="outline" onPress={() => act("dispute")} loading={busy === "dispute"} />
                )}
              </View>
            )}
          </Card>
        )}

        {task.status === "APPROVED" && task.myRating == null && (
          <Card>
            <Text style={styles.h2}>How did {isClient ? task.developer?.name : task.client.name} do?</Text>
            <View style={{ flexDirection: "row" }} accessibilityRole="radiogroup">
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} accessibilityRole="radio" accessibilityLabel={`${n} star${n > 1 ? "s" : ""}`} accessibilityState={{ checked: rating === n }} onPress={() => setRating(n)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 30, color: n <= rating ? "#F59E0B" : "#D4D4D0" }}>★</Text>
                </Pressable>
              ))}
            </View>
            <Field label="Review (shown on their profile)" value={reviewText} onChangeText={setReviewText} multiline />
            <Button label="Submit review" onPress={() => run("review", () => api.review(id, rating, reviewText))} loading={busy === "review"} />
          </Card>
        )}
        {task.myRating != null && <Text style={styles.muted}>You rated this task {task.myRating}/5. Thanks.</Text>}

        {/* The brief */}
        <Card>
          <Text style={styles.label}>The problem</Text>
          <Text style={styles.body}>{task.description}</Text>
          <Text style={[styles.label, { marginTop: 6 }]}>Done when</Text>
          <Text style={styles.body}>{task.acceptance}</Text>
        </Card>

        {task.fees && (
          <Card>
            <Text style={styles.muted}>{task.estimatedHours} h at {usd(task.hourlyRateCents ?? 0, true)}/h with {task.developer?.name}</Text>
            <Row label="Task price" value={usd(task.fees.priceCents)} />
            {isDeveloper ? (
              <>
                <Row label="Deskhand fee (10%)" value={`−${usd(task.fees.developerFeeCents)}`} muted />
                <Row label="You receive" value={usd(task.fees.developerPayoutCents)} strong />
              </>
            ) : (
              <>
                <Row label="Service fee (10%)" value={usd(task.fees.clientFeeCents)} muted />
                <Row label="Total" value={usd(task.fees.clientTotalCents)} strong />
              </>
            )}
            <Text style={styles.muted}>Escrow: {task.escrowStatus?.toLowerCase() ?? "none"}</Text>
          </Card>
        )}

        {/* Chat, once someone is hired */}
        {task.developer && (
          <Card>
            <Text style={styles.h2}>Messages</Text>
            {task.messages.map((m) =>
              m.system ? (
                <Text key={m.id} style={[styles.muted, { fontSize: 12, textAlign: "center" }]}>{m.body}</Text>
              ) : (
                <View
                  key={m.id}
                  style={{
                    alignSelf: m.authorId === user.id ? "flex-end" : "flex-start",
                    maxWidth: "85%",
                    backgroundColor: m.authorId === user.id ? colors.ink : colors.ground,
                    borderRadius: 16,
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                  }}
                >
                  {m.authorId !== user.id && <Text style={{ fontSize: 12, fontWeight: "700", color: colors.ink }}>{m.authorName}</Text>}
                  <Text style={{ fontSize: 15, color: m.authorId === user.id ? colors.white : colors.ink }}>{m.body}</Text>
                </View>
              ),
            )}
            <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
              <TextInput
                accessibilityLabel="Message"
                value={message}
                onChangeText={setMessage}
                placeholder="Message. Never paste secrets here."
                placeholderTextColor="#8A8D94"
                style={[styles.input, { flex: 1 }]}
                onSubmitEditing={send}
                returnKeyType="send"
              />
              <Button label="Send" variant="dark" onPress={send} loading={busy === "send"} style={{ minHeight: 48 }} />
            </View>
          </Card>
        )}

        {isClient && (task.status === "OPEN" || task.status === "OFFERED") && (
          <Button label={task.status === "OFFERED" ? "Cancel and refund" : "Cancel task"} variant="outline" onPress={() => act("cancel")} loading={busy === "cancel"} />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
