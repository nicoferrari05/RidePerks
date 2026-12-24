import { Text, View } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { Bell } from "lucide-react-native";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Empty, H1, Muted } from "@/components/platform/ui";
import { Scanner } from "@/components/platform/Scanner";
import { Glass } from "@/components/platform/Glass";
import { GlassStats, NightBand } from "@/components/platform/design";
import { JoinAsStaff } from "@/components/platform/JoinAsStaff";
import { PressScale } from "@/components/PressScale";
import type { BusinessHome } from "@/components/platform/business";
import { useApi } from "@/lib/use-api";
import { useCover } from "@/lib/cover";
import { businessInitials } from "@/lib/format";
import { font } from "@/theme/tokens";

// Escanear (ScanView on the web): the first thing anyone at the counter needs.
// December 10, 2026: the night band on top with the business's logo and name
// (its first photo instead only when it chose that in Cuenta: on the iPhone a
// busy photo made the numbers unreadable), for the owner the last 7 days on
// glass, and the scanner below.

const WHITE = "#ffffff";

type Week = { uses: number; savings: string; drivers: number };

function NotificationsButton({ unread }: { unread: number }) {
  return (
    <PressScale
      onPress={() => router.push("/notifications")}
      accessibilityRole="button"
      accessibilityLabel={unread ? "Notificaciones, " + unread + (unread === 1 ? " nueva" : " nuevas") : "Notificaciones"}
    >
      <Glass tone="onColor" interactive style={{ width: 44, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center" }}>
        <Bell size={19} color={WHITE} />
      </Glass>
      {unread > 0 && (
        <View
          style={{
            position: "absolute",
            top: -2,
            right: -2,
            minWidth: 19,
            height: 19,
            paddingHorizontal: 5,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: WHITE,
          }}
        >
          <Text style={{ fontFamily: font.bold, fontSize: 11, lineHeight: 13, color: "#0058b8" }}>{unread > 9 ? "9+" : unread}</Text>
        </View>
      )}
    </PressScale>
  );
}

function Cover({ home, week }: { home: BusinessHome; week: Week | null }) {
  const cover = useCover();
  const b = home.business!;
  const photo = cover === "photo" ? b.photo : null;
  return (
    <NightBand photo={photo}>
      {/* One row: logo, name and address, the bell (December 10, 2026: the
          bell alone on its own row left a hole above the name). */}
      <View style={{ marginTop: photo ? 120 : 8, flexDirection: "row", alignItems: "center", gap: 12 }}>
        {b.logo ? (
          <View style={{ width: 52, height: 52, borderRadius: 999, padding: 8, overflow: "hidden", backgroundColor: WHITE }}>
            <Image source={{ uri: b.logo }} contentFit="contain" style={{ flex: 1 }} accessibilityIgnoresInvertColors />
          </View>
        ) : (
          <Glass tone="onColor" style={{ width: 52, height: 52, borderRadius: 999, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: font.semibold, fontSize: 18, color: WHITE }}>{businessInitials(b.name)}</Text>
          </Glass>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            accessibilityRole="header"
            numberOfLines={2}
            style={{ fontFamily: font.semibold, fontSize: 21, lineHeight: 25, letterSpacing: -0.5, color: WHITE }}
          >
            {b.name}
          </Text>
          <Text numberOfLines={2} style={{ fontFamily: font.regular, fontSize: 13.6, lineHeight: 19, color: "rgba(255,255,255,0.94)" }}>
            {b.address}
          </Text>
        </View>
        <NotificationsButton unread={home.unread} />
      </View>
      {week && (
        <View style={{ marginTop: 22 }}>
          {/* The title says the period, so each label is one word. */}
          <GlassStats
            title="Últimos 7 días"
            items={[
              { label: "Usos", value: String(week.uses) },
              { label: "Descontado", value: week.savings },
              { label: "Conductores", value: String(week.drivers) },
            ]}
          />
        </View>
      )}
    </NightBand>
  );
}

export default function ScanScreen() {
  const { data, error, refreshing, reload } = useApi<BusinessHome>("/api/app/business/home");
  // This week's numbers, for the owner (staff can't read Actividad).
  const owner = data?.role === "owner" && Boolean(data.business);
  const week = useApi<Week>("/api/app/business/activity?period=7", owner);

  if (!data)
    return (
      <Screen tab header={<NightBand>{error ? null : <View style={{ height: 150 }} />}</NightBand>}>
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  if (!data.business)
    return (
      <Screen tab refreshing={refreshing} onRefresh={reload}>
        <H1>Tu comercio</H1>
        <Empty
          title={data.profile.status === "suspended" ? "Tu cuenta está suspendida" : "Falta vincular tu comercio"}
        >
          <Muted>
            {data.profile.status === "suspended"
              ? "Escríbenos para revisar tu cuenta."
              : "Si eres el responsable, RidePerks vinculará tu comercio a esta cuenta. Cuando lo haga, podrás validar beneficios aquí."}
          </Muted>
          <Muted style={{ marginTop: 12 }}>
            {data.profile.full_name} · {data.profile.phone}
          </Muted>
        </Empty>
        {data.profile.status !== "suspended" && <JoinAsStaff onJoined={reload} />}
      </Screen>
    );

  return (
    <Screen tab headerEnds={data.business?.photo ? 1 : undefined} header={<Cover home={data} week={owner ? (week.data ?? null) : null} />}>
      <Scanner />
    </Screen>
  );
}
