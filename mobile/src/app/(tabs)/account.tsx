import { useState } from "react";
import { Alert, Text } from "react-native";
import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Trash2 } from "lucide-react-native";
import { PressScale } from "@/components/PressScale";
import { NativeSwitch } from "@/components/platform/NativeSwitch";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Button, MenuRow, Segmented } from "@/components/platform/ui";
import { GlassStats, MenuGroup, ProfileHero, NightBand } from "@/components/platform/design";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useSession, type Profile } from "@/lib/session";
import { WEB_URL } from "@/lib/config";
import { initials, platforms, statuses } from "@/lib/format";
import { useTheme, type Preference } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Cuenta (AccountView on the web).
type Account = {
  profile: Profile;
  membership: string;
  unread: number;
  points?: number | null;
  /** Seniority badge (#18); older servers omit it. */
  tier?: { label: string; next: string | null } | null;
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
  const stats = [
    // "Disponible al verificar tu cuenta" and the like don't fit a tile.
    { label: "Membresía", value: data.membership.length > 12 ? "Pendiente" : data.membership },
    ...(typeof data.points === "number" ? [{ label: "Puntos", value: data.points.toLocaleString("es-PA") }] : []),
    // No seniority level here: the user dropped Bronce / Plata / Oro (December 9, 2026).
  ];
  return (
    <Screen
      tab
      header={
        // Inicio's gradient behind the profile (December 16, 2026; navy before):
        // initials on glass, the seal beside the name, the numbers on glass.
        <ProfileHero
          title="Cuenta"
          name={p.full_name || "Tu cuenta"}
          initials={initials(p.full_name)}
          verified={p.status === "verified"}
          subtitle={platforms[p.platform || ""] || "Conductor RidePerks"}
          pills={p.status !== "verified" ? [statuses[p.status]] : []}
        >
          <GlassStats items={stats} />
        </ProfileHero>
      }
    >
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
        <MenuRow label="Favoritos" onPress={() => router.navigate("/benefits?saved=1")} />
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

      <Button label="Cerrar sesión" variant="secondary" onPress={() => void signOut()} />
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
