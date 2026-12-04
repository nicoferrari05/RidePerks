import { useState, type ReactNode, type Ref } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type LayoutChangeEvent,
  type TextInputProps,
} from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowUpRight, Check, CarFront, Eye, EyeOff, KeyRound, Store } from "lucide-react-native";
import Animated from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { CHECK_IN, CHECK_OUT, CSS_EASE_OUT, SWAP_IN } from "./motion";
import { PressScale } from "./PressScale";
import { Silk } from "./platform/Silk";
import { auth, font } from "@/theme/tokens";
import type { Audience } from "@/lib/session";
import { IS_BUSINESS_APP } from "@/lib/variant";

// The sign-in screens' controls, matching components/ui/sign-in.tsx and
// the Conductor / Comercio switch in components/platform/AuthPage.tsx.

/** The landing's blue: the accent word and the arrow on the main button. */
const IRIS = "#0066cc";

// The lockup's two halves, cut from public/brand/rideperks-lockup.png
// (the web's logo), so the "rp" mark can stay blue while the wordmark takes
// the text colour. Sizes keep the lockup's own proportions (1252 × 249).
const LOCKUP_H = 29;
const MARK_W = (257 / 249) * LOCKUP_H;
const WORD_W = (929 / 249) * LOCKUP_H;
const LOCKUP_GAP = (66 / 249) * LOCKUP_H;

/** The RidePerks logo: the "rp" mark and the rideperks wordmark. */
export function BrandLockup({ color = auth.text }: { color?: string }) {
  return (
    <View style={styles.lockup} accessibilityRole="header" accessibilityLabel="RidePerks">
      <Image
        source={require("../../assets/images/brand-mark.png")}
        tintColor={IRIS}
        contentFit="contain"
        style={{ width: MARK_W, height: LOCKUP_H }}
        accessible={false}
      />
      <Image
        source={require("../../assets/images/brand-wordmark.png")}
        tintColor={color}
        contentFit="contain"
        style={{ width: WORD_W, height: LOCKUP_H }}
        accessible={false}
      />
    </View>
  );
}

/**
 * Sign-in screens scroll only when their content doesn't fit (a small
 * phone, the keyboard open, a long form); otherwise they stay still, with
 * no rubber-band either.
 */
export function useFitScroll() {
  const [frame, setFrame] = useState(0);
  const [content, setContent] = useState(0);
  const scroll = frame > 0 && content > frame + 1;
  return {
    onLayout: (e: LayoutChangeEvent) => setFrame(e.nativeEvent.layout.height),
    onContentSizeChange: (_w: number, h: number) => setContent(h),
    scrollEnabled: scroll,
    bounces: scroll,
    alwaysBounceVertical: false,
    overScrollMode: scroll ? ("auto" as const) : ("never" as const),
  };
}

/** A headline whose last words are in the brand blue, like the landing's. */
export function AccentTitle({ lead, accent }: { lead: string; accent: string }) {
  return (
    <Text style={authText.title} accessibilityRole="header">
      {lead} <Text style={{ color: IRIS }}>{accent}</Text>
    </Text>
  );
}

/**
 * The bottom of the sign-in screens: the landing's blue glow rising from the
 * edge, with one white pill on it (create an account, or switch back).
 */
export function GlowFooter({
  question,
  action,
  onPress,
}: {
  question: string;
  action: string;
  onPress: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.footer, { paddingBottom: insets.bottom + 28 }]}>
      <Silk variant="glow" page={auth.bg} light />
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={question + " " + action}
        onPress={onPress}
        style={styles.footerPill}
      >
        <Text style={styles.footerText} numberOfLines={2}>
          {question} <Text style={styles.footerAction}>{action}</Text>
        </Text>
        <ArrowUpRight size={18} strokeWidth={1.75} color={auth.text} />
      </PressScale>
    </View>
  );
}

export type AccessTab = Audience | "pin";

const ACCESS_OPTIONS = [
  { id: "driver" as const, label: "Conductor", Icon: CarFront },
  { id: "business" as const, label: "Comercio", Icon: Store },
  { id: "pin" as const, label: "PIN", Icon: KeyRound },
];

export function AudienceSwitch({
  value,
  onChange,
  tabs,
}: {
  value: AccessTab;
  onChange: (value: AccessTab) => void;
  /** Which ways in this app offers (RidePerks Comercios: Comercio and PIN). */
  tabs: AccessTab[];
}) {
  const options = ACCESS_OPTIONS.filter((option) => tabs.includes(option.id));
  return (
    <View style={styles.switch} accessibilityRole="tablist" accessibilityLabel="Tipo de acceso">
      {options.map(({ id, label, Icon }) => {
        const active = value === id;
        const color = active ? auth.switchActiveFg : auth.text;
        return (
          <PressScale
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(id)}
            style={[styles.switchItem, active && styles.switchItemActive]}
          >
            <Icon size={18} color={color} strokeWidth={2} />
            <Text style={[styles.switchLabel, { color }]}>{label}</Text>
          </PressScale>
        );
      })}
    </View>
  );
}

export function Field({
  label,
  password = false,
  secretName = "contraseña",
  ref,
  ...input
}: TextInputProps & {
  label: string;
  password?: boolean;
  /** What the eye button shows or hides ("contraseña", "PIN"). */
  secretName?: string;
  ref?: Ref<TextInputInstance>;
}) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, focused && styles.inputWrapFocused]}>
        <TextInput
          {...input}
          ref={ref}
          secureTextEntry={password && !visible}
          placeholderTextColor={auth.placeholder}
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          style={[styles.input, password && styles.inputWithToggle]}
          accessibilityLabel={label}
        />
        {password && (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={(visible ? "Ocultar " : "Mostrar ") + secretName}
            hitSlop={8}
            style={({ pressed }) => [styles.toggle, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Animated.View key={visible ? "off" : "on"} entering={SWAP_IN}>
              {visible ? (
                <EyeOff size={20} color={auth.muted} />
              ) : (
                <Eye size={20} color={auth.muted} />
              )}
            </Animated.View>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** `.rp-error` / `.rp-success` on the sign-in screens. */
export function Notice({
  children,
  tone = "error",
}: {
  children: ReactNode;
  tone?: "error" | "success";
}) {
  const success = tone === "success";
  return (
    <View
      style={[styles.notice, success && styles.noticeSuccess]}
      accessibilityRole={success ? "summary" : "alert"}
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.noticeText, success && styles.noticeSuccessText]}>{children}</Text>
    </View>
  );
}

/** A small set of choices as pills (the web's <select> on sign-up). */
export function Choices<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | "";
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const active = option.id === value;
          return (
            <PressScale
              key={option.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => onChange(option.id)}
              style={[styles.choice, active && styles.choiceActive]}
            >
              <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                {option.label}
              </Text>
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}

/** `.rp-check`: a checkbox with its sentence (links inside stay tappable). */
export function Checkbox({
  checked,
  onChange,
  label,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** What a screen reader says for the box. */
  label: string;
  children: ReactNode;
}) {
  // A light tick when it flips, on the same frame as the change.
  const flip = () => {
    void Haptics.selectionAsync();
    onChange(!checked);
  };
  return (
    <View style={styles.check}>
      <Pressable
        onPress={flip}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={label}
        hitSlop={10}
      >
        <Animated.View
          style={[
            styles.box,
            checked && styles.boxOn,
            {
              transitionProperty: ["backgroundColor", "borderColor"],
              transitionDuration: 150,
              transitionTimingFunction: CSS_EASE_OUT,
            },
          ]}
        >
          {checked && (
            <Animated.View entering={CHECK_IN} exiting={CHECK_OUT}>
              <Check size={16} color={auth.primaryFg} strokeWidth={3} />
            </Animated.View>
          )}
        </Animated.View>
      </Pressable>
      <Text style={styles.checkText} onPress={flip} suppressHighlighting>
        {children}
      </Text>
    </View>
  );
}

export function PrimaryButton({
  label,
  pendingLabel = "Un momento…",
  pending = false,
  onPress,
}: {
  label: string;
  pendingLabel?: string;
  pending?: boolean;
  onPress: () => void;
}) {
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ disabled: pending, busy: pending }}
      disabled={pending}
      onPress={onPress}
      style={[styles.button, pending && styles.buttonPending]}
    >
      <Text style={styles.buttonText}>{pending ? pendingLabel : label}</Text>
      <View style={styles.buttonArrow}>
        <ArrowUpRight size={18} color="#ffffff" strokeWidth={1.75} />
      </View>
    </PressScale>
  );
}

export function TextLink({
  children,
  onPress,
  underline = false,
}: {
  children: ReactNode;
  onPress: () => void;
  underline?: boolean;
}) {
  return (
    <Text
      style={[styles.link, underline && styles.underline]}
      onPress={onPress}
      accessibilityRole="link"
      suppressHighlighting
    >
      {children}
    </Text>
  );
}

export const authText = StyleSheet.create({
  title: {
    fontFamily: font.semibold,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1.4,
    color: auth.text,
  },
  small: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: auth.muted,
  },
});

const styles = StyleSheet.create({
  lockup: { flexDirection: "row", alignItems: "center", gap: LOCKUP_GAP },
  footer: {
    // The glow's rise; shorter in RidePerks Comercios, whose sign-in also
    // has the Comercio / PIN switch.
    paddingTop: IS_BUSINESS_APP ? 76 : 96,
    paddingHorizontal: 24,
    alignItems: "center",
  },
  footerPill: {
    width: "100%",
    maxWidth: 448,
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    boxShadow: "0 12px 32px rgba(0, 46, 102, 0.28)",
  },
  footerText: { flexShrink: 1, fontFamily: font.regular, fontSize: 14.5, lineHeight: 20, color: auth.muted },
  footerAction: { fontFamily: font.semibold, color: auth.text },
  switch: {
    flexDirection: "row",
    gap: 4,
    padding: 5,
    borderRadius: 999,
    backgroundColor: "rgba(11, 18, 32, 0.05)",
  },
  switchItem: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  switchItemActive: {
    backgroundColor: auth.switchActiveBg,
    boxShadow: "0 6px 16px rgba(11, 18, 32, 0.22)",
  },
  switchLabel: { fontFamily: font.semibold, fontSize: 13.6 },
  label: {
    fontFamily: font.medium,
    fontSize: 14,
    lineHeight: 20,
    color: auth.muted,
  },
  inputWrap: {
    borderWidth: 1,
    borderColor: auth.border,
    borderRadius: 18,
    backgroundColor: auth.inputBg,
  },
  inputWrapFocused: {
    borderColor: auth.inputFocusBorder,
    backgroundColor: auth.inputFocusBg,
  },
  input: {
    fontFamily: font.regular,
    fontSize: 16,
    // 14px padding around a 24px line, like the web's p-3.5 + text-base.
    // A fixed height instead of lineHeight: iOS shifts single-line text
    // when a TextInput has a lineHeight.
    height: 52,
    color: auth.text,
    paddingHorizontal: 14,
    paddingVertical: 0,
    borderRadius: 18,
  },
  inputWithToggle: { paddingRight: 48 },
  toggle: {
    position: "absolute",
    right: 12,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  notice: {
    borderRadius: 16,
    backgroundColor: auth.errorBg,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  noticeText: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: auth.errorText,
  },
  noticeSuccess: { backgroundColor: auth.successBg },
  noticeSuccessText: { color: auth.successText },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  choice: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: auth.border,
    borderRadius: 999,
  },
  choiceActive: { backgroundColor: auth.switchActiveBg, borderColor: auth.switchActiveBg },
  choiceText: { fontFamily: font.medium, fontSize: 14.5, color: auth.text },
  choiceTextActive: { color: auth.switchActiveFg },
  check: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  box: {
    width: 24,
    height: 24,
    marginTop: 1,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: auth.text,
    borderRadius: 7,
  },
  boxOn: { backgroundColor: auth.primary, borderColor: auth.primary },
  checkText: {
    flex: 1,
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 22,
    color: auth.muted,
  },
  // The landing's CTA: a navy pill with the arrow in a blue circle.
  button: {
    width: "100%",
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: auth.primary,
    paddingHorizontal: 64,
    boxShadow: "0 14px 30px rgba(11, 18, 32, 0.22)",
  },
  buttonArrow: {
    position: "absolute",
    right: 7,
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: IRIS,
  },
  buttonPending: { opacity: 0.6 },
  buttonText: {
    fontFamily: font.medium,
    fontSize: 16,
    lineHeight: 24,
    color: auth.primaryFg,
  },
  underline: { textDecorationLine: "underline", color: auth.text },
  link: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: auth.link,
  },
});
