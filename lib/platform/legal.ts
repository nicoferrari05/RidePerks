// Versions of the legal texts (issue #29). Sign-up stores the ones in force
// on each account (rp_profiles.terms_version / privacy_version /
// legal_accepted_at), and each page prints its date from here, so the two
// never drift. When a text changes, change its version and label together.

// December 12, 2026: merchants' benefit changes, pauses and removals wait
// for RidePerks' approval (the merchant contract's cláusula CUARTA).
export const TERMS_VERSION = "2026-12-12";
export const TERMS_UPDATED = "12 de diciembre de 2026";

// December 15, 2026: error reports through Sentry (web and app), without
// name, email, phone, IP, account id, screenshots or codes.
// (December 10, 2026: the short merchant contract.)
// (December 18, 2026: the amount the driver notes as paid; taken back on
// December 19, when savings moved to the real prices RidePerks records, so
// the text is again the December 15 one.)
// December 23, 2026: closing an account erases the email too (true since
// December 17; the text still said it stayed), and whoever has paid leaves two
// keyed hashes for 12 months (lib/platform/returning.ts).
export const PRIVACY_VERSION = "2026-12-23";
export const PRIVACY_UPDATED = "23 de diciembre de 2026";

// Who runs RidePerks, as the lawyer's final merchant contract names it
// (December 4, 2026); the Registro Público's constancia de inscripción of
// the escritura that opened the folio (November 30, 2026) shows the same
// folio. The terms, the privacy policy and the merchant contract name it.
export const LEGAL_ENTITY = "RP Ventures, S.E.P.";
export const LEGAL_ENTITY_FOLIO = "155793319";
