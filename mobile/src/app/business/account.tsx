import { useState } from "react";
import { Alert, Text } from "react-native";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Trash2 } from "lucide-react-native";
import { PressScale } from "@/components/PressScale";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Button, MenuRow, Segmented } from "@/components/platform/ui";
import { MenuGroup, ProfileHero, NightBand } from "@/components/platform/design";
import { setCover, useCover, type Cover } from "@/lib/cover";
import { DisclosureGroup } from "@/components/reacticx/DisclosureGroup";
import type { BusinessHome } from "@/components/platform/business";
import { chooseBusiness } from "@/lib/api";
import { forgetCachedData, useApi } from "@/lib/use-api";
import { useSession } from "@/lib/session";
import { WEB_URL } from "@/lib/config";
import { businessInitials, initials } from "@/lib/format";
import { confirm } from "@/lib/ask";
import { PushRow } from "@/components/platform/PushRow";
import { useTheme, type Preference } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Cuenta for businesses (BusinessAccountView on the web).
export default function BusinessAccountScreen() {
  const { c, preference, setPreference } = useTheme();
  const { signOut } = useSession();
  const { data, error, reload } = useApi<BusinessHome>("/api/app/business/home");
  const [switching, setSwitching] = useState<string | null>(null);
  const cover = useCover();
  const web = (path: string) => void WebBrowser.openBrowserAsync(WEB_URL + path);

  if (!data)
    return (
      <Screen tab header={<NightBand title="Cuenta" />}>
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  const owner = Boolean(data.business) && data.role === "owner";
  const title = data.business?.name || data.profile.full_name;
  const appearance = (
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
  );
  return (
    <Screen
      tab
      header={
        // Inicio's gradient with the business's logo (or its
        // initials) on top, the person and their role under it (December 10,
        // 2026).
        <ProfileHero
          title="Cuenta"
          name={title}
          initials={data.business ? businessInitials(title) : initials(title)}
          logo={data.business?.logo}
          verified={Boolean(data.business)}
          verifiedLabel="Comercio verificado"
          subtitle={data.business ? data.profile.full_name : undefined}
          pills={data.business ? [owner ? "Administrador" : "Personal"] : []}
        />
      }
    >
      {data.businesses.length > 1 && (
        // Reacticx Disclosure Group: the row opens into the list of the
        // person's businesses; one tap switches (December 10, 2026).
        <DisclosureGroup
          label="Comercio"
          value={data.business?.name ?? "Elige un comercio"}
          busyId={switching}
          colors={{ surface: c.surface, line: c.line, text: c.text, muted: c.muted, tint: c.greenText }}
          items={data.businesses.map((b) => ({ id: b.id, label: b.name, selected: b.id === data.business?.id }))}
          onSelect={async (id) => {
            if (switching) return;
            setSwitching(id);
            try {
              await chooseBusiness(id);
              forgetCachedData();
              await reload();
              router.navigate("/business");
            } catch (e) {
              Alert.alert("No pudimos cambiar de comercio", e instanceof Error ? e.message : "Intenta nuevamente.");
            } finally {
              setSwitching(null);
            }
          }}
        />
      )}

      {owner && (
        <MenuGroup title="Tu comercio">
          <MenuRow label="Información del comercio" onPress={() => router.push("/manage/info")} />
          <MenuRow label="Horario" onPress={() => router.push("/manage/hours")} />
          <MenuRow label="Logo y fotos" onPress={() => router.push("/manage/media")} />
          <MenuRow label="Personal autorizado" onPress={() => router.push("/manage/staff")} />
        </MenuGroup>
      )}

      <MenuGroup title="Ajustes">
        {appearance}
        {data.business?.photo ? (
          // Escanear's top: the brand gradient, or the business's first photo.
          <MenuRow
            label="Portada"
            right={
              <Segmented<Cover>
                fit
                label="Portada de Escanear"
                value={cover}
                onChange={setCover}
                options={[
                  { id: "gradient", label: "Degradado" },
                  { id: "photo", label: "Foto" },
                ]}
              />
            }
          />
        ) : null}
        <PushRow />
        <MenuRow label="Contraseña" onPress={() => router.push("/settings/password")} />
        <MenuRow
          label="Notificaciones"
          value={data.unread ? data.unread + (data.unread === 1 ? " nueva" : " nuevas") : undefined}
          onPress={() => router.push("/notifications")}
        />
      </MenuGroup>

      <MenuGroup title="Ayuda">
        <MenuRow label="Escríbenos" onPress={() => router.push("/settings/help")} />
        <MenuRow label="Privacidad" onPress={() => web("/privacidad")} />
        <MenuRow label="Términos de uso" onPress={() => web("/terminos")} />
      </MenuGroup>

      <Button label="Cerrar sesión" variant="secondary" onPress={() => confirm("¿Cerrar sesión?", undefined, "Cerrar sesión", () => void signOut())} />
      <PressScale
        onPress={() => router.push("/settings/delete")}
        accessibilityRole="link"
        style={{ alignSelf: "center", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}
      >
        <Trash2 size={16} color={c.dangerFg} />
        <Text style={{ fontFamily: font.medium, fontSize: 15, color: c.dangerFg }}>Eliminar mi cuenta</Text>
      </PressScale>
    </Screen>
  );
}
