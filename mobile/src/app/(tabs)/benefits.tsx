import { listItemIn } from "@/components/motion";
import { PressScale } from "@/components/PressScale";
import { openLink } from "@/lib/open-link";
import { openPhoneSettings } from "@/lib/ask";
import Animated from "react-native-reanimated";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Text, View } from "react-native";
import * as Location from "expo-location";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { ArrowUpRight, ChevronRight, Phone } from "lucide-react-native";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import {
  BenefitCard,
  BusinessMark,
  Button,
  Chips,
  Empty,
  H1,
  MenuRow,
  Muted,
  OpenStatus,
  Panel,
  Photos,
  SectionHead,
  TextLink,
  type BenefitTile,
} from "@/components/platform/ui";
import { ComingSoon, FavoriteButton } from "@/components/platform/driver";
import { FeaturedRail } from "@/components/platform/design";
import { BusinessMap } from "@/components/platform/BusinessMap";
import { useApi, usePagedApi } from "@/lib/use-api";
import { useGrowing } from "@/lib/use-growing";
import { categories, isOpen, matches, phoneLink } from "@/lib/format";
import { directionsLink, distanceLabel, homeService, nearestKm, placeName, type Branch } from "@/lib/map-area";
import { BouncyAccordion } from "@/components/reacticx/BouncyAccordion";
import { GooeySearchTabs } from "@/components/reacticx/gooey/GooeySearchTabs";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Beneficios and Comercios (BenefitsView / DirectoryView on the web), one
// screen with the same Beneficios | Comercios switch. Beneficios comes in
// pages, searched and filtered on the server with the web's rules
// (December 18, 2026); Comercios is filtered on the phone.

type Benefits = { live: boolean; benefits: BenefitTile[]; saved: string[]; next?: string | null; total?: number };
const PAGE = 20;
const benefitItems = (page: Benefits) => page.benefits;
type Business = {
  id: string;
  name: string;
  description: string;
  category: string;
  address: string;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Missing from older servers. */
  branches?: Branch[];
  logo: string | null;
  photos: string[];
  status: string | null;
  saved: boolean;
};
type Directory = { live: boolean; businesses: Business[] };

function NoMatches({
  savedOnly,
  filtered,
  clear,
  noneYet = false,
}: {
  savedOnly: boolean;
  filtered: boolean;
  clear: () => void;
  /** One business's benefits, and it has none. */
  noneYet?: boolean;
}) {
  if (noneYet)
    return (
      <Empty title="Todavía no tiene beneficios" action={{ label: "Ver todos", onPress: clear }}>
        Cuando publique uno, lo verás aquí.
      </Empty>
    );
  return (
    <Empty
      title={savedOnly ? "Todavía no tienes favoritos" : "No encontramos resultados"}
      action={filtered ? { label: "Quitar filtros", onPress: clear } : undefined}
    >
      {savedOnly
        ? "Toca el corazón en un beneficio o comercio para guardarlo aquí."
        : "Prueba con otra palabra o quita algún filtro."}
    </Empty>
  );
}

export default function BenefitsScreen() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ tab?: string; saved?: string; t?: string }>();
  const [tab, setTab] = useState<"benefits" | "directory">(params.tab === "directory" ? "directory" : "benefits");
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  // "Ver beneficios" on a business: only its benefits, with its name over the
  // list and "Ver todos" beside it. It used to type the name in the closed
  // search, where nobody could see it or take it off, and Comercios came back
  // with that one business alone (the user, December 23, 2026).
  const [only, setOnly] = useState<string | null>(null);
  const [category, setCategory] = useState("");
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(params.saved === "1");
  // Cerca de ti: the phone's location, only used here to sort (never sent).
  const [near, setNear] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [lastParams, setLastParams] = useState(params);
  if (params.tab !== lastParams.tab || params.saved !== lastParams.saved || params.t !== lastParams.t) {
    // Arriving again from a link (Favoritos in Cuenta, a notification). `t`
    // changes on every tap, so the same link works a second time.
    setLastParams(params);
    setOnly(null);
    if (params.tab) setTab(params.tab === "directory" ? "directory" : "benefits");
    if (params.saved) setSaved(params.saved === "1");
  }

  // Beneficios comes in pages of 20, filtered on the server (December 18,
  // 2026): the search waits for a short pause in the typing.
  const [query, setQuery] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), q.trim() ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);
  const benefitsPath =
    "/api/app/driver/benefits?limit=" +
    PAGE +
    (only || query ? "&q=" + encodeURIComponent(only ?? query) : "") +
    (category ? "&category=" + encodeURIComponent(category) : "") +
    (open ? "&open=1" : "") +
    (saved ? "&saved=1" : "");
  const benefits = usePagedApi<Benefits, BenefitTile>(benefitsPath, benefitItems, tab === "benefits");
  const directory = useApi<Directory>("/api/app/driver/directory", tab === "directory");
  const current = tab === "benefits" ? benefits : directory;
  // The answer for what was just typed or tapped is still on its way.
  const searching = benefits.stale || q.trim() !== query;
  const places = useGrowing(directory.data?.businesses.length ?? 0, 12, [q, open, saved, Boolean(near)].join("|"));

  const filtered = Boolean(only || q.trim() || category || open || saved);
  const clear = () => {
    setOnly(null);
    setQ("");
    setCategory("");
    setOpen(false);
    setSaved(false);
  };
  const toggles = [
    { id: "open", label: "Abierto ahora", selected: open, onPress: () => setOpen((v) => !v) },
    { id: "saved", label: "Favoritos", selected: saved, onPress: () => setSaved((v) => !v) },
  ];
  /** From a business to what it offers. */
  const showBenefits = (business: { name: string }) => {
    clear();
    setQuery("");
    setSearchOpen(false);
    setOnly(business.name);
    setTab("benefits");
  };
  const savedOnly = saved && !q.trim() && !category && !open;

  async function toggleNear() {
    if (near) return setNear(null);
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        // iOS asks once: after a "no", only the phone's settings change it.
        Alert.alert(
          "Sin acceso a tu ubicación",
          "Permite la ubicación de RidePerks en los ajustes del teléfono para ver qué te queda cerca. No sale de tu teléfono.",
          permission.canAskAgain
            ? undefined
            : [
                { text: "Ahora no", style: "cancel" },
                { text: "Abrir ajustes", onPress: openPhoneSettings },
              ],
        { cancelable: true },
      );
        return;
      }
      const pos =
        (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 })) ||
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      setNear({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    } catch {
      Alert.alert("No pudimos ver tu ubicación", "Intenta nuevamente en un momento.");
    } finally {
      setLocating(false);
    }
  }

  return (
    <Screen
      tab
      refreshing={current.refreshing}
      onRefresh={current.reload}
      topOn={only}
      onEndReached={tab === "benefits" ? () => void benefits.loadMore() : places.grow}
    >
      <H1>Beneficios</H1>
      {/* Reacticx Gooey Search Tabs: the search circle melts into a field
          and the tabs into a close button (December 10, 2026). */}
      <GooeySearchTabs
        label="Catálogo"
        tabs={[
          { id: "benefits", label: "Beneficios" },
          { id: "directory", label: "Comercios" },
        ]}
        tab={tab}
        onTabChange={(next) => {
          // Either tab, the open one too, starts from the whole list.
          setOnly(null);
          setTab(next);
        }}
        open={searchOpen}
        onOpenChange={setSearchOpen}
        query={q}
        onQueryChange={(text) => {
          setOnly(null);
          setQ(text);
        }}
        placeholder={tab === "benefits" ? "Buscar beneficios o comercios" : "Buscar comercios"}
        colors={{ blob: c.surface, text: c.text, muted: c.muted, indicator: c.thumb, indicatorShadow: c.shadow }}
      />

      {!current.data ? (
        current.error ? (
          <LoadError message={current.error} onRetry={current.reload} />
        ) : (
          <Loading />
        )
      ) : !current.data.live ? (
        <ComingSoon />
      ) : tab === "benefits" && benefits.data ? (
        <>
          <Chips
            items={[
              ...toggles,
              ...Object.entries(categories).map(([id, label]) => ({
                id,
                label,
                selected: category === id,
                onPress: () => setCategory((v) => (v === id ? "" : id)),
              })),
            ]}
          />
          {(() => {
            // The server filtered already; while a new search loads, the
            // page shown keeps to it too (the same rules), so nothing jumps.
            const savedIds = new Set(benefits.data.saved);
            const list = benefits.items.filter(
              (b) =>
                (!category || b.category === category) &&
                (!saved || savedIds.has(b.id)) &&
                (!open || isOpen(b.status)) &&
                (only ? b.business.name === only : matches(q, b.title, b.discount_label, b.description, b.business.name)),
            );
            const head = only ? (
              <SectionHead title={only} action={{ label: "Ver todos", onPress: () => setOnly(null) }} />
            ) : null;
            return list.length ? (
              <>
                {/* Photos first, while nothing is filtered (December 10, 2026). */}
                {!filtered && list.some((b) => b.photo) && (
                  <View>
                    <SectionHead title="Destacados" />
                    <FeaturedRail benefits={list} />
                  </View>
                )}
                <View>
                  {!filtered && list.some((b) => b.photo) && <SectionHead title="Todos los beneficios" />}
                  {head}
                  <View style={{ gap: 10 }}>
                    {list.map((b, i) => (
                      <Animated.View key={b.id} entering={listItemIn(i % PAGE)}>
                        <BenefitCard benefit={b} />
                      </Animated.View>
                    ))}
                  </View>
                  {/* The next page is usually here before the driver is: the
                      spinner shows only after a very fast scroll. */}
                  {benefits.hasMore ? (
                    <View style={{ height: 64, alignItems: "center", justifyContent: "center" }}>
                      {benefits.loadingMore ? <ActivityIndicator color={c.muted} /> : null}
                    </View>
                  ) : null}
                </View>
              </>
            ) : (
              <View>
                {head}
                {searching ? (
                  <Loading />
                ) : (
                  <NoMatches
                    savedOnly={savedOnly && !only}
                    filtered={filtered}
                    clear={clear}
                    noneYet={Boolean(only) && !category && !open && !saved}
                  />
                )}
              </View>
            );
          })()}
        </>
      ) : directory.data ? (
        <>
          <View style={{ gap: 12 }}>
            <Chips
              items={[
                {
                  id: "near",
                  label: locating ? "Buscando…" : "Cerca de ti",
                  selected: Boolean(near),
                  onPress: () => void toggleNear(),
                },
                ...toggles,
              ]}
            />
            {near && <Muted>Ordenados por distancia en línea recta. Tu ubicación no sale de tu teléfono.</Muted>}
          </View>
          {(() => {
            const distance = (b: Business) => (near ? nearestKm(b, near) : null);
            const list = directory.data.businesses.filter(
              (b) =>
                (!saved || b.saved) &&
                (!open || isOpen(b.status)) &&
                matches(
                  q,
                  b.name,
                  b.description,
                  b.address,
                  ...(b.branches || []).flatMap((r) => [r.label, r.address]),
                ),
            );
            if (near) list.sort((a, b) => (distance(a) ?? Infinity) - (distance(b) ?? Infinity));
            return list.length ? (
              <>
                {/* Its own block: the same air above (filters) and below (list). */}
                <BusinessMap businesses={list} located={Boolean(near)} onBenefits={showBenefits} />
                <View style={{ gap: 10 }}>
                  {list.slice(0, places.count).map((b, i) => (
                    <Animated.View key={b.id} entering={listItemIn(i % 12)}>
                      <BusinessCard
                        b={b}
                        km={distance(b)}
                        onBenefits={() => showBenefits(b)}
                        onSaved={(value) =>
                          directory.mutate((d) => ({
                            ...d,
                            businesses: d.businesses.map((x) => (x.id === b.id ? { ...x, saved: value } : x)),
                          }))
                        }
                      />
                    </Animated.View>
                  ))}
                </View>
              </>
            ) : (
              <NoMatches savedOnly={savedOnly} filtered={filtered} clear={clear} />
            );
          })()}
        </>
      ) : null}
      {/* "¿Falta un comercio?" (#12), at the end of both tabs like the web. */}
      <MenuRow label="¿Falta un comercio? Pídelo" onPress={() => router.push("/suggest" as Href)} />
    </Screen>
  );
}

function BusinessCard({
  b,
  km = null,
  onBenefits,
  onSaved,
}: {
  b: Business;
  km?: number | null;
  onBenefits: () => void;
  onSaved: (saved: boolean) => void;
}) {
  const { c } = useTheme();
  return (
    <Panel style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <BusinessMark category={b.category} logo={b.logo} name={b.name} />
        <View style={{ flex: 1 }}>
          <Text
            accessibilityRole="header"
            numberOfLines={2}
            style={{ fontFamily: font.semibold, fontSize: 19.2, lineHeight: 25, letterSpacing: -0.38, color: c.text }}
          >
            {b.name}
          </Text>
          <Muted>{b.address}</Muted>
          <OpenStatus status={b.status} />
          {km !== null ? <Muted>{distanceLabel(km)}</Muted> : null}
        </View>
        <FavoriteButton kind="business" id={b.id} saved={b.saved} name={b.name} onCard onChange={onSaved} />
      </View>
      {b.description ? <Muted>{b.description}</Muted> : null}
      <Photos urls={b.photos} name={b.name} wide />
      <Branches name={b.name} branches={b.branches || []} />
      <PressScale
        onPress={onBenefits}
        accessibilityRole="button"
        accessibilityLabel={"Ver los beneficios de " + b.name}
        style={{
          minHeight: 48,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          // The branches above already end in a line.
          borderTopWidth: b.branches?.length ? 0 : 1,
          marginTop: b.branches?.length ? -12 : 0,
          borderTopColor: c.line,
        }}
      >
        <Text style={{ fontFamily: font.medium, fontSize: 15.5, color: c.text }}>Ver beneficios</Text>
        <ChevronRight size={18} color={c.muted} />
      </PressScale>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {homeService(b) ? null : (
          <Button
            label="Cómo llegar"
            icon={ArrowUpRight}
            variant="white"
            size="md"
            onPress={() => openLink(directionsLink(b))}
          />
        )}
        {b.phone && (
          <Button
            label="Llamar"
            icon={Phone}
            variant="white"
            size="md"
            onPress={() => openLink(phoneLink(b.phone!))}
          />
        )}
      </View>
    </Panel>
  );
}

/** A business's other locations, folded under its card (`.rp-branches`). */
function Branches({ name, branches }: { name: string; branches: Branch[] }) {
  const { c } = useTheme();
  if (!branches.length) return null;
  return (
    <BouncyAccordion.Root plain style={{ borderTopWidth: 1, borderTopColor: c.line }}>
      <BouncyAccordion.Item value="branches">
        <BouncyAccordion.Trigger
          title={branches.length === 1 ? "1 sucursal más" : branches.length + " sucursales más"}
        />
        <BouncyAccordion.Content style={{ paddingBottom: 4 }}>
          {branches.map((r, i) => (
            <View
              key={i}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 8,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: c.line,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.semibold, fontSize: 15, color: c.text }}>
                  {placeName({ label: r.label, main: false })}
                </Text>
                <Muted>{r.address}</Muted>
              </View>
              <TextLink label="Cómo llegar" onPress={() => openLink(directionsLink({ name, ...r }))} />
            </View>
          ))}
        </BouncyAccordion.Content>
      </BouncyAccordion.Item>
    </BouncyAccordion.Root>
  );
}
