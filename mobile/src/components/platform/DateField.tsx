import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { Tray } from "@/components/reacticx/Tray";
import { PressScale } from "@/components/PressScale";
import { FieldLabel } from "@/components/platform/forms";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// A date field that opens a month calendar in a tray (December 10, 2026:
// merchants used to type dates as AAAA-MM-DD). Plain React Native, so it
// works the same in builds, Expo Go and on the web. The value stays
// "YYYY-MM-DD" ("" for none), as the API expects.

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function parse(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null;
}

/** "2026-12-31" → "31 de diciembre de 2026". */
export function longDate(value: string) {
  const p = parse(value);
  return p ? `${p.d} de ${MONTHS[p.m]} de ${p.y}` : "";
}

export function DateField({
  label,
  value,
  onChange,
  placeholder = "Sin fecha",
  min,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Shown when empty; the field can always be cleared. */
  placeholder?: string;
  /** Days before this one ("YYYY-MM-DD") can't be picked. */
  min?: string;
  hint?: string;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const today = new Date();
  const start = parse(value) ?? parse(min ?? "") ?? { y: today.getFullYear(), m: today.getMonth(), d: 1 };
  const [shown, setShown] = useState({ y: start.y, m: start.m });
  const todayIso = iso(today.getFullYear(), today.getMonth(), today.getDate());

  const first = new Date(shown.y, shown.m, 1).getDay(); // 0 = Sunday
  const lead = (first + 6) % 7; // Monday first
  const count = new Date(shown.y, shown.m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: count }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  const move = (delta: number) =>
    setShown((s) => {
      const m = s.m + delta;
      return { y: s.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 };
    });

  const openTray = () => {
    const p = parse(value) ?? parse(min ?? "");
    setShown(p ? { y: p.y, m: p.m } : { y: today.getFullYear(), m: today.getMonth() });
    setOpen(true);
  };

  return (
    <View style={{ gap: 8 }}>
      <FieldLabel>{label}</FieldLabel>
      <View
        style={{
          minHeight: 52,
          borderRadius: 16,
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: c.surface,
        }}
      >
        <PressScale
          onPress={openTray}
          accessibilityRole="button"
          accessibilityLabel={label + ": " + (value ? longDate(value) : placeholder)}
          style={{ flex: 1, minHeight: 52, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 10 }}
        >
          <CalendarDays size={18} color={c.muted} />
          <Text style={{ flex: 1, fontFamily: font.regular, fontSize: 16, color: value ? c.text : c.faint }}>
            {value ? longDate(value) : placeholder}
          </Text>
        </PressScale>
        {value ? (
          <Pressable
            onPress={() => onChange("")}
            accessibilityRole="button"
            accessibilityLabel={"Quitar " + label.toLowerCase()}
            hitSlop={6}
            style={({ pressed }) => ({
              minHeight: 52,
              paddingHorizontal: 16,
              justifyContent: "center",
              opacity: pressed ? 0.5 : 1,
            })}
          >
            <Text style={{ fontFamily: font.medium, fontSize: 14.4, color: c.muted }}>Quitar</Text>
          </Pressable>
        ) : null}
      </View>
      {hint ? (
        <Text style={{ fontFamily: font.regular, fontSize: 13.4, lineHeight: 20, color: c.muted }}>{hint}</Text>
      ) : null}
      <Tray open={open} onOpenChange={setOpen} label={label}>
        <Tray.View id="default">
          <Tray.Header title={label.replace(/\s*\(opcional\)$/, "")} />
          <Tray.Body style={{ gap: 12, paddingBottom: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <MonthButton label="Mes anterior" onPress={() => move(-1)} icon="prev" />
              <Text style={{ fontFamily: font.semibold, fontSize: 16, color: c.text }}>
                {MONTHS[shown.m][0].toUpperCase() + MONTHS[shown.m].slice(1)} {shown.y}
              </Text>
              <MonthButton label="Mes siguiente" onPress={() => move(1)} icon="next" />
            </View>
            <View style={{ flexDirection: "row" }}>
              {WEEKDAYS.map((w, i) => (
                <Text
                  key={i}
                  style={{ flex: 1, textAlign: "center", fontFamily: font.medium, fontSize: 12.8, color: c.muted }}
                >
                  {w}
                </Text>
              ))}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {cells.map((day, i) => {
                if (day === null) return <View key={i} style={{ width: `${100 / 7}%`, height: 44 }} />;
                const id = iso(shown.y, shown.m, day);
                const selected = id === value;
                const blocked = Boolean(min && id < min);
                const isToday = id === todayIso;
                return (
                  <View key={i} style={{ width: `${100 / 7}%`, height: 44, alignItems: "center", justifyContent: "center" }}>
                    <Pressable
                      disabled={blocked}
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled: blocked }}
                      accessibilityLabel={longDate(id)}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        onChange(id);
                        setOpen(false);
                      }}
                      style={({ pressed }) => ({
                        width: 40,
                        height: 40,
                        borderRadius: 999,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: isToday && !selected ? 1 : 0,
                        borderColor: c.lineStrong,
                        backgroundColor: selected ? c.text : pressed ? c.surface : "transparent",
                      })}
                    >
                      <Text
                        style={{
                          fontFamily: selected ? font.semibold : font.regular,
                          fontSize: 15.5,
                          color: selected ? c.bg : blocked ? c.faint : c.text,
                        }}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </Tray.Body>
        </Tray.View>
      </Tray>
    </View>
  );
}

function MonthButton({ label, onPress, icon }: { label: string; onPress: () => void; icon: "prev" | "next" }) {
  const { c } = useTheme();
  const Icon = icon === "prev" ? ChevronLeft : ChevronRight;
  return (
    <PressScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: 44, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: c.surface }}
    >
      <Icon size={20} color={c.text} />
    </PressScale>
  );
}
