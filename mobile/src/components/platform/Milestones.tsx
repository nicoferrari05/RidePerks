import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Tray } from "@/components/reacticx/Tray";
import { PressScale } from "@/components/PressScale";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import { Medal, TurningMedal, type Milestone } from "./Medal";
import { H2, Muted } from "./ui";

// "Logros" in Cuenta (December 22, 2026): the next mark with what's missing,
// then every medal, the latest first. Tapping one brings it up large, to
// turn with the finger.

export function Milestones({ items }: { items: Milestone[] }) {
  const { c } = useTheme();
  const [open, setOpen] = useState<Milestone | null>(null);
  // The last one shown stays drawn while the sheet leaves.
  const [shown, setShown] = useState<Milestone | null>(null);
  const reached = items.filter((m) => m.reached);
  const waiting = items.filter((m) => !m.reached);
  const next = waiting.length ? waiting.reduce((a, b) => (b.progress > a.progress ? b : a)) : null;
  const show = (m: Milestone) => {
    void Haptics.selectionAsync();
    setShown(m);
    setOpen(m);
  };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
        <H2>Logros</H2>
        <Muted>
          {reached.length} de {items.length}
        </Muted>
      </View>
      {next ? (
        <PressScale
          onPress={() => show(next)}
          scaleTo={0.985}
          accessibilityRole="button"
          accessibilityLabel={"Tu próximo logro: " + next.title + ". " + next.left}
          style={{ flexDirection: "row", alignItems: "center", gap: 16, padding: 16, borderRadius: 24, backgroundColor: c.surface }}
        >
          <Medal milestone={next} size={76} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: font.regular, fontSize: 14, lineHeight: 19, color: c.muted }}>Tu próximo logro</Text>
            <Text style={{ fontFamily: font.semibold, fontSize: 18, lineHeight: 23, letterSpacing: -0.35, color: c.text }}>{next.title}</Text>
            <Text style={{ fontFamily: font.medium, fontSize: 14.5, lineHeight: 20, color: c.greenText }}>{next.left}</Text>
          </View>
        </PressScale>
      ) : null}
      <ScrollView
        horizontal
        scrollsToTop={false}
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ paddingHorizontal: 13, gap: 6 }}
      >
        {[...reached].reverse().concat(waiting.filter((m) => m !== next)).map((m) => (
          <PressScale
            key={m.id}
            onPress={() => show(m)}
            accessibilityRole="button"
            accessibilityLabel={m.title + (m.reached ? ", logrado" : ". " + m.left)}
            style={{ width: 94, alignItems: "center", gap: 8, paddingVertical: 4 }}
          >
            <Medal milestone={m} size={80} />
            <Text
              numberOfLines={2}
              style={{ textAlign: "center", fontFamily: font.medium, fontSize: 13, lineHeight: 17, paddingHorizontal: 6, color: m.reached ? c.text : c.muted }}
            >
              {m.title}
            </Text>
          </PressScale>
        ))}
      </ScrollView>
      <Tray open={open !== null} onOpenChange={(o) => !o && setOpen(null)} label="Logro">
        <Tray.View id="default">
          {shown ? (
            <Tray.Body style={{ alignItems: "center", gap: 6, paddingTop: 18, paddingBottom: 30 }}>
              <TurningMedal milestone={shown} size={176} />
              <Text
                accessibilityRole="header"
                style={{ marginTop: 16, textAlign: "center", fontFamily: font.semibold, fontSize: 25, lineHeight: 30, letterSpacing: -0.6, color: c.text }}
              >
                {shown.title}
              </Text>
              <Tray.Text style={{ textAlign: "center" }}>{shown.reached ? shown.line : shown.left + "."}</Tray.Text>
            </Tray.Body>
          ) : null}
        </Tray.View>
      </Tray>
    </View>
  );
}
