import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { auth, font } from "@/theme/tokens";

// What the sign-in screens share with the rest of the app: the RidePerks
// logo and the error / success notice. The screens' own design (December 9,
// 2026) lives in ./auth-scene.tsx.

/** The symbol's blue (the logo of December 16, 2026). */
const IRIS = "#007ffa";

// The horizontal logo's two halves, cut from the designer's file by
// artifacts/brand-assets.py (the web's public/brand/rideperks-logo.png), so
// the symbol stays blue while the wordmark takes the text colour. Sizes keep
// the logo's own proportions: 999 × 180, symbol 180, gap 59, wordmark 760.
const LOCKUP_H = 30;
const MARK_W = (180 / 180) * LOCKUP_H;
const WORD_W = (760 / 180) * LOCKUP_H;
const LOCKUP_GAP = (59 / 180) * LOCKUP_H;

/** The RidePerks logo: the symbol and the RidePerks wordmark. `mono` paints
 * the symbol in the text colour too (the brand's one-colour logo, for the
 * logo on the blue: a blue symbol there would vanish). */
export function BrandLockup({
  color = auth.text,
  height = LOCKUP_H,
  mono = false,
}: {
  color?: string;
  height?: number;
  mono?: boolean;
}) {
  const k = height / LOCKUP_H;
  return (
    <View style={[styles.lockup, { gap: LOCKUP_GAP * k }]} accessibilityRole="header" accessibilityLabel="RidePerks">
      <Image
        source={require("../../assets/images/brand-mark.png")}
        tintColor={mono ? color : IRIS}
        contentFit="contain"
        style={{ width: MARK_W * k, height }}
        accessible={false}
      />
      <Image
        source={require("../../assets/images/brand-wordmark.png")}
        tintColor={color}
        contentFit="contain"
        style={{ width: WORD_W * k, height }}
        accessible={false}
      />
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

const styles = StyleSheet.create({
  lockup: { flexDirection: "row", alignItems: "center", gap: LOCKUP_GAP },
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
});
