// Plan B for the App Store (issue #45). RidePerks sells access to discounts
// used in person at physical businesses, which Apple's guideline 3.1.3(e)
// lets an app sell outside in-app purchase; that is the case made in the
// review notes (docs/store-listing.md). If Apple rejects it anyway, set
// `ios` to false and push: the iPhone app stops offering the payment and
// only shows the membership's status and receipts (no button, no price, no
// pointer to another way to pay, which Apple's rule 3.1.1 also forbids).
// It is read by the server, so installed apps follow it without an update.
// Android stays on: Google Play allows outside payment for physical-world
// services. The web is never affected.
//
// Before turning it off, also check the other iPhone texts that mention the
// price or paying (Ayuda's questions, the setup checklist, the welcome
// screens) and resubmit with a note to the reviewer.
export const APP_PAYMENTS: Record<"ios" | "android", boolean> = {
  ios: true,
  android: true,
};

/** Whether the phone app on this platform may start a payment. */
export function appPaymentsAllowed(platform: unknown) {
  if (platform === "ios") return APP_PAYMENTS.ios;
  if (platform === "android") return APP_PAYMENTS.android;
  return true;
}
