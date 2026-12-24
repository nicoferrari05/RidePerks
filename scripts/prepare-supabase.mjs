// Build one copy/paste file from the canonical migrations; contains no credentials.
import { mkdir, readFile, writeFile } from "node:fs/promises";
const migrations = [
  "202609080001_driver_platform.sql",
  "202609080002_waitlist_privacy.sql",
  "202609090001_qr_short_codes.sql",
  "202609100001_yappy_memberships.sql",
  "202609110001_merchant_roles.sql",
  "202609110002_access_and_review.sql",
  "202609110003_close_profile.sql",
  "202609120001_hardening_and_ops.sql",
  "202610130001_business_pins.sql",
  "202610200001_app_features.sql",
  "202611110001_annual_plan.sql",
  "202611200001_business_location.sql",
  "202612020001_business_branches.sql",
  "202612030001_rewards.sql",
  "202612030002_monthly_summary.sql",
  "202612030003_business_results.sql",
  "202612030004_admin_alerts.sql",
  "202612040001_rewards_rules.sql",
  "202612040002_test_businesses.sql",
  "202612050001_push_notifications.sql",
  "202612050002_benefit_compliance.sql",
  "202612060001_terms_and_business_requests.sql",
  "202612070001_grace_day.sql",
  "202612070002_remove_grace_day.sql",
  "202612080001_business_stats.sql",
  "202612080002_business_stats_renewals.sql",
  "202612090001_access_reset.sql",
  "202612100001_remove_businesses_benefits.sql",
  "202612120001_benefit_requests.sql",
  "202612120002_closed_login_metadata.sql",
  "202612180001_exact_savings.sql",
  "202612190001_percent_real_price.sql",
  "202612210001_audit_hardening.sql",
  "202612220001_member_recap.sql",
  "202612220002_notice_texts.sql",
  "202612220003_code_random.sql",
  "202612230001_business_owners.sql",
  "202612230002_suspended_rewards.sql",
  "202612230003_returning_drivers.sql",
];
const parts = await Promise.all(
  migrations.map(
    async (name) =>
      "-- " +
      name +
      "\n" +
      (await readFile(
        new URL("../supabase/migrations/" + name, import.meta.url),
        "utf8",
      )),
  ),
);
const directory = new URL("../artifacts/", import.meta.url);
await mkdir(directory, { recursive: true });
await writeFile(
  new URL("ACTIVAR_RIDEPERKS.sql", directory),
  "-- RidePerks: ejecutar TODO este archivo en Supabase > SQL Editor > Run.\n" +
    "-- Proyecto: hiwjqsopvpzjgyzlyeht. Incluye las migraciones verificadas.\n" +
    "-- Se puede ejecutar nuevamente si alguna migracion ya fue aplicada.\n\n" +
    parts.join("\n\n") +
    "\n\nselect to_regclass('public.rp_profiles') as perfiles,\n" +
    "to_regclass('public.rp_settings') as configuracion,\n" +
    "has_table_privilege('anon', 'public.waitlist_ranked', 'select') as acceso_publico_waitlist;\n",
);
console.log("Ready: artifacts/ACTIVAR_RIDEPERKS.sql");
