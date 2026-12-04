import type { ReactNode } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useOffline } from "@/lib/connectivity";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import { Empty } from "./ui";

/**
 * `.rp-main` + `.rp-stack`: the page frame. 24px from the top (plus the
 * notch), 20px sides, 28px between blocks, and room for the floating dock
 * at the bottom on tab screens.
 */
export function Screen({
  children,
  header,
  tab = false,
  refreshing,
  onRefresh,
}: {
  children: ReactNode;
  /** Full-bleed top (Inicio's gradient hero): drawn edge to edge, under the notch. */
  header?: ReactNode;
  /** A dock screen: leave room for the floating bar. */
  tab?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { c, mode } = useTheme();
  const offline = useOffline();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={mode === "dark" || header ? "light" : "dark"} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        // Under a full-bleed hero, pulling past the top would open a white
        // band above the gradient: the page stops at its top instead. (That
        // also turns off pull-to-refresh there; the screen still refreshes
        // whenever it comes into view.)
        bounces={!header}
        overScrollMode={header ? "never" : "auto"}
        refreshControl={
          onRefresh && !header ? (
            <RefreshControl
              refreshing={Boolean(refreshing)}
              onRefresh={onRefresh}
              tintColor={c.muted}
              colors={[c.text]}
              progressViewOffset={insets.top}
            />
          ) : undefined
        }
        contentContainerStyle={{ paddingBottom: (tab ? 124 : 40) + insets.bottom }}
      >
        {header}
        <View
          style={{
            width: "100%",
            maxWidth: 760,
            alignSelf: "center",
            paddingTop: header ? 24 : 24 + insets.top,
            paddingHorizontal: 20,
            gap: 28,
          }}
        >
          {offline && (
            <View
              accessibilityRole="alert"
              style={{ alignSelf: "center", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: c.surface }}
            >
              <Text style={{ fontFamily: font.medium, fontSize: 13.4, color: c.muted, textAlign: "center" }}>
                Sin conexión. Ves lo último que se cargó.
              </Text>
            </View>
          )}
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

/** First load: soft placeholder blocks (.rp-skeleton). */
export function Loading() {
  const { c } = useTheme();
  return (
    <View style={{ gap: 16 }} accessibilityLabel="Cargando">
      {[120, 200, 120].map((height, i) => (
        <View
          key={i}
          style={{ height, borderRadius: 24, backgroundColor: c.surface, opacity: 0.8 }}
        />
      ))}
    </View>
  );
}

/** Couldn't load and nothing cached: say so and offer to retry. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Empty title="No pudimos cargar esta pantalla" action={{ label: "Reintentar", onPress: onRetry }}>
      {message}
    </Empty>
  );
}
