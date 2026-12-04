// Versions of the legal texts (issue #29). Sign-up stores the ones in force
// on each account (rp_profiles.terms_version / privacy_version /
// legal_accepted_at), and each page prints its date from here, so the two
// never drift. When a text changes, change its version and label together.

export const TERMS_VERSION = "2026-12-04";
export const TERMS_UPDATED = "4 de diciembre de 2026";

// Second change on the same day (the operator's legal name and the merchant
// contract): a suffix keeps it apart from the morning's version.
export const PRIVACY_VERSION = "2026-12-04.2";
export const PRIVACY_UPDATED = "4 de diciembre de 2026";

// Who runs RidePerks, as the lawyer's final merchant contract names it
// (December 4, 2026); the Registro Público's constancia de inscripción of
// the escritura that opened the folio (November 30, 2026) shows the same
// folio. The terms, the privacy policy and the merchant contract name it.
export const LEGAL_ENTITY = "RP Ventures, S.E.P.";
export const LEGAL_ENTITY_FOLIO = "155793319";
