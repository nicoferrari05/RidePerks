import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Trash2 } from "lucide-react-native";
import { PressScale } from "@/components/PressScale";
import { NativeSwitch } from "@/components/platform/NativeSwitch";
import { PushRow } from "@/components/platform/PushRow";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Button, MenuRow, Segmented } from "@/components/platform/ui";
import { GlassStats, MenuGroup, NightBand } from "@/components/platform/design";
import { MemberCard } from "@/components/platform/MemberCard";
import { Milestones } from "@/components/platform/Milestones";
import type { Milestone } from "@/components/platform/Medal";
import { api } from "@/lib/api";
import { confirm } from "@/lib/ask";
import { useApi } from "@/lib/use-api";
import { useSession, type Profile } from "@/lib/session";
import { WEB_URL } from "@/lib/config";
import { money, platforms, statuses } from "@/lib/format";
import { useTheme, type Preference } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Cuenta (AccountView on the web).
type Account = {
  profile: Profile;
  membership: string;
  unread: number;
  points?: number | null;
  /** The card, what they've saved and "Logros" (December 22, 2026; missing
   * from older servers). */
  card?: { active: boolean; until: string | null; ended?: string | null };
  total?: { total: number; count: number };
  milestones?: Milestone[];
};

export default function AccountScreen() {
  const { c, preference, setPreference } = useTheme();
  const { signOut } = useSession();
  const { data, error, reload } = useApi<Account>("/api/app/driver/account");
  const go = (href: string) => router.push(href as Href);
  const web = (path: string) => void WebBrowser.openBrowserAsync(WEB_URL + path);

  if (!data)
    return (
      <Screen tab header={<NightBand title="Cuenta" />}>
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  const p = data.profile;
  const active = data.card?.active ?? /^(Activa|Permanente)$/.test(data.membership);
  const until = data.card?.until ?? null;
  const ended = data.card?.ended ?? null;
  const stats = [
    ...(data.total
      ? [
          { label: "Ahorrado", value: money(data.total.total) },
          { label: data.total.count === 1 ? "Uso" : "Usos", value: String(data.total.count) },
        ]
      : []),
    ...(typeof data.points === "number" ? [{ label: "Puntos", value: data.points.toLocaleString("es-PA") }] : []),
    // No seniority level here: the user dropped Bronce / Plata / Oro (December 9, 2026).
  ];
  return (
    <Screen
      tab
      header={
        // The membership as a card on Inicio's gradient (December 22, 2026;
        // before, initials on glass): name, seal and until when it lasts.
        <NightBand title="Cuenta" melt={0.5}>
          <MemberCard
            style={{ marginTop: 18 }}
            name={p.full_name || "Tu cuenta"}
            detail={p.status === "verified" ? platforms[p.platform || ""] || "Conductor RidePerks" : statuses[p.status]}
            verified={p.status === "verified"}
            active={active}
            label={active ? (until ? "Activa hasta" : "Membresía") : ended ? "Venció el" : "Membresía"}
            value={active ? (until ?? data.membership) : ended ? ended : p.status === "verified" ? "Sin activar" : "Pendiente"}
            onPress={() => go("/settings/membership")}
            hint="Abre tu membresía"
          />
          {stats.length ? (
            <View style={{ marginTop: 18 }}>
              <GlassStats items={stats} />
            </View>
          ) : null}
        </NightBand>
      }
    >
      {data.milestones?.length ? <Milestones items={data.milestones} /> : null}

      <MenuGroup title="Tu cuenta">
        <MenuRow label="Datos personales" onPress={() => go("/settings/profile")} />
        <MenuRow label="Membresía" value={data.membership} onPress={() => go("/settings/membership")} />
        <MenuRow
          label="Recompensas"
          value={typeof data.points === "number" ? data.points.toLocaleString("es-PA") + " puntos" : undefined}
          onPress={() => go("/rewards")}
        />
        <MenuRow
          label="Verificación"
          value={p.status === "verified" ? "Verificada" : "Pendiente"}
          onPress={() => go("/settings/verify")}
        />
        <MenuRow
          label="Notificaciones"
          value={data.unread ? data.unread + (data.unread === 1 ? " nueva" : " nuevas") : undefined}
          onPress={() => go("/notifications")}
        />
        <MenuRow label="Favoritos" onPress={() => router.navigate(("/benefits?saved=1&t=" + Date.now()) as Href)} />
      </MenuGroup>

      <MenuGroup title="Ajustes">
        <MenuRow
          label="Apariencia"
          right={
            <Segmented<Preference>
              fit
              label="Apariencia"
              value={preference}
              onChange={setPreference}
              options={[
                { id: "system", label: "Auto" },
                { id: "light", label: "Claro" },
                { id: "dark", label: "Oscuro" },
              ]}
            />
          }
        />
        <PushRow />
        <MenuRow label="Contraseña" onPress={() => go("/settings/password")} />
        <MenuRow
          label="Resumen mensual por correo"
          right={<SummaryEmailSwitch on={p.summary_email !== false} onSaved={() => void reload()} />}
        />
      </MenuGroup>

      <MenuGroup title="Ayuda">
        <MenuRow label="Ayuda y soporte" onPress={() => go("/settings/help")} />
        <MenuRow label="Privacidad" onPress={() => web("/privacidad")} />
        <MenuRow label="Términos de uso" onPress={() => web("/terminos")} />
      </MenuGroup>

      <Button label="Cerrar sesión" variant="secondary" onPress={() => confirm("¿Cerrar sesión?", undefined, "Cerrar sesión", () => void signOut())} />
      <PressScale
        onPress={() => go("/settings/delete")}
        accessibilityRole="link"
        style={{ alignSelf: "center", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}
      >
        <Trash2 size={16} color={c.dangerFg} />
        <Text style={{ fontFamily: font.medium, fontSize: 15, color: c.dangerFg }}>Eliminar mi cuenta</Text>
      </PressScale>
    </Screen>
  );
}

/** The monthly summary email: the system switch, saved as soon as it flips. */
function SummaryEmailSwitch({ on, onSaved }: { on: boolean; onSaved: () => void }) {
  const { c } = useTheme();
  const [value, setValue] = useState(on);
  const [saving, setSaving] = useState(false);
  async function change(next: boolean) {
    setValue(next);
    setSaving(true);
    try {
      await api("/api/app/driver/account", { method: "POST", body: { summary_email: next } });
      onSaved();
    } catch (e) {
      setValue(!next);
      Alert.alert("No pudimos guardar", e instanceof Error ? e.message : "Intenta nuevamente.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <NativeSwitch
      value={value}
      onChange={(next) => void change(next)}
      disabled={saving}
      tint={c.chartBar}
      label="Resumen mensual por correo"
    />
  );
}
