import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { auth, font } from "@/theme/tokens";

// What the sign-in screens share with the rest of the app: the RidePerks
// logo and the error / success notice. The screens' own design (December 9,
// 2026) lives in ./auth-scene.tsx.

/** The landing's blue: the "rp" mark. */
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
