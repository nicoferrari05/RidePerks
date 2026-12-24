import { Children, createContext, Fragment, use, useState, type ReactNode } from "react";
import { ScrollView, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { ArrowLeft } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, type Href } from "expo-router";
import { PressScale } from "@/components/PressScale";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VerifiedShine } from "@/components/reacticx/VerifiedShine";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import { Glass } from "./Glass";
import { Silk } from "./Silk";
import { NumberTicker } from "@/components/beui/NumberTicker";
import { onPhone } from "@/components/motion";
import Animated, { ZoomIn } from "react-native-reanimated";

// The richer pieces of the December 10, 2026 design pass (the user found
// both apps "only black and white"): the night band behind a profile, menus
// grouped in cards, and bento tiles for numbers. Same tokens, type and
// gradients as the rest of the app (Silk, Glass); no decorative icons.

const WHITE = "#ffffff";
const SOFT = "rgba(255,255,255,0.94)";
const INK = "#0b1220";
const SEAL_IN = onPhone(ZoomIn.springify().stiffness(260).damping(13).delay(220));

// ---------- Name with the verified seal ----------

/**
 * A name with the verified seal after its last word, in both apps
 * (December 10, 2026). Each word is its own piece in a wrapping row and the
 * last word travels with the seal, so the seal always sits right after the
 * name, centred on that line, whether the name takes one line or three and
 * on every platform alike. (Inline in the text, iOS set the seal low; with
 * the whole name as one box, a name that wrapped pushed the seal to the far
 * edge.) Just the seal, no ring (the user, December 10, 2026).
 */
export function NameSeal({
  name,
  verified,
  style,
  size = 20,
  color = "#0a6fe0",
  label = "Cuenta verificada",
  center = false,
  inverted = false,
  landing = false,
}: {
  name: string;
  verified: boolean;
  /** The name's type: must set fontSize and lineHeight. */
  style: TextStyle;
  size?: number;
  color?: string;
  label?: string;
  center?: boolean;
  /** On the blue band: a white seal with a blue check, so it stands out. */
  inverted?: boolean;
  /** The seal springs in when the name gets verified on screen. */
  landing?: boolean;
}) {
  const words = name.trim().split(/\s+/);
  const last = words.pop() ?? "";
  const space = Math.round((style.fontSize ?? 16) * 0.27);
  return (
    <View
      accessible
      accessibilityLabel={name + (verified ? ", " + label : "")}
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: center ? "center" : "flex-start",
        columnGap: space,
      }}
    >
      {words.map((w, i) => (
        <Text key={i} style={[style, { flexShrink: 1 }]}>
          {w}
        </Text>
      ))}
      <View style={{ flexDirection: "row", alignItems: "center", flexShrink: 1, gap: Math.round(size * 0.3) }}>
        <Text style={[style, { flexShrink: 1 }]}>{last}</Text>
        {verified ? (
          // Wrapped so the layout checks find the seal's box beside its word.
          <Animated.View entering={landing ? SEAL_IN : undefined}>
            <VerifiedShine size={size} color={color} label={label} inverted={inverted} />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

// ---------- Night band ----------

const NIGHT = "#0b1220";
/** The light band's melt into the page: its height, and how far it runs past the band. */
const MELT = 190;
const MELT_BELOW = 160;
const OVERLAP = 40;
/** How far Inicio's gradient runs under a band without a photo. */
const HERO_BELOW = 110;
const TITLE = { fontFamily: font.semibold, fontSize: 32, lineHeight: 35.2, letterSpacing: -1.12, color: WHITE } as const;

/**
 * The top of a tab (Cuenta, Actividad, Comercios' Escanear) in Inicio's
 * gradient, so every tab shares one surface (December 16, 2026: it replaced
 * the navy band of December 10, which the user didn't like): brand blue
 * under the notch with white type, melting into the page under the band's
 * last block, where a light glass bar sits like Inicio's. Pass it as
 * <Screen header={...}>.
 * With `photo` the band is that picture under a navy veil instead (the
 * business's cover, when it chose one), melting into the page below.
 */
export function NightBand({
  title,
  right,
  photo,
  back = false,
  melt,
  below = HERO_BELOW,
  children,
}: {
  /** The tab's title, top left, where every other tab's H1 sits. */
  title?: string;
  /** A screen opened from Cuenta (Recompensas, Membresía): a round back
   * button and the title centred, like SubHeader, in white on the band. */
  back?: boolean;
  /** How far down the band's paint white text sits (Silk): less where it ends early. */
  melt?: number;
  /** How far the paint runs under the band. */
  below?: number;
  /** Top right: a round glass button (notifications). */
  right?: ReactNode;
  photo?: string | null;
  children?: ReactNode;
}) {
  const { mode, c } = useTheme();
  const dark = mode === "dark";
  const insets = useSafeAreaInsets();
  return (
    // The band ends 4 under its last block: with Screen's 24 that is the
    // page's usual 28 between blocks (the band used to leave ~90 of fade,
    // and "Tus usos" or the scan card sat far below it).
    <View style={{ paddingTop: insets.top + 24, paddingBottom: 4 }}>
      {photo ? (
        // The paint reaches MELT_BELOW past the band, under the content,
        // and melts into the page over MELT: a long, soft fade that takes
        // no room of its own.
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: -MELT_BELOW }}>
          {/* The band's paint runs OVERLAP into the melt, and the melt starts
              transparent over it: no edge where they meet. (A hard seam
              there showed as a line across the screen on the iPhone, and
              the stats' Liquid Glass bent it into a second outline.) */}
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: MELT - OVERLAP }}>
            {/* The band's own paint under the photo: while it loads, or
                if it can't, the white text still sits on blue. */}
            <Silk variant="hero" />
            <Image
              source={{ uri: photo }}
              contentFit="cover"
              contentPosition="center"
              transition={200}
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            />
            {/* Dark under the status bar, clear in the middle, night under the text. */}
            <LinearGradient
              colors={["rgba(11,18,32,0.6)", "rgba(11,18,32,0.1)", "rgba(11,18,32,0.82)", NIGHT]}
              locations={[0, 0.25, 0.6, 1]}
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            />
          </View>
          <LinearGradient
            colors={
              dark
                ? ["rgba(11,18,32,0)", NIGHT, c.bg]
                : ["rgba(11,18,32,0)", NIGHT, "#2a6cbd", "#9cc6ec", "#e4f0fa", c.bg]
            }
            locations={dark ? [0, 0.17, 1] : [0, 0.17, 0.27, 0.36, 0.44, 1]}
            style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: MELT + OVERLAP }}
          />
        </View>
      ) : (
        // Inicio's own gradient (Silk "hero"), edge to edge and under the
        // notch: brand blue on top, through the celeste, into the page right
        // past the band's last block (December 16, 2026; it replaced the
        // navy, which the user didn't like). Light and dark alike. It runs
        // HERO_BELOW under the band: these bands are shorter than Inicio's,
        // and ending at the band put the lines under a long name on the pale
        // part, where soft white text lost its contrast.
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: -below }}>
          <Silk variant="hero" melt={melt} />
        </View>
      )}
      <View style={{ width: "100%", maxWidth: 760, alignSelf: "center", paddingHorizontal: 20 }}>
        {back ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: -8 }}>
            <PressScale
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
              accessibilityRole="button"
              accessibilityLabel="Volver"
            >
              <Glass tone="onColor" style={{ width: 44, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center" }}>
                <ArrowLeft size={20} color={WHITE} />
              </Glass>
            </PressScale>
            <Text
              numberOfLines={1}
              accessibilityRole="header"
              style={{ flex: 1, textAlign: "center", fontFamily: font.semibold, fontSize: 16, letterSpacing: -0.16, color: WHITE }}
            >
              {title}
            </Text>
            <View style={{ width: 44 }} />
          </View>
        ) : title || right ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 36 }}>
            {title ? (
              <Text accessibilityRole="header" style={TITLE}>
                {title}
              </Text>
            ) : (
              <View />
            )}
            {right}
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}

/** The band's headline number, centred: a label, the figure, a line under it. */
export function BandFigure({
  label,
  value,
  caption,
  rolling = false,
  children,
}: {
  label: string;
  /** The digits roll to the value (beUI's Number): the savings figures. */
  rolling?: boolean;
  /** Left out, the label and caption only (Membresía with payments off). */
  value?: string;
  caption?: ReactNode;
  /** Under the figure: a meter. */
  children?: ReactNode;
}) {
  return (
    // Not one accessible block: VoiceOver reads the label, the figure, the
    // meter (a progress bar) and the line under it in order.
    // On an 8-point rhythm: 24 above, the label, the figure (52, so it leads
    // without dwarfing the 32-point title), 8, the meter, 8, the caption.
    <View style={{ alignItems: "center", marginTop: 24 }}>
      <Text style={{ textAlign: "center", fontFamily: font.regular, fontSize: 15, color: SOFT }}>{label}</Text>
      {value === undefined ? null : rolling ? (
        <NumberTicker
          text={value}
          containerStyle={{ marginTop: 2 }}
          style={{
            fontFamily: font.semibold,
            fontSize: value.length > 9 ? 44 : 52,
            lineHeight: 58,
            letterSpacing: -2,
            color: WHITE,
          }}
        />
      ) : (
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{
            marginTop: 2,
            fontFamily: font.semibold,
            fontSize: 52,
            lineHeight: 58,
            letterSpacing: -2,
            fontVariant: ["tabular-nums"],
            color: WHITE,
          }}
        >
          {value}
        </Text>
      )}
      {children}
      {caption ? (
        <Text style={{ marginTop: 8, textAlign: "center", fontFamily: font.regular, fontSize: 13.6, lineHeight: 19, color: SOFT }}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

// ---------- Profile hero ----------

/**
 * Cuenta (both apps) inside a NightBand: a large avatar (logo or initials)
 * on glass, the name with its seal, a line under it and glass pills.
 */
export function ProfileHero({
  title,
  name,
  subtitle,
  initials,
  logo,
  verified = false,
  verifiedLabel,
  pills = [],
  children,
}: {
  /** The screen's title, top left (Cuenta). */
  title: string;
  name: string;
  subtitle?: string;
  initials: string;
  /** A business logo: shown whole on white instead of the initials. */
  logo?: string | null;
  verified?: boolean;
  verifiedLabel?: string;
  pills?: string[];
  /** Under the pills: a glass stat bar, a picker. */
  children?: ReactNode;
}) {
  return (
    // With nothing under the name the band ends right there: a shorter melt,
    // so the page's first label isn't left on the blue.
    <NightBand title={title} melt={children ? 0.58 : 0.74} below={children ? undefined : 56}>
      <View style={{ alignItems: "center", marginTop: 26, marginBottom: children ? 0 : 20 }}>
        {logo ? (
          <View
            style={{
              width: 96,
              height: 96,
              borderRadius: 999,
              // 15: a square logo's corners stay inside the circle (with 12
              // they poked out on the iPhone). No clipping: it would cut the shadow.
              padding: 15,
              backgroundColor: WHITE,
              boxShadow: "0 10px 30px -12px rgba(0, 0, 0, 0.6)",
            }}
          >
            <Image source={{ uri: logo }} contentFit="contain" style={{ flex: 1 }} accessibilityIgnoresInvertColors />
          </View>
        ) : (
          <Glass
            tone="onColor"
            style={{ width: 96, height: 96, borderRadius: 999, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ fontFamily: font.semibold, fontSize: 32, letterSpacing: 0.5, color: WHITE }}>{initials}</Text>
          </Glass>
        )}
        <View style={{ marginTop: 16, alignSelf: "stretch" }}>
          <NameSeal
            name={name}
            verified={verified}
            center
            size={22}
            label={verifiedLabel}
            inverted
            style={{ fontFamily: font.semibold, fontSize: 24, lineHeight: 30, letterSpacing: -0.6, color: WHITE }}
          />
        </View>
        {subtitle ? (
          <Text style={{ marginTop: 4, textAlign: "center", fontFamily: font.regular, fontSize: 15, color: SOFT }}>
            {subtitle}
          </Text>
        ) : null}
        {pills.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 14 }}>
            {pills.map((p) => (
              // White with ink, like Inicio's "Compartir": it reads on any
              // part of the gradient (white text on glass faded where the
              // blue turns pale).
              <View
                key={p}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: WHITE,
                  boxShadow: "0 8px 20px -10px rgba(0, 40, 100, 0.55)",
                }}
              >
                <Text style={{ fontFamily: font.medium, fontSize: 13, color: INK }}>{p}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
      {children ? <View style={{ marginTop: 26 }}>{children}</View> : null}
    </NightBand>
  );
}

/**
 * A glass bar of two to four numbers at the foot of the band (Cuenta,
 * Escanear, Actividad): the same bar as Inicio's details, light glass with
 * the page's ink, where the gradient has melted to white. `title` says what
 * they cover ("Últimos 7 días"), so each label stays one word.
 */
export function GlassStats({ items, title }: { items: { label: string; value: string }[]; title?: string }) {
  const { c } = useTheme();
  return (
    <Glass style={{ borderRadius: 24, boxShadow: c.shadow }}>
      {title ? (
        <Text
          style={{
            paddingTop: 12,
            textAlign: "center",
            fontFamily: font.semibold,
            fontSize: 11.5,
            letterSpacing: 0.8,
            color: c.muted,
          }}
        >
          {title.toUpperCase()}
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "stretch", paddingTop: title ? 6 : 14, paddingBottom: 14 }}>
        {items.map((s, i) => (
          <Fragment key={s.label}>
            {i > 0 && <View style={{ width: 1, marginVertical: 4, backgroundColor: c.line }} />}
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 6 }}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={{ fontFamily: font.semibold, fontSize: 20, letterSpacing: -0.4, color: c.text, fontVariant: ["tabular-nums"] }}
              >
                {s.value}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                style={{ fontFamily: font.regular, fontSize: 13, color: c.muted }}
              >
                {s.label}
              </Text>
            </View>
          </Fragment>
        ))}
      </View>
    </Glass>
  );
}

// ---------- Grouped menus ----------

/** True inside a MenuGroup: rows drop their own rule (the group draws them). */
export const InMenuGroup = createContext(false);

/**
 * Settings-style group: an optional title, then the rows in one rounded card
 * with hairlines between them (iOS's inset grouped lists), instead of loose
 * ruled lines on the page.
 */
export function MenuGroup({ title, children, style }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, mode } = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={[{ gap: 10 }, style]}>
      {title ? (
        <Text
          accessibilityRole="header"
          style={{ marginLeft: 4, fontFamily: font.semibold, fontSize: 13, letterSpacing: 0.4, color: c.muted }}
        >
          {title.toUpperCase()}
        </Text>
      ) : null}
      {/* Dark: a translucent card, so the page's night glows through it. */}
      <View
        style={{
          paddingHorizontal: 16,
          borderRadius: 22,
          backgroundColor: mode === "dark" ? "rgba(255,255,255,0.06)" : c.surface,
        }}
      >
        <InMenuGroup value>
          {rows.map((row, i) => (
            <Fragment key={i}>
              {i > 0 && <View style={{ height: 1, backgroundColor: c.line }} />}
              {row}
            </Fragment>
          ))}
        </InMenuGroup>
      </View>
    </View>
  );
}

export function useInMenuGroup() {
  return use(InMenuGroup);
}

// ---------- Bento tiles ----------

/**
 * A number tile: label on top, a big figure, an optional line under it.
 * The figure that matters most goes in the NightBand instead (the user
 * didn't like the blue cards, December 10, 2026).
 */
export function StatTile({
  label,
  value,
  caption,
  big = false,
  style,
  children,
}: {
  label: string;
  value: string;
  caption?: string;
  /** The headline figure (a wider tile). */
  big?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Under the figure: a meter, a note. */
  children?: ReactNode;
}) {
  const { c } = useTheme();
  const size = big ? 52 : 30;
  return (
    <View
      accessible
      accessibilityLabel={label + ": " + value + (caption ? ". " + caption : "")}
      style={[
        {
          flex: 1,
          // Label, then the figure right under it, so figures line up across
          // a row whatever the captions do.
          gap: 8,
          padding: 18,
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: c.surface,
        },
        style,
      ]}
    >
      <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 13.6, lineHeight: 18, color: c.muted }}>
        {label}
      </Text>
      <View style={{ gap: 4 }}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{
            fontFamily: font.semibold,
            fontSize: size,
            lineHeight: size * 1.08,
            letterSpacing: -size * 0.04,
            fontVariant: ["tabular-nums"],
            color: c.text,
          }}
        >
          {value}
        </Text>
        {caption ? (
          <Text numberOfLines={2} style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: c.muted }}>
            {caption}
          </Text>
        ) : null}
        {children}
      </View>
    </View>
  );
}

/** Two tiles side by side. */
export function TileRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", gap: 10 }}>{children}</View>;
}

// ---------- Photo cards ----------

type Featured = {
  id: string;
  title: string;
  discount_label: string;
  business: { name: string };
  logo: string | null;
  photo?: string | null;
  status: string | null;
};

/**
 * Destacados: benefits whose business has a photo, sideways, each the photo
 * under a navy veil with the offer in white (December 10, 2026: the user
 * wanted the photos businesses publish to show).
 */
export function FeaturedRail({ benefits }: { benefits: Featured[] }) {
  // One per business: two benefits of one place would repeat its photo.
  const seen = new Set<string>();
  const items = benefits
    .filter((b) => b.photo && !seen.has(b.business.name) && seen.add(b.business.name))
    .slice(0, 8);
  if (!items.length) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={272}
      decelerationRate="fast"
      // Edge to edge, the first card lined up with the page.
      style={{ marginHorizontal: -20 }}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
    >
      {items.map((b) => (
        <FeaturedCard key={b.id} benefit={b} />
      ))}
    </ScrollView>
  );
}

// What a featured card does with any picture (December 10, 2026):
// - Any shape: the photo covers the 260 x 300 card, centred, so a wide or a
//   tall photo is cropped at its edges, never stretched or letterboxed; the
//   dark fades top and bottom keep the text and the pill readable on any
//   photo, bright or busy.
// - Only a logo, no photo: that business's benefits don't enter Destacados
//   (the rail takes only benefits with a photo, one per business); they stay
//   in "Todos los beneficios" with their logo. With no photos at all, neither
//   heading shows and the list is as before.
// - A photo that can't load (removed, offline): the card turns to the navy
//   band instead of an empty frame, the logo and the text still on it.
function FeaturedCard({ benefit: b }: { benefit: Featured }) {
  const open = Boolean(b.status && b.status.startsWith("Abierto"));
  const [broken, setBroken] = useState(false);
  return (
    <PressScale
      onPress={() => router.push(("/benefit/" + b.id) as Href)}
      accessibilityRole="link"
      accessibilityLabel={b.discount_label + ", " + b.title + ", " + b.business.name}
      style={{ width: 260, height: 300, borderRadius: 28, overflow: "hidden", backgroundColor: NIGHT }}
    >
      {broken ? (
        <Silk variant="card" />
      ) : (
        <Image
          source={{ uri: b.photo! }}
          contentFit="cover"
          contentPosition="center"
          transition={200}
          onError={() => setBroken(true)}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
      )}
      <LinearGradient
        colors={["rgba(11,18,32,0.35)", "rgba(11,18,32,0)", "rgba(11,18,32,0.78)", "rgba(11,18,32,0.95)"]}
        locations={[0, 0.3, 0.68, 1]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />
      {/* A soft shade in the top corner, so "Abierto" reads on any photo. */}
      <LinearGradient
        colors={["rgba(11,18,32,0.55)", "rgba(11,18,32,0)"]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.45, y: 0.32 }}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />
      <View style={{ flex: 1, justifyContent: "space-between", padding: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          {b.logo ? (
            <View style={{ width: 40, height: 40, borderRadius: 999, padding: 6, overflow: "hidden", backgroundColor: WHITE }}>
              <Image source={{ uri: b.logo }} contentFit="contain" style={{ flex: 1 }} accessibilityIgnoresInvertColors />
            </View>
          ) : (
            <View />
          )}
          {b.status ? (
            <Glass tone="onColor" dark tint="rgba(11,18,32,0.32)" style={{ borderRadius: 999 }}>
              <Text style={{ paddingHorizontal: 10, paddingVertical: 5, fontFamily: font.semibold, fontSize: 12, color: WHITE }}>
                {open ? "Abierto" : "Cerrado"}
              </Text>
            </Glass>
          ) : null}
        </View>
        <View style={{ gap: 4 }}>
          <Text numberOfLines={2} style={{ fontFamily: font.semibold, fontSize: 26, lineHeight: 30, letterSpacing: -0.9, color: WHITE }}>
            {b.discount_label}
          </Text>
          <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 14.4, color: SOFT }}>
            {b.title}
          </Text>
          <Text numberOfLines={1} style={{ fontFamily: font.medium, fontSize: 13, color: SOFT }}>
            {b.business.name}
          </Text>
        </View>
      </View>
    </PressScale>
  );
}
