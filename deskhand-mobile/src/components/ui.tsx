// Small design system matching the Deskhand prototype: off-white ground, ink text, one blue accent.

import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from "react-native";
import { STATUS_COLORS, STATUS_LABEL } from "@/lib/format";
import type { TaskStatus } from "@/lib/types";

export const colors = {
  ground: "#F6F6F3",
  ink: "#15171C",
  muted: "#5A5E66",
  line: "#E4E4DF",
  field: "#DCDCD6",
  accent: "#2F5BEA",
  accentDark: "#1E3FB0",
  accentSoft: "#E6EDFF",
  white: "#FFFFFF",
  danger: "#A11A1A",
  dangerSoft: "#FDECEC",
  good: "#146C3A",
};

export function Button(props: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "dark" | "outline";
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const { label, onPress, variant = "primary", disabled, loading, style } = props;
  const bg = variant === "primary" ? colors.accent : variant === "dark" ? colors.ink : colors.white;
  const fg = variant === "outline" ? colors.ink : colors.white;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        variant === "outline" && { borderWidth: 1, borderColor: colors.field },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...input }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#8A8D94"
        {...input}
        style={[styles.input, input.multiline && { minHeight: 96, textAlignVertical: "top", paddingTop: 12 }, input.style]}
      />
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.chip, selected ? { backgroundColor: colors.ink, borderColor: colors.ink } : null]}
    >
      <Text style={[styles.chipText, selected && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style, accent }: { children: ReactNode; style?: ViewStyle; accent?: boolean }) {
  return <View style={[styles.card, accent && { borderColor: colors.accent, borderWidth: 1.5 }, style]}>{children}</View>;
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  const [bg, fg] = STATUS_COLORS[status];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

export function StackTags({ stacks }: { stacks: string[] }) {
  return (
    <View style={styles.wrap}>
      {stacks.map((s) => (
        <View key={s} style={styles.tag}>
          <Text style={styles.tagText}>{s}</Text>
        </View>
      ))}
    </View>
  );
}

export function ErrorNote({ error }: { error?: string | null }) {
  if (!error) return null;
  return (
    <View accessibilityRole="alert" style={styles.error}>
      <Text style={{ color: colors.danger, fontSize: 14 }}>{error}</Text>
    </View>
  );
}

export function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  const style = [styles.rowText, strong && { fontWeight: "700" as const, fontSize: 16 }, muted && { color: colors.muted }];
  return (
    <View style={styles.row}>
      <Text style={style}>{label}</Text>
      <Text style={style}>{value}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  content: { padding: 20, gap: 18, paddingBottom: 48 },
  h1: { fontSize: 28, lineHeight: 33, fontWeight: "700", color: colors.ink, letterSpacing: -0.5 },
  h2: { fontSize: 16, fontWeight: "700", color: colors.ink },
  body: { fontSize: 15, lineHeight: 21, color: colors.ink },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  label: { fontSize: 13, fontWeight: "600", color: colors.ink },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.field,
    borderRadius: 12,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    fontSize: 15,
    color: colors.ink,
  },
  button: { minHeight: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  buttonText: { fontSize: 16, fontWeight: "700" },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.field, backgroundColor: colors.white, justifyContent: "center" },
  chipText: { fontSize: 14, fontWeight: "500", color: colors.ink },
  card: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 8 },
  badge: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: "700" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { backgroundColor: "#F0F0EC", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { fontSize: 12, color: colors.ink, fontFamily: "Courier" },
  error: { backgroundColor: colors.dangerSoft, borderRadius: 10, padding: 12 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rowText: { fontSize: 15, color: colors.ink },
});
