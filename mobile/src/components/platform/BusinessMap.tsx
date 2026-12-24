import { useEffect, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import MapView, { Marker, type Region } from "react-native-maps";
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
  type MapPoint,
} from "@/lib/map-area";
import { PIN, PlaceCard, PlacePin } from "./MapPlace";

// Beneficios → Comercios: the partner businesses on a map of Panama City
// (components/platform/map/BusinessMap.tsx on the web). Native maps: Apple
// Maps on iPhone, Google Maps on Android. One pin per place (main address and
// each branch with a point), with the business's logo. Tapping a pin (since
// December 23, 2026; it was a blue dot with the system's bubble) makes it grow
// and opens its card at the foot of the map: open now, its benefits and the
// way there. The map opens on the places in the list, so a filter or a search
// zooms to what it found. Hidden until some place has a point.
//
// It starts folded as a short brand-blue "Ver el mapa" pill (shortened on
// December 10, 2026: the count made it long and off-balance) and grows into the map in place
// (Reacticx's expandable view), so the list leads and the map is there when
// wanted; the map itself only loads on the first open.
//
// Kept light so scrolling stays smooth: no 3D, rotation or points of
// interest, markers redrawn only while their logo loads or they are tapped
// (tracksViewChanges), and the map can't
// leave Panama City (Android enforces the box; iOS starts inside it).

/** The brand blue (§6): the pill is a call to action in light and dark. */
const BRAND_BLUE = "#0066cc";

type Listed = MapBusiness & { category: string; logo?: string | null; status?: string | null };

/** Far enough out to see La Chorrera and Tocumen at once. */
const WIDEST_ZOOM = 9.5;

const inTheCity = ({ latitude, longitude }: MapPoint) => {
  const { southWest: a, northEast: b } = PANAMA_CITY.bounds;
  return latitude >= a.latitude && latitude <= b.latitude && longitude >= a.longitude && longitude <= b.longitude;
};

/** The region that shows every place, with air around it. One far from the
 * city doesn't leave the rest out of sight: the city's places come first. */
function around(all: MapPoint[]): Region {
  const city = all.filter(inTheCity);
  const points = city.length ? city : all;
  const lat = points.map((p) => p.latitude),
    lng = points.map((p) => p.longitude);
  const [south, north, west, east] = [Math.min(...lat), Math.max(...lat), Math.min(...lng), Math.max(...lng)];
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    latitudeDelta: Math.max(0.03, (north - south) * 1.6),
    longitudeDelta: Math.max(0.03, (east - west) * 1.4),
  };
}

function PlaceMarker({ p, logo, selected, onPress }: { p: MapPoint; logo?: string | null; selected: boolean; onPress: () => void }) {
  // Redrawing pins all the time is what makes a map stutter: only until the
  // logo is on screen, and for a moment when the pin grows or shrinks.
  const [drawing, setDrawing] = useState(true);
  useEffect(() => {
    const on = setTimeout(() => setDrawing(true), 0);
    const off = setTimeout(() => setDrawing(false), logo ? 4000 : 600);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [selected, logo]);
  return (
    <Marker
      coordinate={{ latitude: p.latitude, longitude: p.longitude }}
      // The point of the pin on the place, on Apple's map and on Google's.
      centerOffset={{ x: 0, y: -PIN.height / 2 }}
      anchor={{ x: 0.5, y: 1 }}
      zIndex={selected ? 10 : 1}
      tracksViewChanges={drawing}
      accessibilityLabel={(p.main ? p.name : p.name + ", " + placeName(p)) + ". " + p.address}
      onPress={(e) => {
        // Not also a tap on the map, which closes the card.
        e.stopPropagation();
        onPress();
      }}
    >
      <PlacePin name={p.name} logo={logo} selected={selected} onReady={() => setTimeout(() => setDrawing(false), 300)} />
    </Marker>
  );
}

export function BusinessMap({
  businesses,
  located = false,
  onBenefits,
}: {
  businesses: Listed[];
  /** "Cerca de ti" is on: the map shows where you are too. */
  located?: boolean;
  /** "Ver beneficios" on a place's card. */
  onBenefits: (business: Listed) => void;
}) {
  const { mode } = useTheme();
  const map = useRef<MapView>(null);
  const region = useRef<Region | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const points = mapPoints(businesses);
  // A filter or a search changed what's listed: show those places.
  const listed = points.map((p) => p.key).join("|");
  const shown = useRef(listed);
  useEffect(() => {
    if (shown.current === listed) return;
    shown.current = listed;
    if (points.length) map.current?.animateToRegion(around(points), 320);
    // Only when the list changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listed]);
  const place = points.find((p) => p.key === picked);
  const business = place && businesses.find((b) => b.id === place.id);
  const pick = (p: MapPoint) => {
    void Haptics.selectionAsync();
    setPicked(p.key);
    // The place moves above the card that opens at the foot.
    const now = region.current ?? around(points);
    map.current?.animateToRegion(
      { ...now, latitude: p.latitude - now.latitudeDelta * 0.16, longitude: p.longitude },
      280,
    );
  };
  if (!points.length) return null;
  // Businesses on the map, not pins: a branch doesn't count twice.
  const places = new Set(points.map((p) => p.id)).size;
  return (
    <ExpandableView
      closeLabel="Cerrar el mapa"
      expandedHeight={400}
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
          initialRegion={around(points)}
          onRegionChangeComplete={(r) => {
            region.current = r;
          }}
          onPress={() => setPicked(null)}
          showsUserLocation={located}
          minZoomLevel={WIDEST_ZOOM}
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
            <PlaceMarker
              key={p.key}
              p={p}
              logo={businesses.find((b) => b.id === p.id)?.logo}
              selected={p.key === picked}
              onPress={() => pick(p)}
            />
          ))}
        </MapView>
        {place && business && (
          <Animated.View
            key={place.key}
            entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)}
            exiting={FadeOutDown.duration(140).reduceMotion(ReduceMotion.System)}
            style={{ position: "absolute", left: 10, right: 10, bottom: 10 }}
          >
            <PlaceCard
              name={business.name}
              place={place.main ? place.address : placeName(place) + " · " + place.address}
              category={business.category}
              logo={business.logo}
              status={business.status}
              onBenefits={() => onBenefits(business)}
              onDirections={() => openLink(directionsLink(place))}
              onClose={() => setPicked(null)}
            />
          </Animated.View>
        )}
      </View>
    </ExpandableView>
  );
}
