import { StyleSheet, Text, View } from "react-native";
import { PressScale } from "@/components/PressScale";
import { auth, font } from "@/theme/tokens";

// A whole screen for when the app can't show what was asked: no connection
// at start-up, a screen that doesn't exist (a stale link) or an unexpected
// error. Same light look as sign-in, and it needs no provider (theme,
// session), so it also works when those are what failed.
export function StatusScreen({
  title,
  text,
  action,
  onAction,
}: {
  title: string;
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.text}>{text}</Text>
      <PressScale accessibilityRole="button" onPress={onAction} style={styles.button}>
        <Text style={styles.buttonText}>{action}</Text>
      </PressScale>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
    backgroundColor: auth.bg,
  },
  title: { fontFamily: font.semibold, fontSize: 24, color: auth.text, textAlign: "center" },
  text: {
    fontFamily: font.regular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    color: auth.muted,
    maxWidth: 340,
  },
  button: {
    marginTop: 8,
    minHeight: 52,
    justifyContent: "center",
    paddingHorizontal: 28,
    borderRadius: 999,
    backgroundColor: auth.primary,
  },
  buttonText: { fontFamily: font.medium, fontSize: 16, color: auth.primaryFg },
});
