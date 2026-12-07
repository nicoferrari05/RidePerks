import { listItemIn } from "@/components/motion";
import Animated from "react-native-reanimated";
import { useState } from "react";
import { Alert, Linking, Text, TextInput, View } from "react-native";
import * as Location from "expo-location";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { ArrowUpRight, Phone, Search } from "lucide-react-native";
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
  Segmented,
  TextLink,
  type BenefitTile,
} from "@/components/platform/ui";
import { ComingSoon, FavoriteButton } from "@/components/platform/driver";
import { BusinessMap } from "@/components/platform/BusinessMap";
import { useApi } from "@/lib/use-api";
import { categories, isOpen, matches, phoneLink } from "@/lib/format";
import { directionsLink, distanceLabel, nearestKm, placeName, type Branch } from "@/lib/map-area";
import { BouncyAccordion } from "@/components/reacticx/BouncyAccordion";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Beneficios and Comercios (BenefitsView / DirectoryView on the web), one
// screen with the same Beneficios | Comercios switch. Search and filters
// apply on the phone, with the web's rules.

type Benefits = { live: boolean; benefits: BenefitTile[]; saved: string[] };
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

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ justifyContent: "center" }}>
      <View style={{ position: "absolute", left: 16, zIndex: 1 }} pointerEvents="none">
        <Search size={18} color={c.faint} />
      </View>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={label}
        placeholderTextColor={c.faint}
        accessibilityLabel={label}
        maxLength={60}
        returnKeyType="search"
        autoCorrect={false}
        clearButtonMode="while-editing"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          minHeight: 50,
          paddingLeft: 44,
          paddingRight: 16,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: focused ? c.text : "transparent",
          backgroundColor: focused ? c.raised : c.surface,
          fontFamily: font.regular,
          fontSize: 16,
          color: c.text,
        }}
      />
    </View>
  );
}

function NoMatches({ savedOnly, filtered, clear }: { savedOnly: boolean; filtered: boolean; clear: () => void }) {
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
  const params = useLocalSearchParams<{ tab?: string; saved?: string }>();
  const [tab, setTab] = useState<"benefits" | "directory">(params.tab === "directory" ? "directory" : "benefits");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(params.saved === "1");
  // Cerca de ti: the phone's location, only used here to sort (never sent).
  const [near, setNear] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [lastParams, setLastParams] = useState(params);
  if (params.tab !== lastParams.tab || params.saved !== lastParams.saved) {
    // Arriving again from a link (Favoritos in Cuenta, a notification).
    setLastParams(params);
    if (params.tab) setTab(params.tab === "directory" ? "directory" : "benefits");
    if (params.saved) setSaved(params.saved === "1");
  }

  const benefits = useApi<Benefits>("/api/app/driver/benefits", tab === "benefits");
  const directory = useApi<Directory>("/api/app/driver/directory", tab === "directory");
  const current = tab === "benefits" ? benefits : directory;

  const filtered = Boolean(q.trim() || category || open || saved);
  const clear = () => {
    setQ("");
    setCategory("");
    setOpen(false);
    setSaved(false);
  };
  const toggles = [
    { id: "open", label: "Abierto ahora", selected: open, onPress: () => setOpen((v) => !v) },
    { id: "saved", label: "Favoritos", selected: saved, onPress: () => setSaved((v) => !v) },
  ];
  const savedOnly = saved && !q.trim() && !category && !open;

  async function toggleNear() {
    if (near) return setNear(null);
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Sin acceso a tu ubicación",
          "Para ordenar los comercios por cercanía, permite la ubicación de RidePerks en los ajustes del teléfono.",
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
    <Screen tab refreshing={current.refreshing} onRefresh={current.reload}>
      <H1>Beneficios</H1>
      <Segmented
        label="Catálogo"
        value={tab}
        onChange={setTab}
        options={[
          { id: "benefits", label: "Beneficios" },
          { id: "directory", label: "Comercios" },
        ]}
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
          <View style={{ gap: 12 }}>
            <SearchBox value={q} onChange={setQ} label="Buscar beneficios o comercios" />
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
          </View>
          {(() => {
            const savedIds = new Set(benefits.data.saved);
            const list = benefits.data.benefits.filter(
              (b) =>
                (!category || b.category === category) &&
                (!saved || savedIds.has(b.id)) &&
                (!open || isOpen(b.status)) &&
                matches(q, b.title, b.discount_label, b.description, b.business.name),
            );
            return list.length ? (
              <View style={{ gap: 10 }}>
                {list.map((b, i) => (
                  <Animated.View key={b.id} entering={listItemIn(i)}>
                    <BenefitCard benefit={b} />
                  </Animated.View>
                ))}
              </View>
            ) : (
              <NoMatches savedOnly={savedOnly} filtered={filtered} clear={clear} />
            );
          })()}
        </>
      ) : directory.data ? (
        <>
          <View style={{ gap: 12 }}>
            <SearchBox value={q} onChange={setQ} label="Buscar comercios" />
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
              <View style={{ gap: 10 }}>
                <BusinessMap businesses={list} />
                {list.map((b, i) => (
                  <Animated.View key={b.id} entering={listItemIn(i)}>
                  <BusinessCard
                    b={b}
                    km={distance(b)}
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
  onSaved,
}: {
  b: Business;
  km?: number | null;
  onSaved: (saved: boolean) => void;
}) {
  const { c } = useTheme();
  return (
    <Panel style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <BusinessMark category={b.category} logo={b.logo} />
        <View style={{ flex: 1 }}>
          <Text
            accessibilityRole="header"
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
      <Photos urls={b.photos} name={b.name} />
      <Branches name={b.name} branches={b.branches || []} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <Button
          label="Cómo llegar"
          icon={ArrowUpRight}
          variant="white"
          size="md"
          onPress={() => void Linking.openURL(directionsLink(b))}
        />
        {b.phone && (
          <Button
            label="Llamar"
            icon={Phone}
            variant="white"
            size="md"
            onPress={() => void Linking.openURL(phoneLink(b.phone!))}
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
              <TextLink label="Cómo llegar" onPress={() => void Linking.openURL(directionsLink({ name, ...r }))} />
            </View>
          ))}
        </BouncyAccordion.Content>
      </BouncyAccordion.Item>
    </BouncyAccordion.Root>
  );
}
