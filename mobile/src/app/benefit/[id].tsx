import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ArrowUpRight, Phone } from "lucide-react-native";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { openLink } from "@/lib/open-link";
import {
  BusinessMark,
  H2,
  MenuRow,
  MenuTitle,
  Muted,
  OpenStatus,
  Panel,
  Photos,
  SubHeader,
  useType,
} from "@/components/platform/ui";
import { FavoriteButton } from "@/components/platform/driver";
import { BenefitCode } from "@/components/platform/BenefitCode";
import { useApi } from "@/lib/use-api";
import { dayLabel, dayNames, phoneLink, type DayHours } from "@/lib/format";
import { directionsLink, placeName, type Place } from "@/lib/map-area";
import { BouncyAccordion } from "@/components/reacticx/BouncyAccordion";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// One benefit (BenefitDetailView on the web): the discount, the code to
// show at the counter, conditions, hours and how to get there.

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

export default function BenefitScreen() {
  // codigo=1: opened from the app icon's "Mostrar mi código" (#13).
  const { id, codigo } = useLocalSearchParams<{ id: string; codigo?: string }>();
  const t = useType();
  const { c } = useTheme();
  const { data, error, refreshing, reload } = useApi<Detail>("/api/app/driver/benefits/" + id);

  if (!data)
    return (
      <Screen>
        <SubHeader title="Beneficio" />
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  const b = data.benefit;
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <SubHeader
        title={b.business.name}
        action={<FavoriteButton kind="benefit" id={b.id} saved={data.saved} name={b.title} />}
      />
      <View style={{ alignItems: "flex-start", gap: 14 }}>
        <BusinessMark category={b.category} logo={data.logo} soft />
        <Text style={t.h1} accessibilityRole="header">
          {b.discount_label}
        </Text>
        <View>
          <Muted>
            {b.title} · {b.business.name}
          </Muted>
          {b.savings_line ? (
            <Text style={{ marginTop: 2, fontFamily: font.semibold, fontSize: 15, lineHeight: 21, color: c.greenText }}>
              {b.savings_line}
            </Text>
          ) : null}
          <OpenStatus status={data.status} />
        </View>
      </View>
      <BenefitCode benefitId={b.id} verified={data.verified} autoStart={codigo === "1"} />
      {b.description ? <Text style={t.body}>{b.description}</Text> : null}
      <Photos urls={data.photos} name={b.business.name} />
      <Panel style={{ gap: 12 }}>
        <H2>Condiciones</H2>
        {b.terms ? <Muted>{b.terms}</Muted> : null}
        <Muted>
          {b.monthly_limit ? b.monthly_limit + " usos por conductor al mes." : "Sin límite mensual de usos."}
          {b.valid_until ? " Disponible hasta el " + b.valid_until.split("-").reverse().join("/") + "." : ""}
        </Muted>
      </Panel>
      <View>
        {data.hours && <HoursRow hours={data.hours} today={data.today} />}
        {(data.places?.length
          ? data.places
          : [{ key: "main", main: true, label: null, address: b.business.address, latitude: null, longitude: null }]
        ).map((place, i, all) => (
          <View key={place.key}>
            {all.length > 1 && i === 0 ? (
              <View style={{ paddingTop: 20 }}>
                <MenuTitle>Cómo llegar</MenuTitle>
              </View>
            ) : null}
            <MenuRow
              label={all.length > 1 ? placeName(place) : "Cómo llegar"}
              value={place.address}
              icon={ArrowUpRight}
              onPress={() => openLink(directionsLink({ name: b.business.name, ...place }))}
            />
          </View>
        ))}
        {b.business.phone && (
          <MenuRow
            label="Llamar"
            value={b.business.phone}
            icon={Phone}
            onPress={() => openLink(phoneLink(b.business.phone!))}
          />
        )}
      </View>
    </Screen>
  );
}
