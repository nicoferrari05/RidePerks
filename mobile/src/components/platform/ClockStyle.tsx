import { useEffect } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { StatusBar } from "expo-status-bar";
import { useIsFocused, useNavigation } from "expo-router";

// The clock and battery: "light" (white) over the blue, "dark" over a page.
//
// Only the screen in front decides. The tabs stay mounted once visited, and
// between several <StatusBar> the last one mounted wins: after visiting
// Beneficios, Inicio's clock stayed dark over its blue (December 23, 2026).
//
// On iPhone each native-stack screen carries its own colour and the app-wide
// one is ignored, so it is also set on the stack screen that holds this one.
// Expo Go is built the other way round: there the app-wide one works and the
// screen's gives an error.
const BY_SCREEN = Platform.OS === "ios" && Constants.executionEnvironment !== "storeClient";

type Holder = {
  getParent: () => Holder | undefined;
  setOptions: (options: { statusBarStyle: "light" | "dark" }) => void;
};

export function ClockStyle({ style, animated }: { style: "light" | "dark"; animated?: boolean }) {
  const focused = useIsFocused();
  const navigation = useNavigation() as unknown as Holder;
  useEffect(() => {
    if (!BY_SCREEN || !focused) return;
    // A tab is told apart by jumpTo (its navigator's state has no type yet on
    // the first screen): the stack's screen is the one that holds the tabs.
    const holder = "jumpTo" in navigation ? navigation.getParent() : navigation;
    holder?.setOptions({ statusBarStyle: style });
  }, [focused, navigation, style]);
  return focused ? <StatusBar style={style} animated={animated} /> : null;
}
