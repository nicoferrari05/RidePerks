import { Fragment, useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { SwipeRow } from "@/components/beui/SwipeRow";
import { router } from "expo-router";
import {
  BadgeCheck,
  Bell,
  CreditCard,
  Gift,
  Megaphone,
  ReceiptText,
  Store,
  Ticket,
  type LucideIcon,
} from "lucide-react-native";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Empty, SubHeader, useType } from "@/components/platform/ui";
import { api } from "@/lib/api";
import { invalidate, useApi } from "@/lib/use-api";
import { appRoute } from "@/lib/routes";
import { IS_BUSINESS_APP } from "@/lib/variant";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Notificaciones (components/platform/notifications.tsx on the web).
// Opening the screen marks everything as read, once the list has arrived:
// the dots of the new ones stay while the person looks.

type Note = {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  unread: boolean;
  when: string;
  /** "Hoy", "Ayer", "Esta semana" or "Antes" (missing from older servers). */
  day?: string;
};

const ICONS: Record<string, LucideIcon> = {
  verification: BadgeCheck,
  payment: CreditCard,
  redemption: ReceiptText,
  benefit_review: Ticket,
  business_review: Store,
  announcement: Megaphone,
  reward: Gift,
};

export default function NotificationsScreen() {
  const { c } = useTheme();
  const t = useType();
  const { data, error, refreshing, reload } = useApi<{ items: Note[] }>("/api/app/notifications");
  // Deleted rows leave at once (they fold away); the server is told after.
  const [gone, setGone] = useState<Set<string>>(() => new Set());
  const [open, setOpen] = useState<string | null>(null);

  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const unread = data?.items.filter((n) => n.unread).map((n) => n.id).join(",") ?? "";
  useEffect(() => {
    if (!unread) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- remembers the dots before the server clears them
    setFresh((s) => new Set([...s, ...unread.split(",")]));
    void api("/api/app/notifications/read", { method: "POST" })
      .then(() => {
        invalidate("/api/app/driver/home");
        invalidate("/api/app/driver/account");
        invalidate("/api/app/business/home");
      })
      .catch(() => {});
  }, [unread]);

  function remove(id: string) {
    setGone((s) => new Set(s).add(id));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    api("/api/app/notifications/delete", { method: "POST", body: { id } }).catch(() => {
      // It stays on the server: bring the row back.
      setGone((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
      Alert.alert("No pudimos borrarla", "Intenta nuevamente.");
    });
  }

  const items = data?.items.filter((n) => !gone.has(n.id)) ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <SubHeader title="Notificaciones" />
      {!data ? (
        error ? (
          <LoadError message={error} onRetry={reload} />
        ) : (
          <Loading />
        )
      ) : items.length ? (
        <View>
          {/* beUI's Swipeable List (December 17, 2026): swipe left to
              delete; far enough and it goes on release. */}
          {items.map((n, i) => {
            const Icon = ICONS[n.kind] || Bell;
            const to = appRoute(n.href);
            const isNew = n.unread || fresh.has(n.id);
            const starts = Boolean(n.day) && n.day !== items[i - 1]?.day;
            return (
              <Fragment key={n.id}>
              {starts ? (
                <Text
                  accessibilityRole="header"
                  style={{ marginTop: i === 0 ? 0 : 28, marginBottom: 12, fontFamily: font.semibold, fontSize: 17, lineHeight: 23, letterSpacing: -0.3, color: c.text }}
                >
                  {n.day}
                </Text>
              ) : null}
              <SwipeRow
                id={n.id}
                first={i === 0 || starts}
                open={open === n.id}
                onOpenChange={setOpen}
                onDelete={() => remove(n.id)}
                onPress={to ? () => router.push(to) : undefined}
                danger={c.danger}
                surface={c.surface}
                pressed={c.line}
                label={[n.title, n.body, n.when, isNew ? "nueva" : ""].filter(Boolean).join(". ")}
              >
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 14 }}>
                  <View style={{ paddingTop: 2 }}>
                    <Icon size={20} color={c.greenText} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[t.h3, { fontSize: 15.7 }]}>{n.title}</Text>
                    {n.body ? (
                      <Text style={{ fontFamily: font.regular, fontSize: 13.8, lineHeight: 20.6, color: c.muted }}>{n.body}</Text>
                    ) : null}
                    <Text style={{ marginTop: 2, fontFamily: font.regular, fontSize: 12.8, color: c.faint }}>{n.when}</Text>
                  </View>
                  {isNew && (
                    <View style={{ width: 9, height: 9, marginTop: 6, borderRadius: 999, backgroundColor: c.greenLine }} />
                  )}
                </View>
              </SwipeRow>
              </Fragment>
            );
          })}
          <Text style={{ marginTop: 14, textAlign: "center", fontFamily: font.regular, fontSize: 13, color: c.faint }}>
            Desliza a la izquierda para borrar una notificación.
          </Text>
        </View>
      ) : (
        <Empty title="Todo al día">
          {IS_BUSINESS_APP
            ? "Aquí verás los usos confirmados, tus solicitudes y los avisos de RidePerks."
            : "Aquí verás tus pagos, verificaciones, usos confirmados y avisos de RidePerks."}
        </Empty>
      )}
    </Screen>
  );
}
