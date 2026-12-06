import * as Application from "expo-application";
import Constants from "expo-constants";

// One codebase, two store apps (decided December 3, 2026):
//  * RidePerks (app.rideperks): drivers.
//  * RidePerks Comercios (app.rideperks.comercios): business owners, their
//    staff and the business PIN.
//
// A store build knows which one it is from its own bundle id, which no
// over-the-air update can change. Expo Go and the web preview have no
// RidePerks bundle id, so there the variant comes from app.config.ts
// (APP_VARIANT=business when starting Expo).

export type AppVariant = "driver" | "business";

export const BUSINESS_APP_ID = "app.rideperks.comercios";
export const DRIVER_APP_ID = "app.rideperks";

function detect(): AppVariant {
  // Development previews on Expo web (one Metro serves both variants there):
  // localStorage rp_dev_variant = "business" opens RidePerks Comercios.
  if (__DEV__ && typeof globalThis.localStorage !== "undefined") {
    const forced = globalThis.localStorage.getItem("rp_dev_variant");
    if (forced === "business" || forced === "driver") return forced;
  }
  const id = Application.applicationId;
  if (id === BUSINESS_APP_ID) return "business";
  if (id === DRIVER_APP_ID) return "driver";
  return Constants.expoConfig?.extra?.variant === "business" ? "business" : "driver";
}

export const APP_VARIANT: AppVariant = detect();
export const IS_BUSINESS_APP = APP_VARIANT === "business";
export const APP_NAME = IS_BUSINESS_APP ? "RidePerks Comercios" : "RidePerks";
