import { memo, useRef } from "react";
import { Platform, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { MapPin } from "lucide-react-native";
import { ExpandableView } from "@/components/reacticx/ExpandableView";
import { openLink } from "@/lib/open-link";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import {
  PANAMA_CITY,
  directionsLink,
  mapPoints,
  placeName,
  type MapBusiness,
} from "@/lib/map-area";

// Beneficios → Comercios: the partner businesses on a map of Panama City
// (components/platform/map/BusinessMap.tsx on the web). Native maps: Apple
// Maps on iPhone, Google Maps on Android. One pin per place (main address and
// each branch with a point); a pin shows the name and address, and tapping
// that bubble opens directions. Hidden until some place has a point.
//
// It starts folded as a short brand-blue "Ver el mapa" pill (shortened on
// December 10, 2026: the count made it long and off-balance) and grows into the map in place
// (Reacticx's expandable view), so the list leads and the map is there when
// wanted; the map itself only loads on the first open.
//
// Kept light so scrolling stays smooth: no 3D, rotation or points of
// interest, markers drawn once (tracksViewChanges off), and the map can't
// leave Panama City (Android enforces the box; iOS starts inside it).

const Pin = memo(function Pin() {
  return (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 3,
        borderColor: "#ffffff",
        backgroundColor: "#0066cc",
        shadowColor: "#0b1220",
        shadowOpacity: 0.35,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 3 },
        elevation: 4,
      }}
    />
  );
});

/** The brand blue (§6): the pill is a call to action in light and dark. */
const BRAND_BLUE = "#0066cc";

export function BusinessMap({ businesses }: { businesses: MapBusiness[] }) {
  const { mode } = useTheme();
  const map = useRef<MapView>(null);
  const points = mapPoints(businesses);
  if (!points.length) return null;
  // Businesses on the map, not pins: a branch doesn't count twice.
  const places = new Set(points.map((p) => p.id)).size;
  return (
    <ExpandableView
      closeLabel="Cerrar el mapa"
      expandedHeight={320}
      collapsedWidth={158}
      collapsedHeight={52}
      collapsedColor={BRAND_BLUE}
      collapsedGlow="0px 8px 22px rgba(0, 102, 204, 0.32)"
      collapsed={
        <>
          <MapPin size={18} color="#ffffff" strokeWidth={2.4} />
          <Text
            accessibilityLabel={places > 1 ? "Ver los " + places + " comercios en el mapa" : "Ver el comercio en el mapa"}
            style={{ fontFamily: font.semibold, fontSize: 15.5, color: "#ffffff" }}
          >
            Ver el mapa
          </Text>
        </>
      }
    >
      <View
        style={{ flex: 1 }}
        accessibilityLabel="Mapa de comercios aliados en Ciudad de Panamá"
      >
        <MapView
          ref={map}
          style={{ flex: 1 }}
          initialRegion={{
            latitude: PANAMA_CITY.latitude,
            longitude: PANAMA_CITY.longitude,
            latitudeDelta: PANAMA_CITY.latitudeDelta,
            longitudeDelta: PANAMA_CITY.longitudeDelta,
          }}
          minZoomLevel={PANAMA_CITY.minZoom}
          maxZoomLevel={PANAMA_CITY.maxZoom}
          onMapReady={() => {
            if (Platform.OS === "android")
              map.current?.setMapBoundaries(PANAMA_CITY.bounds.northEast, PANAMA_CITY.bounds.southWest);
          }}
          userInterfaceStyle={mode}
          pitchEnabled={false}
          rotateEnabled={false}
          toolbarEnabled={false}
          showsPointsOfInterests={false}
          showsBuildings={false}
          showsTraffic={false}
          showsIndoors={false}
          moveOnMarkerPress={false}
        >
          {points.map((p) => (
            <Marker
              key={p.key}
              coordinate={{ latitude: p.latitude, longitude: p.longitude }}
              title={p.main ? p.name : p.name + " · " + placeName(p)}
              description={p.address}
              tracksViewChanges={false}
              onCalloutPress={() => openLink(directionsLink(p))}
            >
              <Pin />
            </Marker>
          ))}
        </MapView>
      </View>
    </ExpandableView>
  );
}
