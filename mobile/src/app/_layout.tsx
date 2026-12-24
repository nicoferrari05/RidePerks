// Sentry first, so it sees errors thrown while the rest loads.
import { Sentry, sentryEnabled } from "@/lib/sentry";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { router, Stack, type ErrorBoundaryProps } from "expo-router";
import * as Notifications from "expo-notifications";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ConfettiHost } from "@/components/beui/Confetti";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { KeyboardBar } from "@/components/keyboard";
import { useReducedMotion } from "react-native-reanimated";
import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { Geist_700Bold } from "@expo-google-fonts/geist/700Bold";
import { JetBrainsMono_600SemiBold } from "@expo-google-fonts/jetbrains-mono/600SemiBold";
import { StatusScreen } from "@/components/StatusScreen";
import { Intro, SHOW_INTRO } from "@/components/intro/Intro";
import { SessionProvider, useSession } from "@/lib/session";
import { registerOnLaunch, showNotificationsInApp } from "@/lib/push";
import { appRoute } from "@/lib/routes";
import { forgetSaved } from "@/lib/saved-data";
import { forgetCachedData } from "@/lib/use-api";
import { APP_VARIANT, IS_BUSINESS_APP } from "@/lib/variant";
import { ThemeProvider } from "@/theme/theme";

void SplashScreen.preventAutoHideAsync();
showNotificationsInApp();

// A tapped notification opens its screen (also when it launched the app),
// and one that arrives while the app is open refreshes the bell.
// Outside the component: signing out unmounts it, and the phone keeps
// answering with the same last tap, which would open again for whoever
// signs in next.
let handledPush: string | null = null;

function PushRouting() {
  const { reload } = useSession();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const id = response?.notification.request.identifier;
    if (!response || !id || handledPush === id) return;
    handledPush = id;
    const href = response.notification.request.content.data?.href;
    const to = typeof href === "string" ? appRoute(href) : null;
    router.push(to ?? "/notifications");
  }, [response]);

  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(() => void reload());
    return () => sub.remove();
  }, [reload]);

  return null;
}

function Routes({ intro, onIntroDone }: { intro: boolean; onIntroDone: () => void }) {
  const { state } = useSession();
  const [fontsLoaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    JetBrainsMono_600SemiBold,
  });
  const ready = (fontsLoaded || fontError) && state.status !== "loading";

  // With the intro on, it hides the splash itself once its mark is drawn, so
  // the hand-off never shows an empty blue frame.
  useEffect(() => {
    if (ready && !intro) void SplashScreen.hideAsync();
  }, [ready, intro]);

  if (!ready) return null;
  // The intro starts once the splash is gone, over whatever comes first.
  return (
    <>
      <Screens />
      {intro && <Intro onDone={onIntroDone} />}
    </>
  );
}

function Screens() {
  const { state, reload, signOut } = useSession();
  const reduceMotion = useReducedMotion();
  const signedIn = state.status === "signedIn";
  const role = signedIn ? state.profile.role : null;
  const userId = signedIn ? state.profile.id : null;
  // The server only signs in this app's kind of account; this covers a
  // session saved before the apps were split.
  const wrongApp = role !== null && role !== APP_VARIANT;
  const appRole = wrongApp ? null : role;
  const newDriver = appRole === "driver" && signedIn && state.profile.onboarded_at === null;
  const signedOutTo = !signedIn && !IS_BUSINESS_APP ? "onboarding" : undefined;

  useEffect(() => {
    if (wrongApp)
      void signOut(
        role === "business"
          ? "Esta cuenta es de comercio. Entra con la app RidePerks Comercios."
          : "Esta cuenta es de conductor. Entra con la app RidePerks.",
      );
  }, [wrongApp, role, signOut]);

  // A new driver is asked for notifications inside the welcome screens, by
  // our own "Activa los avisos" (December 18, 2026); past them, the app
  // registers the phone and asks only if they never said "Ahora no".
  // Comercios registers without asking: offerPush() does, when it matters.
  useEffect(() => {
    if (userId && !wrongApp && !newDriver) void registerOnLaunch();
  }, [userId, wrongApp, newDriver]);

  // Until that sign-out ends there is no screen to show: the router would say
  // "No encontramos esta pantalla" and stay there.
  if (wrongApp) return null;

  if (state.status === "unreachable")
    return (
      <StatusScreen title="Sin conexión" text={state.message} action="Reintentar" onAction={() => void reload()} />
    );

  // Detail screens slide in from the side, like any native app (on iOS this
  // is the system push itself); going back is the system gesture (iOS) or
  // button (Android). With reduced motion every screen fades instead.
  return (
    <>
      {signedIn && !wrongApp && Platform.OS !== "web" && <PushRouting />}
      <Stack screenOptions={{ headerShown: false, animation: reduceMotion ? "fade" : "slide_from_right" }}>
        {/* A new driver gets only the welcome screens; once they are seen
            (markOnboarded) the tabs and the rest take their place. */}
        <Stack.Protected guard={newDriver}>
          <Stack.Screen name="welcome" options={{ animation: "fade", gestureEnabled: false }} />
        </Stack.Protected>
        {/* Signed out, RidePerks goes to its onboarding (left alone, the
            router would pick the first screen by name: login). */}
        <Stack.Protected guard={appRole === "driver" && !newDriver} redirectTo={signedOutTo}>
          <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
          <Stack.Screen name="benefit/[id]" />
          {/* The code at the counter: its own screen, from below. */}
          <Stack.Screen
            name="code/[id]"
            options={{ presentation: "fullScreenModal", animation: reduceMotion ? "fade" : "slide_from_bottom" }}
          />
          <Stack.Screen name="settings/profile" />
          <Stack.Screen name="settings/membership" />
          <Stack.Screen name="settings/verify" />
          <Stack.Screen name="receipt/[id]" />
          <Stack.Screen name="rewards" />
          <Stack.Screen name="suggest" />
        </Stack.Protected>
        <Stack.Protected guard={appRole === "business"}>
          <Stack.Screen name="business" options={{ animation: "fade" }} />
          <Stack.Screen name="manage/benefit" />
          <Stack.Screen name="manage/info" />
          <Stack.Screen name="manage/hours" />
          <Stack.Screen name="manage/media" />
          <Stack.Screen name="manage/staff" />
        </Stack.Protected>
        {/* Both kinds of account. */}
        <Stack.Protected guard={appRole !== null} redirectTo={signedOutTo}>
          <Stack.Screen name="notifications" />
          <Stack.Screen name="settings/help" />
          <Stack.Screen name="settings/password" />
          <Stack.Screen name="settings/delete" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          {/* RidePerks opens on the onboarding (sign-up comes last, December
              17, 2026); Comercios on its own start (login). */}
          <Stack.Protected guard={!IS_BUSINESS_APP}>
            <Stack.Screen name="onboarding" options={{ animation: "fade", gestureEnabled: false }} />
          </Stack.Protected>
          <Stack.Screen name="login" options={{ animation: "fade" }} />
          <Stack.Protected guard={IS_BUSINESS_APP}>
            <Stack.Screen name="pin" options={{ animation: "fade" }} />
          </Stack.Protected>
          <Stack.Screen name="register" options={{ animation: "fade" }} />
          <Stack.Screen name="recover" options={{ animation: "fade" }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

// An unexpected error anywhere in the app shows this instead of a blank or
// English screen. It replaces the root layout, so it uses no provider.
// retry() draws the app again from the root, without the screens kept on the
// phone: if one of them is what failed, it would fail again every time. The
// error goes to Sentry.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <StatusScreen
      title="Algo salió mal."
      text="No pudimos mostrar esta pantalla. Intenta de nuevo; tus datos siguen guardados."
      action="Volver a intentar"
      onAction={() => {
        forgetCachedData();
        void forgetSaved().then(retry);
      }}
    />
  );
}

// Sentry.wrap adds tap breadcrumbs (component names only) to error reports.
// Only when Sentry runs: wrapping without Sentry.init (development, Expo Go,
// web, or a build without the DSN) just warns "App Start Span could not be
// finished".
export default sentryEnabled ? Sentry.wrap(RootLayout) : RootLayout;

function RootLayout() {
  const [intro, setIntro] = useState(SHOW_INTRO);
  return (
    // The root for gestures (stars, swipe rows, sliders).
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      {/* Every screen keeps the field being typed in above the keyboard. */}
      <KeyboardProvider>
        <ThemeProvider>
          <SessionProvider>
            <Routes intro={intro} onIntroDone={() => setIntro(false)} />
          </SessionProvider>
          <KeyboardBar />
          <ConfettiHost />
        </ThemeProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
