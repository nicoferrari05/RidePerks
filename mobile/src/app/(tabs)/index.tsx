import { useEffect } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { router, type Href } from "expo-router";
import { ArrowUpRight, QrCode } from "lucide-react-native";
import { BrandCard, useBrandColors } from "@/components/platform/BrandCard";
import { NightBand } from "@/components/platform/design";
import { PressScale } from "@/components/PressScale";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import {
  BenefitCard,
  BusinessMark,
  Button,
  Empty,
  H2,
  List,
  Muted,
  Panel,
  SectionHead,
  type BenefitTile,
} from "@/components/platform/ui";
import { appRoute } from "@/lib/routes";
import { HomeHero } from "@/components/platform/HomeHero";
import {
  ComingSoon,
  SetupProgress,
  UseRow,
  type SetupStep,
  type Use,
} from "@/components/platform/driver";
import { useApi } from "@/lib/use-api";
import { setDriverShortcuts } from "@/lib/quick-actions";
import type { Profile } from "@/lib/session";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Inicio (DashboardView on the web).
type Home = {
  profile: Profile;
  today_label: string;
  steps: SetupStep[];
  monthly: { total: number; count: number };
  total: { total: number; count: number };
  recent: Use[];
  has_history: boolean;
  live: boolean;
  featured: BenefitTile[];
  /** Last used and saved benefits (#8; missing from older servers). */
  quick?: (BenefitTile & { recent: boolean })[];
  unread: number;
  /** Rewards points (missing from older servers). */
  points?: number | null;
  /** Renew / reactivate the membership (December 18, 2026; missing from older servers). */
  membership?: { kind: "expiring" | "expired"; title: string; body: string; action: string; href: string } | null;
};

// The benefits a driver will most likely use next, two taps from opening
// the app to their code (#8, QuickAccess on the web). Since December 22,
// 2026 the tap goes straight to the code (app/code/[id].tsx).
function QuickAccess({ items }: { items: (BenefitTile & { recent: boolean })[] }) {
  const { c } = useTheme();
  return (
    <View>
      <SectionHead title="Tu código en un toque" />
      <View style={{ gap: 10 }}>
        {items.map((b) => (
          <PressScale
            key={b.id}
            onPress={() => router.push(("/code/" + b.id) as Href)}
            accessibilityRole="button"
            accessibilityLabel={
              (b.recent ? "Usado hace poco: " : "Guardado: ") + b.discount_label + " en " + b.business.name + ". Muestra tu código"
            }
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              borderRadius: 22,
              backgroundColor: c.surface,
              paddingVertical: 14,
              paddingLeft: 14,
              paddingRight: 16,
            }}
          >
            <BusinessMark category={b.category} logo={b.logo} name={b.business.name} />
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={{ fontFamily: font.semibold, fontSize: 16.3, lineHeight: 22, letterSpacing: -0.16, color: c.text }}
              >
                {b.discount_label}
              </Text>
              <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 14.1, lineHeight: 20, color: c.muted }}>
                {b.business.name}
              </Text>
              <Text style={{ marginTop: 2, fontFamily: font.medium, fontSize: 13.1, color: c.greenText }}>
                {b.recent ? "Usado hace poco" : "Guardado"}
              </Text>
            </View>
            <QrCode size={22} color={c.text} />
          </PressScale>
        ))}
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { c } = useTheme();
  const brandColors = useBrandColors();
  const { width } = useWindowDimensions();
  const { data, error, refreshing, reload } = useApi<Home>("/api/app/driver/home");
  const tile = Math.min((Math.min(width, 760) - 40) * 0.78, 300);
  const last = data?.quick?.find((q) => q.recent);
  const lastId = last?.id;
  const lastBusiness = last?.business.name;

  // The app icon's "Mostrar mi código" follows the last benefit used (#13).
  useEffect(() => {
    if (data) setDriverShortcuts(lastId && lastBusiness ? { id: lastId, business: lastBusiness } : null);
  }, [data, lastId, lastBusiness]);

  if (!data)
    return (
      // The blue is there from the first moment, not once the data arrives.
      <Screen tab header={<NightBand>{error ? null : <View style={{ height: 300 }} />}</NightBand>}>
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  const p = data.profile;
  return (
    <Screen
      tab
      refreshing={refreshing}
      onRefresh={reload}
      header={
        <HomeHero
          name={p.full_name}
          today={data.today_label}
          unread={data.unread}
          monthly={data.monthly}
          total={data.total}
          points={typeof data.points === "number" ? data.points : null}
          member={!data.steps.some((s) => s.label === "Activa tu membresía" && !s.completed)}
        />
      }
    >
      {data.membership && p.status !== "suspended" ? (
        // Shown only in the last 7 days or once it ended; the button opens
        // the pay sheet straight away (pagar=1), with the last plan ready.
        <Panel style={{ gap: 10, alignItems: "flex-start" }}>
          <H2>{data.membership.title}</H2>
          <Muted>{data.membership.body}</Muted>
          <Button
            label={data.membership.action}
            onPress={() => router.push(appRoute(data.membership!.href) ?? ("/settings/membership?pagar=1" as Href))}
            style={{ alignSelf: "stretch", marginTop: 6 }}
          />
        </Panel>
      ) : null}

      {p.status === "suspended" ? (
        <View style={{ gap: 10, padding: 20, borderRadius: 24, backgroundColor: c.accentSoft, alignItems: "flex-start" }}>
          <H2>Tu cuenta necesita atención</H2>
          <Muted>Escríbenos para revisar el estado de tu cuenta.</Muted>
          <Button label="Obtener ayuda" onPress={() => router.push("/settings/help")} style={{ marginTop: 6 }} />
        </View>
      ) : data.steps.length ? (
        <SetupProgress steps={data.steps} />
      ) : null}

      {data.live && data.quick?.length && p.status !== "suspended" ? <QuickAccess items={data.quick} /> : null}

      {typeof data.points === "number" && p.status !== "suspended" && (
        <PressScale
          onPress={() => router.push("/rewards" as Href)}
          accessibilityRole="button"
          accessibilityLabel={"Recompensas: " + data.points + " puntos"}
        >
          <BrandCard style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 20 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: font.semibold, fontSize: 18.4, color: brandColors.fg }}>
                {data.points.toLocaleString("es-PA")} {data.points === 1 ? "punto" : "puntos"}
              </Text>
              <Text style={{ fontFamily: font.regular, fontSize: 14.7, lineHeight: 21, color: brandColors.muted }}>
                Invita a un conductor y gana un mes gratis.
              </Text>
            </View>
            <ArrowUpRight size={20} color={brandColors.fg} />
          </BrandCard>
        </PressScale>
      )}

      <View>
        <SectionHead
          title="Para tu próxima parada"
          action={
            data.live && data.featured.length
              ? { label: "Ver todos", onPress: () => router.navigate("/benefits") }
              : undefined
          }
        />
        {data.live && data.featured.length ? (
          <ScrollView
            horizontal
            scrollsToTop={false}
            showsHorizontalScrollIndicator={false}
            snapToInterval={tile + 10}
            decelerationRate="fast"
            style={{ marginHorizontal: -20 }}
            contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}
          >
            {data.featured.map((b) => (
              <BenefitCard key={b.id} benefit={b} rail width={tile} />
            ))}
          </ScrollView>
        ) : (
          <ComingSoon />
        )}
      </View>

      <View>
        <SectionHead
          title="Últimos usos"
          action={data.has_history ? { label: "Ver todos", onPress: () => router.navigate("/history") } : undefined}
        />
        {data.recent.length ? (
          <List>
            {data.recent.map((r, i) => (
              <UseRow key={r.id} r={r} last={i === data.recent.length - 1} />
            ))}
          </List>
        ) : (
          <Empty title="Tu primer ahorro está por venir">
            Cuando un comercio confirme tu código, aparecerá aquí.
          </Empty>
        )}
      </View>
    </Screen>
  );
}
