import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { Button, Chip, ErrorNote, Field, styles } from "@/components/ui";
import { api } from "@/lib/api";
import type { CatalogItem } from "@/lib/types";

const DUE = [
  { days: 1, label: "24 hours" },
  { days: 2, label: "2 days" },
  { days: 3, label: "3 days" },
  { days: 7, label: "1 week" },
];

/** The brief: what's wrong, what done looks like, stack and rough hours. Next screen: who can do it. */
export default function PostTask() {
  const params = useLocalSearchParams<{ category?: string }>();
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [stackOptions, setStackOptions] = useState<string[]>([]);
  const [category, setCategory] = useState(params.category ?? "bug");
  const [title, setTitle] = useState("");
  const [stacks, setStacks] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [acceptance, setAcceptance] = useState("");
  const [hours, setHours] = useState("2");
  const [budget, setBudget] = useState("");
  const [dueDays, setDueDays] = useState(2);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .catalog()
      .then((c) => {
        setCatalog(c.catalog);
        setStackOptions(c.stacks);
        const item = c.catalog.find((x) => x.key === (params.category ?? "bug"));
        if (item) setHours(String(item.hours));
      })
      .catch((e) => setError(e.message));
  }, [params.category]);

  const item = catalog.find((c) => c.key === category);
  const toggle = (s: string) => setStacks((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const { id } = await api.createTask({
        title,
        category,
        description,
        acceptance,
        stacks,
        estimatedHours: Number(hours),
        budget: budget ? Number(budget) : undefined,
        dueDays,
      });
      router.replace({ pathname: "/task/[id]", params: { id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't post the task.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Task type</Text>
          <View style={styles.wrap}>
            {catalog.map((c) => (
              <Chip
                key={c.key}
                label={c.name}
                selected={category === c.key}
                onPress={() => {
                  setCategory(c.key);
                  setHours(String(c.hours));
                }}
              />
            ))}
          </View>
        </View>
        <Field label="Title" value={title} onChangeText={setTitle} placeholder={item ? `e.g. ${item.example}` : ""} />
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Stack</Text>
          <View style={styles.wrap}>
            {stackOptions.map((s) => <Chip key={s} label={s} selected={stacks.includes(s)} onPress={() => toggle(s)} />)}
          </View>
        </View>
        <Field label="What's going on?" value={description} onChangeText={setDescription} multiline placeholder="Context, what you've tried, error messages." />
        <Field label="Done when…" value={acceptance} onChangeText={setAcceptance} multiline placeholder="e.g. Duplicate events are ignored, a test covers it, CI passes." />
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Field label="Estimated hours" value={hours} onChangeText={setHours} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Budget (optional, $)" value={budget} onChangeText={setBudget} keyboardType="number-pad" placeholder="No limit" />
          </View>
        </View>
        {item && <Text style={[styles.muted, { marginTop: -8 }]}>Typical for {item.name.toLowerCase()}: {item.effort}</Text>}
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Needed within</Text>
          <View style={styles.wrap}>
            {DUE.map((d) => <Chip key={d.days} label={d.label} selected={dueDays === d.days} onPress={() => setDueDays(d.days)} />)}
          </View>
        </View>
        <Text style={styles.muted}>Next you'll see the developer we recommend and everyone else who can do it, with rates and reviews. Nothing is charged until you hire.</Text>
        <ErrorNote error={error} />
        <Button label="See developers for this task" onPress={submit} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
