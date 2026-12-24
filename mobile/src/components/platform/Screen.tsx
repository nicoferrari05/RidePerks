import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, RefreshControl, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router, useScrollToTop } from "expo-router";
import { useOffline } from "@/lib/connectivity";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import { ClockStyle } from "./ClockStyle";
import { Empty } from "./ui";

/**
 * `.rp-main` + `.rp-stack`: the page frame. 24px from the top (plus the
 * notch), 20px sides, 28px between blocks, and room for the tab bar at the
 * bottom on tab screens.
 */
/** Past the bottom safe area, what a tab screen leaves for its bar and a
 * little air: iOS's own tab bar is about 62pt tall and sits in the safe
 * area; Android's dock is 70 tall plus its margin. */
const TAB_ROOM = Platform.OS === "ios" ? 66 : 100;
/** What the page leaves under its end for a footer button. */
const FOOTER_ROOM = 108;

/** "Sin conexión", only while there is none. */
export function OfflineNote() {
  const { c } = useTheme();
  if (!useOffline()) return null;
  return (
    <View
      accessibilityRole="alert"
      style={{ alignSelf: "center", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: c.surface }}
    >
      <Text style={{ fontFamily: font.medium, fontSize: 13.4, color: c.muted, textAlign: "center" }}>
        Sin conexión. Puede faltar lo más reciente.
      </Text>
    </View>
  );
}

export function Screen({
  children,
  header,
  headerEnds = 0.75,
  footer,
  offlineNote = true,
  tab = false,
  refreshing,
  onRefresh,
  onEndReached,
  topOn,
}: {
  children: ReactNode;
  /** Full-bleed top (Inicio's gradient hero): drawn edge to edge, under the notch. */
  header?: ReactNode;
  /** How much of the header is still dark, from its top: past that point the
   * clock turns dark. The blue melts into the page; a photo is solid (1). */
  headerEnds?: number;
  /** The page's main action, always in reach at the bottom (a benefit's
   * "Generar mi código"); the page scrolls behind it. */
  footer?: ReactNode;
  /** Off when the page puts <OfflineNote /> itself (its header overlaps). */
  offlineNote?: boolean;
  /** A dock screen: leave room for the floating bar. */
  tab?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Called while the end is still about a screen and a half away (the next page). */
  onEndReached?: () => void;
  /** When this changes the page goes back to its top: the list under the
   * finger became another one. */
  topOn?: string | null;
}) {
  const insets = useSafeAreaInsets();
  const { c, mode } = useTheme();
  // Tapping the open tab again scrolls its page back to the top, like every
  // iOS app (the system's own tab bar does it there too; on Android the dock
  // sends the tap). Inert on screens outside the tabs.
  const scroll = useRef<ComponentRef<typeof KeyboardAwareScrollView>>(null);
  useScrollToTop(scroll);
  const top = useRef(topOn);
  useEffect(() => {
    if (top.current === topOn) return;
    top.current = topOn;
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [topOn]);
  // The clock and battery are white over the blue hero; once it has scrolled
  // away they'd be white on a white page.
  const heroHeight = useRef(0);
  const [pastHero, setPastHero] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ClockStyle style={mode === "dark" || (header && !pastHero) ? "light" : "dark"} />
      {/* A field that gets focus scrolls up to sit above the keyboard, on
          iPhone and Android alike. The room under it is generous: for a
          multi-line field the library follows the caret, so this is what
          shows the rest of the box (and usually the button after it). */}
      <KeyboardAwareScrollView
        ref={scroll}
        bottomOffset={110}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        // Under a full-bleed hero, pulling past the top would open a white
        // band above the gradient: the page stops at its top instead. (That
        // also turns off pull-to-refresh there; the screen still refreshes
        // whenever it comes into view.)
        bounces={!header}
        overScrollMode={header ? "never" : "auto"}
        scrollEventThrottle={header ? 32 : onEndReached ? 120 : undefined}
        onScroll={
          onEndReached || header
            ? (e) => {
                const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
                if (header) setPastHero(contentOffset.y > heroHeight.current * headerEnds - insets.top);
                if (onEndReached && contentOffset.y + layoutMeasurement.height * 2.5 >= contentSize.height) onEndReached();
              }
            : undefined
        }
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
        contentContainerStyle={{ paddingBottom: (tab ? TAB_ROOM : footer ? FOOTER_ROOM : 40) + insets.bottom }}
      >
        {header ? <View onLayout={(e) => void (heroHeight.current = e.nativeEvent.layout.height)}>{header}</View> : null}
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
          {offlineNote && <OfflineNote />}
          {children}
        </View>
      </KeyboardAwareScrollView>
      {footer ? (
        <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
          {/* The page fades out under the button instead of a hard bar. */}
          <LinearGradient
            pointerEvents="none"
            colors={mode === "dark" ? ["rgba(11,18,32,0)", c.bg, c.bg] : ["rgba(255,255,255,0)", c.bg, c.bg]}
            locations={[0, 0.42, 1]}
            style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
          />
          <View
            style={{
              width: "100%",
              maxWidth: 760,
              alignSelf: "center",
              paddingTop: 28,
              paddingHorizontal: 20,
              paddingBottom: Math.max(insets.bottom, 12) + 8,
            }}
          >
            {footer}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** A gentle breath, like the web's rp-pulse: opacity only, so it costs
 * nothing per frame. */
const PULSE = { "50%": { opacity: 0.55 } };

/** First load: soft placeholder blocks (.rp-skeleton) that pulse while the
 * screen loads (still, with reduced motion). */
export function Loading() {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  return (
    <View style={{ gap: 16 }} accessibilityLabel="Cargando">
      {[120, 200, 120].map((height, i) => (
        <Animated.View
          key={i}
          style={[
            { height, borderRadius: 24, backgroundColor: c.surface, opacity: 0.8 },
            !reduce && {
              animationName: PULSE,
              animationDuration: 1200,
              animationIterationCount: "infinite",
              animationTimingFunction: "ease-in-out",
              // Each block a beat behind the one above.
              animationDelay: i * 120,
            },
          ]}
        />
      ))}
    </View>
  );
}

/** A benefit that is no longer there (an old notification or a shared link):
 * trying again can't help, so the way on is the catalogue. */
export function BenefitGone() {
  return (
    <Empty title="Este beneficio ya no está" action={{ label: "Ver beneficios", onPress: () => router.navigate("/benefits") }}>
      El comercio lo pausó o lo retiró.
    </Empty>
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
