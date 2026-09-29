import { useCallback, useRef, useState, type PropsWithChildren } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import type { Hangout } from "@/lib/api";

export const colors = {
  ink: "#152F29",
  muted: "#52675F",
  green: "#176B50",
  paper: "#F5F5EF",
  border: "#D8E0D8",
  danger: "#A32C30",
};
export function Screen({ children }: PropsWithChildren) {
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.paper }}
      edges={["bottom", "left", "right"]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.screen}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Heading({ children }: PropsWithChildren) {
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      {children}
    </Text>
  );
}
export function Copy({ children }: PropsWithChildren) {
  return <Text style={styles.copy}>{children}</Text>;
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#6F7D76"
        {...props}
        style={[
          styles.input,
          props.multiline && { minHeight: 88 },
          props.style,
        ]}
      />
    </View>
  );
}
export function Action({
  title,
  onPress,
  disabled = false,
  secondary = false,
  danger = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        danger && { backgroundColor: colors.danger },
        { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
      ]}
    >
      <Text
        style={{
          fontSize: 16,
          fontWeight: "600",
          color: secondary && !danger ? colors.ink : "#FFFFFF",
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Notice({ message }: { message: string }) {
  return message ? (
    <Text
      accessibilityRole="alert"
      style={{ color: colors.danger, lineHeight: 22 }}
    >
      {message}
    </Text>
  ) : null;
}
export function Loading() {
  return (
    <ActivityIndicator
      accessibilityLabel="Loading"
      color={colors.green}
      style={{ padding: 24 }}
    />
  );
}
export function Card({ children }: PropsWithChildren) {
  return <View style={styles.card}>{children}</View>;
}
export function HangoutCard({ item }: { item: Hangout }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View ${item.title}`}
      onPress={() =>
        router.push({ pathname: "/hangout/[id]", params: { id: item.id } })
      }
    >
      <Card>
        <Text style={styles.label}>
          {item.joined ? "YOU’RE GOING" : "HANGOUT"}
        </Text>
        <Text style={styles.title}>{item.title}</Text>
        <Copy>{item.placeName}</Copy>
        {item.distanceMiles !== undefined && (
          <Copy>
            {item.distanceMiles < 0.1
              ? "Less than 0.1 mi away"
              : `${item.distanceMiles.toFixed(1)} mi away`}
          </Copy>
        )}
        <Copy>{new Date(item.startsAt).toLocaleString()}</Copy>
        <Copy>
          {item.attendeeCount} joining
          {item.maxSpots === null
            ? ""
            : ` · ${Math.max(0, item.maxSpots - item.attendeeCount)} spots left`}
        </Copy>
      </Card>
    </Pressable>
  );
}
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const active = useRef(false);
  const run = useCallback(async (fn: () => Promise<void>) => {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Please try again.");
    } finally {
      active.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, message, setMessage, run };
}
const styles = StyleSheet.create({
  screen: {
    padding: 24,
    gap: 18,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    paddingBottom: 48,
  },
  heading: {
    fontSize: 32,
    fontWeight: "700",
    color: colors.ink,
    letterSpacing: -1,
  },
  title: { fontSize: 22, fontWeight: "600", color: colors.ink },
  copy: { fontSize: 16, lineHeight: 24, color: colors.muted },
  label: { fontSize: 14, fontWeight: "600", color: colors.ink },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: "white",
  },
  button: {
    minHeight: 50,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.green,
  },
  secondary: { backgroundColor: "#E4EBE3" },
  card: {
    padding: 20,
    gap: 8,
    borderRadius: 18,
    backgroundColor: "white",
    borderColor: colors.border,
    borderWidth: 1,
  },
});
