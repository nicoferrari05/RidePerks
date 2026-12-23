import { test, expect } from "@playwright/test";
test("landing points to sign-up and links to driver login", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Iniciar sesión" }),
  ).toBeVisible();
  // Sign-up is offered in the hero and again in the closing panel.
  await expect(
    page.locator("#top").getByRole("link", { name: "Crear mi cuenta" }),
  ).toHaveAttribute("href", "/register");
  const closing = page.locator("section", {
    has: page.getByRole("heading", { level: 2, name: "Crea tu cuenta gratis." }),
  });
  await expect(
    closing.getByRole("link", { name: "Crear mi cuenta" }),
  ).toHaveAttribute("href", "/register");
  await expect(
    closing.getByRole("link", { name: "Ya tengo cuenta" }),
  ).toHaveAttribute("href", "/login");
  await page.getByRole("banner").getByRole("link", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Qué bueno",
  );
});
for (const width of [320, 375, 430, 1440]) {
  test("auth screens fit viewport " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "/login",
      "/register",
      "/recover",
      "/business/login",
      "/business/register",
      "/pin",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      const fields = page.locator(
        "input:not([type=hidden]):not([type=checkbox])",
      );
      for (let i = 0; i < (await fields.count()); i++)
        expect(
          await fields
            .nth(i)
            .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
        ).toBeGreaterThanOrEqual(16);
      await page.screenshot({
        path:
          "artifacts/" +
          path.slice(1).replaceAll("/", "-") +
          "-" +
          width +
          ".png",
        fullPage: true,
      });
    }
  });
}
test("protected routes redirect without exposing page data", async ({
  page,
}) => {
  for (const path of [
    "/driver/dashboard",
    "/driver/verify",
    "/driver/history",
    "/driver/rewards",
    "/business",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
  for (const path of ["/admin/platform", "/admin/verifications", "/admin/alerts", "/admin/rewards", "/admin/payments/export?month=2026-11"]) {
    await page.goto(path).catch(() => {});
    await expect(page).toHaveURL(/\/admin\/login/);
  }
});
test("new web routes refuse without a session or a valid link", async ({ request }) => {
  const origin = process.env.TEST_BASE_URL || "http://localhost:3100";
  for (const path of ["/api/platform/purchase", "/api/pin/purchase"]) {
    const response = await request.post(path, {
      headers: { Origin: origin },
      data: { token: "00000000-0000-4000-8000-000000000000", amount: 10 },
    });
    expect(response.status()).toBe(401);
    const cross = await request.post(path, { headers: { Origin: "https://attacker.invalid" }, data: {} });
    expect(cross.status()).toBe(403);
  }
  const card = await request.get("/driver/share-card", { maxRedirects: 0 });
  expect(card.status()).toBeGreaterThanOrEqual(300);
  expect(card.headers()["content-type"] || "").not.toContain("image/png");
  const stop = await request.post("/api/email/unsubscribe?u=00000000-0000-4000-8000-000000000000&t=bad");
  expect(stop.status()).toBe(400);
});
test("unauthenticated API rejects token and redemption requests", async ({
  request,
}) => {
  for (const path of ["/api/platform/token", "/api/platform/redeem"]) {
    const response = await request.post(path, {
      headers: { Origin: process.env.TEST_BASE_URL || "http://localhost:3100" },
      data: {
        benefit_id: "00000000-0000-4000-8000-000000000000",
        token: "00000000-0000-4000-8000-000000000000",
      },
    });
    expect(response.status()).toBe(401);
  }
});
test("cross-site mutations are rejected", async ({ request }) => {
  for (const path of [
    "/api/platform/token",
    "/api/platform/redeem",
    "/api/payments/yappy",
    "/api/admin/login",
  ]) {
    const response = await request.post(path, {
      headers: { Origin: "https://attacker.invalid" },
      data: { password: "irrelevant" },
    });
    expect(response.status()).toBe(403);
  }
});
test("password toggle and registration constraints work", async ({ page }) => {
  await page.goto("/register");
  const password = page.getByLabel("Contraseña", { exact: true });
  await password.fill("long-passphrase");
  await page.getByRole("button", { name: "Mostrar contraseña" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar contraseña" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Crear mi cuenta gratis" }).click();
  await expect(page).toHaveURL(/\/register/);
  expect(
    await page
      .locator("form")
      .evaluate((el) => (el as HTMLFormElement).checkValidity()),
  ).toBe(false);
});
test("legal pages and offline fallback render", async ({ page, request }) => {
  for (const path of ["/terminos", "/privacidad", "/eliminar-cuenta", "/offline.html"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  expect((await manifest.json()).start_url).toBe("/driver/dashboard");
});

test("landing hero, app screens, pricing and merchant entry are visible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(page.getByText("Carlos Rodriguez", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("heading", { level: 1, name: /Tu trabajo rinde/ }),
  ).toBeVisible();
  // Single light theme: no theme switcher.
  await expect(page.getByRole("radio", { name: "Tema noche" })).toHaveCount(0);
  await expect(
    page.getByRole("img", { name: /Pantalla de inicio de la app/ }),
  ).toBeVisible();
  await page.locator("#planes").scrollIntoViewIfNeeded();
  const pricing = page.locator("#planes");
  // Three plans side by side, each with its own price and sign-up link.
  for (const [name, price, unit, cta] of [
    ["Gratis", "$0", null, "Crear cuenta gratis"],
    ["Anual", "$150", "/año", "Elegir plan anual"],
    ["Mensual", "$15", "/mes", "Elegir plan mensual"],
  ] as const) {
    const heading = page.getByRole("heading", { level: 3, name, exact: true });
    const plan = pricing.locator(":scope > div > div > div", { has: heading });
    await expect(plan).toHaveCount(1);
    await expect(heading).toBeVisible();
    await expect(plan.getByText(price, { exact: true })).toBeVisible();
    if (unit) await expect(plan.getByText(unit, { exact: true })).toBeVisible();
    await expect(plan.getByRole("link", { name: cta })).toHaveAttribute(
      "href",
      "/register",
    );
  }
  await page.screenshot({ path: "artifacts/landing-hero-new.png" });
  await page.locator("#beneficios").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "artifacts/landing-benefits-new.png" });
  await page.goto("/business/register");
  await expect(page.locator("[name=platform]")).toHaveCount(0);
  await expect(page.getByLabel("Nombre completo")).toBeVisible();
  await page.getByRole("link", { name: "Conductor", exact: true }).click();
  await expect(page).toHaveURL(/\/register$/);
});
test("sign-in offers a PIN tab for on-site staff", async ({
  page,
  request,
}) => {
  for (const path of ["/login", "/business/login"]) {
    await page.goto(path);
    const tabs = page.getByRole("navigation", { name: "Tipo de acceso" });
    await expect(tabs.getByRole("link", { name: "Comercio" })).toHaveAttribute(
      "href",
      "/business/login",
    );
    await expect(tabs.getByRole("link", { name: "PIN" })).toHaveAttribute(
      "href",
      "/pin",
    );
  }
  await page.goto("/register");
  await expect(
    page
      .getByRole("navigation", { name: "Tipo de acceso" })
      .getByRole("link", { name: "PIN" }),
  ).toHaveCount(0);
  await page.goto("/pin");
  await expect(page.getByRole("link", { name: "PIN" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const pin = page.getByLabel("PIN del comercio");
  // Since December 10, 2026 a PIN has letters and numbers (initials + RP +
  // random), typed in capitals; spaces and dashes are dropped.
  await expect(pin).toHaveAttribute("autocapitalize", "characters");
  await pin.pressSequentially("ac-rp 7k4");
  await expect(pin).toHaveValue("ACRP7K4");
  const origin = new URL(page.url()).origin;
  expect(
    (
      await request.post("/api/pin/redeem", {
        headers: { origin },
        data: { token: "ABC123" },
      })
    ).status(),
  ).toBe(401);
  expect(
    (
      await request.post("/api/pin/redeem", {
        headers: { origin: "https://evil.example" },
        data: {},
      })
    ).status(),
  ).toBe(403);
});

// Before Search Console (#53, December 16, 2026): every sitemap page can be
// indexed and names itself on www, the host that answers 200.
test("sitemap lists only indexable pages with their own canonical on www", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(urls).toContain("https://www.rideperks.app");
  expect(urls).not.toContain("https://www.rideperks.app/register");
  expect(urls).not.toContain("https://www.rideperks.app/business/register");
  // Play's account-deletion link stays public but out of search (Dec 20).
  expect(urls).not.toContain("https://www.rideperks.app/eliminar-cuenta");
  const deletion = await (await request.get("/eliminar-cuenta")).text();
  expect(deletion).toMatch(/<meta name="robots" content="noindex, follow"/);
  for (const url of urls) {
    expect(url.startsWith("https://www.rideperks.app")).toBe(true);
    const path = url.slice("https://www.rideperks.app".length) || "/";
    const html = await (await request.get(path)).text();
    expect(html, path).not.toMatch(/<meta name="robots" content="[^"]*noindex/);
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    const ogUrl = html.match(/<meta property="og:url" content="([^"]+)"/)?.[1];
    expect(canonical, path).toBe(url);
    expect(ogUrl, path).toBe(url);
  }
  // Pages without their own canonical don't inherit the home page's.
  const register = await (await request.get("/register")).text();
  expect(register).not.toContain('property="og:url"');
});

// December 16, 2026: businesses can write straight away, and every public
// page that names the driving apps says RidePerks isn't part of them.
test("landing and /comercios offer merchants WhatsApp, and public pages carry the non-affiliation notice", async ({ page }) => {
  await page.goto("/");
  const whatsapp = page.locator("main").getByRole("link", { name: "Escríbenos por WhatsApp" });
  await expect(whatsapp).toHaveAttribute("href", /^https:\/\/wa\.me\/507\d{8}\?text=/);
  await expect(page.getByRole("link", { name: "Cómo funciona para comercios" })).toHaveAttribute("href", "/comercios");
  // The merchants' page: WhatsApp and sign-up at the top and at the end.
  await page.goto("/comercios");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Más clientes");
  await expect(page.locator("main").getByRole("link", { name: "Escríbenos por WhatsApp" })).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Registra tu comercio" })).toHaveCount(2);
  for (const path of ["/", "/about", "/descuentos", "/comercios"]) {
    await page.goto(path);
    await expect(page.locator("footer")).toContainText("No está afiliado a Uber");
  }
});
test("every public page leads to WhatsApp, a phone number and an email", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/about", "/descuentos", "/comercios"]) {
    await page.goto(path);
    const contact = page.locator("#contacto");
    await page.getByRole("link", { name: "Contacto", exact: true }).click();
    await expect(contact.getByRole("link", { name: /^Llámanos al \+507/ })).toBeInViewport();
    await expect(contact.getByRole("link", { name: /^Llámanos al \+507/ })).toHaveAttribute("href", /^tel:\+507\d{8}$/);
    await expect(contact.getByRole("link", { name: /^Escríbenos a / })).toHaveAttribute("href", "mailto:soporte@rideperks.app");
    await expect(contact.getByRole("link", { name: "Escríbenos por WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/507\d{8}\?text=/);
  }
});
