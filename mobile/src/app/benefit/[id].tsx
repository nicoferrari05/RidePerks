import { useEffect, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeft, ArrowUpRight, Navigation, Phone, QrCode } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BenefitGone, LoadError, Loading, OfflineNote, Screen } from "@/components/platform/Screen";
import { openLink } from "@/lib/open-link";
import { BusinessMark, Button, H2, MenuRow, MenuTitle, Muted, OpenStatus, Panel, SubHeader, useType } from "@/components/platform/ui";
import { FavoriteButton } from "@/components/platform/driver";
import { Silk } from "@/components/platform/Silk";
import { PressScale } from "@/components/PressScale";
import { useApi } from "@/lib/use-api";
import { dayLabel, dayNames, phoneLink, type DayHours } from "@/lib/format";
import { directionsLink, homeService, placeName, type Place } from "@/lib/map-area";
import { BouncyAccordion } from "@/components/reacticx/BouncyAccordion";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// One benefit (BenefitDetailView on the web). Since December 22, 2026: the
// business's photo from edge to edge, the discount as the page's title, how
// to get there and the phone right under it, and "Generar mi código" always
// under the thumb. The code itself has its own screen (app/code/[id].tsx).

type Detail = {
  benefit: {
    id: string;
    title: string;
    description: string;
    discount_label: string;
    terms: string;
    category: string;
    monthly_limit: number | null;
    valid_until: string | null;
    /** "Valor regular $8.00. Para ti, gratis." (missing from older servers). */
    savings_line?: string | null;
    business: { name: string; address: string; phone: string | null };
  };
  /** Main address first, then each branch (missing from older servers). */
  places?: Place[];
  verified: boolean;
  /** Sent to verify and waiting (missing from older servers). */
  in_review?: boolean;
  saved: boolean;
  logo: string | null;
  photos: string[];
  hours: DayHours[] | null;
  status: string | null;
  today: number;
};

function HoursRow({ hours, today }: { hours: DayHours[]; today: number }) {
  const { c } = useTheme();
  return (
    <BouncyAccordion.Root plain>
      <BouncyAccordion.Item value="hours">
        <BouncyAccordion.Trigger title="Horario" value={dayLabel(hours[today])} />
        <BouncyAccordion.Content style={{ gap: 8 }}>
          {[1, 2, 3, 4, 5, 6, 0].map((day) => {
            const isToday = day === today;
            const style = {
              fontFamily: isToday ? font.semibold : font.regular,
              fontSize: 15,
              color: isToday ? c.text : c.muted,
            };
            return (
              <View key={day} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                <Text style={style}>{dayNames[day]}</Text>
                <Text style={style}>{dayLabel(hours[day])}</Text>
              </View>
            );
          })}
        </BouncyAccordion.Content>
      </BouncyAccordion.Item>
    </BouncyAccordion.Root>
  );
}

/** How far the page's rounded sheet climbs over the photo. */
const OVERLAP = 30;

/** The photos from edge to edge (they slide when there are several), with
 * the way back and the heart over them; the brand's blue without photos. */
function Hero({ photos: all, name, right }: { photos: string[]; name: string; right: React.ReactNode }) {
  const { c } = useTheme();
  // A photo that doesn't load leaves; with none left, the brand's blue.
  const [failed, setFailed] = useState<string[]>([]);
  const photos = all.filter((url) => !failed.includes(url));
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const tall = photos.length ? Math.round(Math.min(360, Math.max(230, height * 0.36))) : insets.top + 118;
  return (
    <View style={{ height: tall }}>
      {photos.length ? (
        <ScrollView
          horizontal
          pagingEnabled
          bounces={false}
          scrollsToTop={false}
          scrollEnabled={photos.length > 1}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          style={{ backgroundColor: c.surface2 }}
        >
          {photos.map((url, i) => (
            <Image
              key={url}
              source={{ uri: url }}
              accessibilityLabel={name + ", foto " + (i + 1)}
              contentFit="cover"
              onError={() => setFailed((list) => [...list, url])}
              transition={180}
              style={{ width, height: tall }}
            />
          ))}
        </ScrollView>
      ) : (
        <Silk variant="hero" />
      )}
      {photos.length ? (
        // Dark under the clock, so it reads on any photo.
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(11,18,32,0.55)", "rgba(11,18,32,0)"]}
          style={{ position: "absolute", left: 0, right: 0, top: 0, height: insets.top + 76 }}
        />
      ) : null}
      {photos.length > 1 ? (
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: OVERLAP + 12, flexDirection: "row", justifyContent: "center", gap: 6 }}>
          {photos.map((url, i) => (
            <View
              key={url}
              style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#ffffff", opacity: i === page ? 1 : 0.5 }}
            />
          ))}
        </View>
      ) : null}
      <View
        pointerEvents="box-none"
        style={{ position: "absolute", left: 20, right: 20, top: insets.top + 8, flexDirection: "row", justifyContent: "space-between" }}
      >
        <PressScale
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          style={{ width: 44, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: c.raised }}
        >
          <ArrowLeft size={20} color={c.text} />
        </PressScale>
        {right}
      </View>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: OVERLAP, borderTopLeftRadius: OVERLAP, borderTopRightRadius: OVERLAP, backgroundColor: c.bg }} />
    </View>
  );
}

export default function BenefitScreen() {
  const { id, codigo } = useLocalSearchParams<{ id: string; codigo?: string }>();
  const t = useType();
  const { c } = useTheme();
  const { data, error, gone, reload } = useApi<Detail>("/api/app/driver/benefits/" + id);

  // codigo=1: an app icon shortcut saved before the code had its own screen (#13).
  const direct = codigo === "1";
  useEffect(() => {
    if (direct) router.replace(("/code/" + id) as Href);
  }, [direct, id]);

  if (!data)
    return (
      <Screen>
        <SubHeader title="Beneficio" />
        {gone ? <BenefitGone /> : error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  const b = data.benefit;
  const places: Place[] = data.places?.length
    ? data.places
    : [{ key: "main", main: true, label: null, address: b.business.address, latitude: null, longitude: null }];
  const go = (place: Place) => openLink(directionsLink({ name: b.business.name, ...place }));
  return (
    <Screen
      offlineNote={false}
      headerEnds={1}
      header={
        <Hero
          photos={data.photos}
          name={b.business.name}
          right={<FavoriteButton kind="benefit" id={b.id} saved={data.saved} name={b.title} onCard />}
        />
      }
      footer={
        data.verified ? (
          <Button label="Generar mi código" icon={QrCode} onPress={() => router.push(("/code/" + b.id) as Href)} />
        ) : (
          <Button
            label={data.in_review ? "Estamos revisando tu perfil" : "Verifícate para usarlo"}
            variant={data.in_review ? "secondary" : "default"}
            onPress={() => router.push("/settings/verify")}
          />
        )
      }
    >
      {/* The logo sits across the photo's edge, like a seal on the page. */}
      <View style={{ marginTop: -24 - OVERLAP - 14, gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
          <View style={{ padding: 5, borderRadius: 25, marginLeft: -5, backgroundColor: c.bg }}>
            <BusinessMark category={b.category} logo={data.logo} name={b.business.name} soft size={68} />
          </View>
          <View style={{ paddingBottom: 6 }}>
            <OpenStatus status={data.status} />
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <Text
            accessibilityRole="header"
            style={{ fontFamily: font.semibold, fontSize: 40, lineHeight: 44, letterSpacing: -1.6, color: c.text }}
          >
            {b.discount_label}
          </Text>
          <Text style={{ fontFamily: font.regular, fontSize: 17, lineHeight: 24, color: c.text }}>{b.title}</Text>
          <Muted>{b.business.name}</Muted>
          {b.savings_line ? (
            <Text style={{ marginTop: 2, fontFamily: font.semibold, fontSize: 15.5, lineHeight: 21, color: c.greenText }}>{b.savings_line}</Text>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
          {places.length === 1 && !homeService(places[0]) ? (
            <Button label="Cómo llegar" icon={Navigation} variant="secondary" size="md" onPress={() => go(places[0])} style={{ flex: 1 }} />
          ) : null}
          {b.business.phone ? (
            <Button label="Llamar" icon={Phone} variant="secondary" size="md" onPress={() => openLink(phoneLink(b.business.phone!))} style={{ flex: 1 }} />
          ) : null}
        </View>
      </View>
      <OfflineNote />
      {b.description ? <Text style={t.body}>{b.description}</Text> : null}
      <Panel style={{ gap: 10 }}>
        <H2>Condiciones</H2>
        {b.terms ? <Muted>{b.terms}</Muted> : null}
        <Muted>
          {b.monthly_limit
            ? b.monthly_limit + (b.monthly_limit === 1 ? " uso" : " usos") + " por conductor al mes."
            : "Sin límite mensual de usos."}
          {b.valid_until ? " Disponible hasta el " + b.valid_until.split("-").reverse().join("/") + "." : ""}
        </Muted>
      </Panel>
      <View>
        {data.hours && <HoursRow hours={data.hours} today={data.today} />}
        {places.length > 1 ? (
          <View style={{ paddingTop: 20 }}>
            <MenuTitle>Cómo llegar</MenuTitle>
          </View>
        ) : null}
        {places.map((place) =>
          homeService(place) ? (
            <MenuRow key={place.key} label="Servicio" value={place.address} wrap icon={null} />
          ) : (
            <MenuRow
              key={place.key}
              label={places.length > 1 ? placeName(place) : "Dirección"}
              value={place.address}
              wrap
              icon={ArrowUpRight}
              onPress={() => go(place)}
            />
          ),
        )}
      </View>
    </Screen>
  );
}
