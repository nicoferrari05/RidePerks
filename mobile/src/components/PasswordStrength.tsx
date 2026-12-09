import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import { Check } from "lucide-react-native";
import { CHECK_IN, CHECK_OUT, CSS_EASE_OUT, SWAP_IN } from "@/components/motion";
import { passwordStrength, PASSWORD_MIN } from "@/lib/password-rules";
import { useTheme } from "@/theme/theme";
import { auth, font } from "@/theme/tokens";

// The strength meter under a new password: the web's
// components/ui/password-strength.tsx, natively. Three cells that fill with a
// quick spring (one after another), the word crossfading, and the checklist
// of rules ticking as they're met. Red / amber / brand blue, never green.
// Rules: src/lib/password-rules.ts (a copy of the web's, checked by a test),
// the same ones the server enforces.

/** For iOS's strong-password suggestion (TextInput passwordRules). */
export const IOS_PASSWORD_RULES =
  "minlength: " + PASSWORD_MIN + "; required: digit; required: special;";

// The same values as components/ui/password-strength.css.
const LIGHT = {
  track: "rgba(11, 18, 32, 0.09)",
  box: "rgba(11, 18, 32, 0.2)",
  text: "#0b1220",
  muted: "#5d6474",
  danger: "#d93a14",
  dangerText: "#a12a0b",
  caution: "#e0a526",
  cautionText: "#7d5300",
  safe: "#0066cc",
  safeText: "#0066cc",
  check: "#0066cc",
  mark: "#ffffff",
};
const DARK: typeof LIGHT = {
  track: "rgba(255, 255, 255, 0.12)",
  box: "rgba(255, 255, 255, 0.22)",
  text: "#ffffff",
  muted: "#a4abb8",
  danger: "#e8603f",
  dangerText: "#ffb49e",
  caution: "#e7b140",
  cautionText: "#f3cf7d",
  safe: "#3d8fe0",
  safeText: "#9fcbf0",
  check: "#3d8fe0",
  mark: "#0b1220",
};
// Sign-up screens are always light, with their own muted grey.
const AUTH: typeof LIGHT = { ...LIGHT, muted: auth.muted };
// On the sign-up screens' blue mesh: white, with warm tints for weak ones.
const BRAND: typeof LIGHT = {
  ...LIGHT,
  track: "rgba(255, 255, 255, 0.24)",
  box: "rgba(255, 255, 255, 0.55)",
  text: "#ffffff",
  muted: "rgba(255, 255, 255, 0.78)",
  danger: "#ffb49e",
  dangerText: "#ffd3c6",
  caution: "#f3cf7d",
  cautionText: "#f8e2ad",
  safe: "#ffffff",
  safeText: "#ffffff",
  check: "#ffffff",
  mark: "#0066cc",
};

// Overdamped: fills without overshooting (the web's CELL spring).
const CELL = { stiffness: 520, damping: 34, mass: 0.45 };

function tone(score: number, max: number, p: typeof LIGHT) {
  if (score === 0) return { bar: p.track, word: p.muted };
  const ratio = score / max;
  if (ratio <= 0.34) return { bar: p.danger, word: p.dangerText };
  if (ratio <= 0.67) return { bar: p.caution, word: p.cautionText };
  return { bar: p.safe, word: p.safeText };
}

function Cell({
  on,
  index,
  color,
  track,
}: {
  on: boolean;
  index: number;
  color: string;
  track: string;
}) {
  const reduce = useReducedMotion();
  const fill = useAnimatedStyle(() => {
    const target = on ? 1 : 0;
    return {
      transform: [
        { scaleX: reduce ? target : withDelay(on ? index * 30 : 0, withSpring(target, CELL)) },
      ],
    };
  });
  return (
    <View style={{ flex: 1, height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: track }}>
      <Animated.View
        style={[
          {
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            borderRadius: 3,
            transformOrigin: "left",
            backgroundColor: color,
            transitionProperty: "backgroundColor",
            transitionDuration: reduce ? 0 : 200,
            transitionTimingFunction: CSS_EASE_OUT,
          },
          fill,
        ]}
      />
    </View>
  );
}

export function PasswordStrength({
  value,
  followTheme = false,
  onBrand = false,
}: {
  value: string;
  /** On the sign-up screens' blue mesh. */
  onBrand?: boolean;
  /** Inside the signed-in app (light or dark); sign-up screens stay light. */
  followTheme?: boolean;
}) {
  const { mode } = useTheme();
  const p = onBrand ? BRAND : followTheme ? (mode === "dark" ? DARK : LIGHT) : AUTH;
  const { score, max, label, rules, guessable, announcement } = useMemo(
    () => passwordStrength(value),
    [value],
  );
  const t = tone(score, max, p);

  // Read out once typing pauses, like the web's polite live region.
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (!announcement || announcement === said) return;
    const id = setTimeout(() => {
      AccessibilityInfo.announceForAccessibility(announcement);
      setSaid(announcement);
    }, 700);
    return () => clearTimeout(id);
  }, [announcement, said]);

  return (
    <View style={{ marginTop: 4 }}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Seguridad de la contraseña"
        accessibilityValue={{ min: 0, max, now: score, text: label || "Sin escribir" }}
        style={{ flexDirection: "row", gap: 6 }}
      >
        {Array.from({ length: max }, (_, i) => (
          <Cell key={i} index={i} on={i < score} color={t.bar} track={p.track} />
        ))}
      </View>

      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{
          height: 20,
          marginTop: 8,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <Animated.Text
          key={label}
          entering={SWAP_IN}
          style={{ fontFamily: font.semibold, fontSize: 12.8, lineHeight: 20, color: t.word }}
        >
          {label}
        </Animated.Text>
        {guessable && (
          <Animated.Text
            entering={SWAP_IN}
            style={{ fontFamily: font.medium, fontSize: 12, lineHeight: 20, color: p.cautionText }}
          >
            Fácil de adivinar
          </Animated.Text>
        )}
      </View>

      <View style={{ marginTop: 10, gap: 6 }} accessibilityLabel="Tu contraseña necesita">
        {rules.map((rule) => (
          <View
            key={rule.id}
            accessible
            accessibilityLabel={rule.label + (rule.met ? ", cumplido" : ", pendiente")}
            style={{ flexDirection: "row", alignItems: "center", gap: 9 }}
          >
            <Animated.View
              style={{
                width: 16,
                height: 16,
                borderRadius: 5,
                borderWidth: 1.5,
                borderColor: rule.met ? p.check : p.box,
                backgroundColor: rule.met ? p.check : "transparent",
                alignItems: "center",
                justifyContent: "center",
                transitionProperty: ["backgroundColor", "borderColor"],
                transitionDuration: 150,
                transitionTimingFunction: CSS_EASE_OUT,
              }}
            >
              {rule.met && (
                <Animated.View entering={CHECK_IN} exiting={CHECK_OUT}>
                  <Check size={11} strokeWidth={3.2} color={p.mark} />
                </Animated.View>
              )}
            </Animated.View>
            <Text
              style={{
                fontFamily: font.regular,
                fontSize: 13.4,
                lineHeight: 20,
                color: rule.met ? p.text : p.muted,
              }}
            >
              {rule.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
