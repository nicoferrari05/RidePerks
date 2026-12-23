import { memo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { X } from "lucide-react-native";
import { BusinessMark, Button, OpenStatus } from "@/components/platform/ui";
import { businessInitials } from "@/lib/format";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// What the business map draws itself (BusinessMap.tsx): a pin with the
// business's logo, and the card of the one you tapped. Kept apart from
// react-native-maps, which doesn't run on Expo web, so both can be looked at.

const BLUE = "#0066cc";
export const PIN = { width: 52, height: 58, selected: 1.22 };

/**
 * The logo (or the initials) on a white badge with a point, like a map's own
 * places. The chosen one grows and turns blue around.
 */
export const PlacePin = memo(function PlacePin({
  name,
  logo,
  selected,
  onReady,
}: {
  name: string;
  logo?: string | null;
  selected: boolean;
  /** The picture is on screen: the map can stop redrawing this pin. */
  onReady?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const picture = logo && !failed;
  const edge = selected ? BLUE : "#ffffff";
  return (
    <View style={{ width: PIN.width, height: PIN.height, alignItems: "center", justifyContent: "flex-end" }}>
      <View
        style={{
          alignItems: "center",
          transformOrigin: "bottom",
          transform: [{ scale: selected ? PIN.selected : 1 }],
        }}
      >
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            borderWidth: 2.5,
            borderColor: edge,
            backgroundColor: picture ? "#ffffff" : BLUE,
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0px 2px 6px rgba(11, 18, 32, 0.3)",
          }}
        >
          {picture ? (
            <Image
              source={{ uri: logo }}
              style={{ width: 33, height: 33, borderRadius: 9.5 }}
              contentFit="contain"
              onLoad={onReady}
              onError={() => {
                setFailed(true);
                onReady?.();
              }}
            />
          ) : (
            <Text allowFontScaling={false} style={{ fontFamily: font.semibold, fontSize: 14, color: "#ffffff" }}>
              {businessInitials(name)}
            </Text>
          )}
        </View>
        <View
          style={{
            width: 0,
            height: 0,
            marginTop: -1,
            borderLeftWidth: 6,
            borderRightWidth: 6,
            borderTopWidth: 7,
            borderLeftColor: "transparent",
            borderRightColor: "transparent",
            borderTopColor: edge,
          }}
        />
      </View>
    </View>
  );
});

/** The tapped place: who it is, whether it's open, and what you can do. */
export function PlaceCard({
  name,
  place,
  category,
  logo,
  status,
  onBenefits,
  onDirections,
  onClose,
}: {
  name: string;
  /** The address, or the branch's name and address. */
  place: string;
  category: string;
  logo?: string | null;
  status?: string | null;
  onBenefits: () => void;
  onDirections: () => void;
  onClose: () => void;
}) {
  const { c } = useTheme();
  return (
    <View
      style={{
        gap: 12,
        padding: 14,
        borderRadius: 22,
        backgroundColor: c.raised,
        boxShadow: "0px 10px 30px rgba(11, 18, 32, 0.22)",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <BusinessMark category={category} logo={logo} name={name} size={44} soft />
        <View style={{ flex: 1 }}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={{ fontFamily: font.semibold, fontSize: 16.5, letterSpacing: -0.2, color: c.text }}
          >
            {name}
          </Text>
          <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 14, color: c.muted }}>
            {place}
          </Text>
          <OpenStatus status={status ?? null} />
        </View>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={"Cerrar " + name}
          hitSlop={6}
          style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center", alignSelf: "flex-start" }}
        >
          <X size={18} color={c.muted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button label="Ver beneficios" size="md" onPress={onBenefits} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Cómo llegar" size="md" variant="secondary" onPress={onDirections} />
        </View>
      </View>
    </View>
  );
}
