import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import * as SecureStore from "expo-secure-store";

// The store's own rating prompt (App Store / Google Play in-app review),
// asked once, right after the driver's first benefit is confirmed
// (December 18, 2026, the user's request: a happy moment, never at launch
// or after an error). Apple shows it at most 3 times a year and may skip
// it; it never shows on TestFlight. Google shows it only to apps installed
// from Play.
//
// Builds made before this change have no native module, and an EAS Update
// reaches them too: there the import would throw, so it is checked first.

const KEY = "rp_review_asked_v1";

export async function askForReviewOnce(): Promise<void> {
  if (Platform.OS === "web") return;
  if (!requireOptionalNativeModule("ExpoStoreReview")) return;
  try {
    if (await SecureStore.getItemAsync(KEY)) return;
    const StoreReview = await import("expo-store-review");
    if (!(await StoreReview.isAvailableAsync())) return;
    await SecureStore.setItemAsync(KEY, "1");
    await StoreReview.requestReview();
  } catch {
    /* Never in the way of the benefit. */
  }
}
