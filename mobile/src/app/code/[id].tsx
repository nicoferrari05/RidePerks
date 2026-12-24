import { useCallback, useRef, useState, type ComponentRef } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ClockStyle } from "@/components/platform/ClockStyle";
import { X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BenefitCode, type Confirmed } from "@/components/platform/BenefitCode";
import { Celebration } from "@/components/platform/Celebration";
import { BenefitGone, Loading, LoadError } from "@/components/platform/Screen";
import { BusinessMark } from "@/components/platform/ui";
import { PressScale } from "@/components/PressScale";
import { askForReviewOnce } from "@/lib/review";
import { homeService, type Place } from "@/lib/map-area";
import { useApi } from "@/lib/use-api";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// The code at the counter, alone on the screen (December 22, 2026; it was a
// box in the middle of the benefit's page): the discount, the QR and the
// time left. It makes the code as it opens. When the counter confirms it,
// the blue of "Ahorraste" opens over it (Celebration).

type Detail = {
  benefit: { id: string; title: string; discount_label: string; category: string; business: { name: string } };
  verified: boolean;
  /** Sent to verify and waiting (missing from older servers). */
  in_review?: boolean;
  logo: string | null;
  places?: Place[];
};

export default function CodeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // The same address as the benefit's page: already loaded, it shows at once.
  const { data, error, gone, reload } = useApi<Detail>("/api/app/driver/benefits/" + id);
  const [won, setWon] = useState<Confirmed | null>(null);
  const [from, setFrom] = useState<{ x: number; y: number }>();
  const qr = useRef<ComponentRef<typeof View>>(null);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  }, []);

  const confirmed = useCallback((r: Confirmed) => {
    const box = qr.current;
    if (!box) return setWon(r);
    box.measureInWindow((x, y, w, h) => {
      if (w > 0) setFrom({ x: x + w / 2, y: y + h / 2 });
      setWon(r);
    });
  }, []);

  const done = useCallback(() => {
    close();
    // The store's own rating prompt, after the first benefit ever and once
    // its celebration is over, never on top of it.
    if (won?.first) setTimeout(() => void askForReviewOnce(), 900);
  }, [close, won]);

  const b = data?.benefit;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ClockStyle style={mode === "dark" || won ? "light" : "dark"} />
      <ScrollView
        bounces={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 20,
          paddingHorizontal: 20,
          width: "100%",
          maxWidth: 560,
          alignSelf: "center",
        }}
      >
        {!b ? (
          <View style={{ marginTop: 68 }}>{gone ? <BenefitGone /> : error ? <LoadError message={error} onRetry={reload} /> : <Loading />}</View>
        ) : (
          // The logo shares the close button's row, so the QR, the time and the
          // code to dictate all fit without scrolling.
          <View style={{ flex: 1, justifyContent: "center", gap: height < 720 ? 18 : 28, paddingBottom: 12 }}>
            <View style={{ alignItems: "center", gap: 12 }}>
              <BusinessMark category={b.category} logo={data.logo} name={b.business.name} soft />
              <View style={{ alignItems: "center", gap: 2 }}>
                <Text
                  accessibilityRole="header"
                  style={{ textAlign: "center", fontFamily: font.semibold, fontSize: 34, lineHeight: 39, letterSpacing: -1.2, color: c.text }}
                >
                  {b.discount_label}
                </Text>
                <Text style={{ textAlign: "center", fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: c.muted }}>
                  {b.business.name}
                </Text>
              </View>
            </View>
            <View ref={qr} collapsable={false}>
              <BenefitCode benefitId={b.id} verified={data.verified} inReview={Boolean(data.in_review)} atHome={data.places?.length === 1 && homeService(data.places[0])} maxQr={Math.min(width - 104, height - insets.top - insets.bottom - 456)} onConfirmed={confirmed} />
            </View>
          </View>
        )}
      </ScrollView>
      {/* Over the page and last, so it always takes the tap. */}
      <PressScale
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
        style={{ position: "absolute", left: 20, top: insets.top + 12, width: 44, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: c.surface }}
      >
        <X size={20} color={c.text} />
      </PressScale>
      {won && b ? (
        <Celebration
          amount={won.amount}
          business={b.business.name}
          logo={data.logo}
          first={won.first}
          reward={won.reward}
          from={from}
          onDone={done}
        />
      ) : null}
    </View>
  );
}
