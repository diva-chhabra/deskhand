import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { usd } from "@/lib/format";
import type { Candidate } from "@/lib/types";
import { Button, Card, StackTags, colors, styles } from "./ui";

export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <View
      accessible={false}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" }}
    >
      <Text style={{ color: colors.accentDark, fontWeight: "700", fontSize: size * 0.36 }}>{initials}</Text>
    </View>
  );
}

export function Stars({ avg, count }: { avg: number | null; count: number }) {
  if (avg == null) return <Text style={styles.muted}>New, no reviews yet</Text>;
  return (
    <Text style={styles.body} accessibilityLabel={`Rated ${avg.toFixed(1)} out of 5 from ${count} reviews`}>
      <Text style={{ color: "#D97706" }}>★ </Text>
      <Text style={{ fontWeight: "700" }}>{avg.toFixed(1)}</Text>
      <Text style={{ color: colors.muted }}> ({count})</Text>
    </Text>
  );
}

/** A developer as shown when choosing who to hire. */
export function CandidateCard(props: { c: Candidate; hours: number; taskId: string; recommended?: boolean; onHire: () => void; hiring?: boolean }) {
  const { c, hours, taskId, recommended, onHire, hiring } = props;
  const d = c.developer;
  const first = d.name.split(" ")[0];
  return (
    <Card accent={recommended} style={{ gap: 12 }}>
      {recommended && <Text style={{ fontSize: 12, fontWeight: "800", color: colors.accentDark, letterSpacing: 0.4 }}>TOP RECOMMENDED FOR THIS TASK</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Opens their profile and reviews"
        onPress={() => router.push({ pathname: "/developer/[id]", params: { id: d.id, taskId } })}
        style={{ flexDirection: "row", gap: 12, alignItems: "center" }}
      >
        <Avatar name={d.name} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={styles.h2}>{d.name}</Text>
            <Text style={styles.h2}>{usd(d.hourlyRateCents, true)}/h</Text>
          </View>
          <Text style={styles.muted}>
            {d.headline}
            {d.yearsExperience ? ` · ${d.yearsExperience} yrs` : ""}
          </Text>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <Stars avg={d.avgRating} count={d.reviewCount} />
            <Text style={styles.muted}>{d.completedCount} delivered</Text>
          </View>
        </View>
      </Pressable>
      <StackTags stacks={d.stacks} />
      {recommended && (
        <View style={{ gap: 4 }}>
          {c.reasons.map((r) => (
            <Text key={r} style={styles.body}>
              <Text style={{ color: colors.good, fontWeight: "700" }}>✓ </Text>
              {r}
            </Text>
          ))}
        </View>
      )}
      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 10 }}>
        <Text style={styles.body}>
          <Text style={{ fontWeight: "700" }}>{usd(c.clientTotalCents)}</Text>
          <Text style={{ color: colors.muted }}> for {hours} h incl. 10% fee</Text>
          {c.withinBudget === false && <Text style={{ color: "#9A3F00", fontWeight: "700" }}> · over budget</Text>}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button label="Profile" variant="outline" onPress={() => router.push({ pathname: "/developer/[id]", params: { id: d.id, taskId } })} style={{ flex: 1, minHeight: 46 }} />
          <Button label={`Hire ${first}`} variant={recommended ? "primary" : "dark"} onPress={onHire} loading={hiring} style={{ flex: 1.4, minHeight: 46 }} />
        </View>
      </View>
    </Card>
  );
}
