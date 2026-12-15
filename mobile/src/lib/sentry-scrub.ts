// What every Sentry event loses before it leaves the browser, the server or
// the phone. Shared by the web (lib/sentry-scrub.ts) and the phone app
// (mobile/src/lib/sentry-scrub.ts): the two files are exact copies, checked
// by tests/sentry-scrub.test.mjs, so change both together.
//
// The SDKs are already told to collect no user, cookies, headers, bodies or
// query strings (dataCollection where Sentry.init is called). This is the
// second line: it drops whatever still slips through, such as an email in an
// error message, a one-time code in a URL path, or a console line. Sentry's
// own server-side scrubbers (on in both projects) are the third.

type Loose = Record<string, unknown>;

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const JWT = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
// Paths that carry a code someone could use: a driver's one-time QR code
// (/api/app/driver/codes/<token>) and a referral link (/r/<code>).
const CODE_PATHS = /(\/api\/app\/driver\/codes\/|\/r\/)[^/?#\s"'<>]+/gi;
// The query string and fragment of a URL or path (recovery codes, invites,
// filters): everything from ? or # to the end of the address.
const URL_TAIL = /((?:https?:\/\/|\/)[^\s"'<>?#]*)[?#][^\s"'<>]*/gi;

/** A text with emails, tokens, codes and query strings taken out. */
export function scrubText(text: string): string {
  return text
    .replace(URL_TAIL, "$1")
    .replace(CODE_PATHS, "$1[código]")
    .replace(JWT, "[token]")
    .replace(BEARER, "Bearer [token]")
    .replace(EMAIL, "[correo]");
}

function scrubValue(value: unknown): unknown {
  return typeof value === "string" ? scrubText(value) : value;
}

function scrubKeys(target: Loose, keys: string[]) {
  for (const key of keys) if (key in target) target[key] = scrubValue(target[key]);
}

/** For Sentry's beforeSend, web and app. */
export function scrubEvent<T>(event: T): T {
  const e = event as Loose;
  delete e.user;
  const request = e.request as Loose | undefined;
  if (request) {
    delete request.cookies;
    delete request.headers;
    delete request.data;
    delete request.query_string;
    delete request.env;
    scrubKeys(request, ["url"]);
  }
  scrubKeys(e, ["message", "transaction"]);
  const logentry = e.logentry as Loose | undefined;
  if (logentry) {
    scrubKeys(logentry, ["message"]);
    delete logentry.params;
  }
  const exception = e.exception as { values?: Loose[] } | undefined;
  for (const value of exception?.values ?? []) value.value = scrubValue(value.value);
  if (Array.isArray(e.breadcrumbs))
    e.breadcrumbs = e.breadcrumbs.map((b) => scrubBreadcrumb(b as Loose)).filter(Boolean);
  return event;
}

/** For Sentry's beforeBreadcrumb, web and app. null drops it. */
export function scrubBreadcrumb<T>(breadcrumb: T): T | null {
  const b = breadcrumb as Loose;
  // Console lines can print anything; keep only warnings and errors.
  if (b.category === "console" && b.level !== "error" && b.level !== "warning") return null;
  scrubKeys(b, ["message"]);
  const data = b.data as Loose | undefined;
  if (data) {
    scrubKeys(data, ["url", "from", "to"]);
    for (const key of ["body", "request_body", "response_body", "arguments", "params"]) delete data[key];
  }
  return breadcrumb;
}
