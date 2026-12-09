import {
  AppError,
  appOptions,
  appRoute,
  requireAppProfile,
  tooMany,
} from "@/lib/platform/app-api";
import { rateLimit, requireBusiness } from "@/lib/platform/data";
import { businessCsv } from "@/lib/platform/business-csv";

// Descargar usos: the same CSV as the web; the app saves and shares it.
export const GET = appRoute(async (request) => {
  await requireAppProfile("business");
  const { business, profile, role } = await requireBusiness();
  if (!business || role !== "owner") throw new AppError("No autorizado.", 403);
  // Each export reads up to a year of uses: a handful an hour is plenty.
  await rateLimit("export:" + profile.id, 20, 3600).catch(tooMany);
  const result = await businessCsv(
    business,
    profile,
    new URL(request.url).searchParams.get("period") || "30",
  );
  if ("error" in result) throw new AppError(result.error, result.status);
  return result;
});

export const OPTIONS = appOptions;
