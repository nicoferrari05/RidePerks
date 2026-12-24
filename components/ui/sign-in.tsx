"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Eye, EyeOff } from "lucide-react";
import LogoMark from "@/components/LogoMark";
import SilkGradient from "@/components/site/SilkGradient";
import { login } from "@/lib/platform/auth-actions";
import { enterPin } from "@/lib/platform/pin-actions";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormAction } from "@/lib/use-form-action";

/** The landing's call to action: a navy pill with the arrow in a blue circle. */
export const ctaClass =
  "group relative flex h-14 w-full items-center justify-center rounded-full bg-primary px-16 text-[15px] font-semibold text-white shadow-[0_14px_30px_-12px_rgba(11,18,32,0.55)] transition-[background-color,transform] duration-200 hover:bg-[#1b2440] active:scale-[0.98] disabled:cursor-wait disabled:opacity-60";

export function CtaArrow() {
  return (
    <span
      aria-hidden="true"
      className="absolute right-1.5 flex h-11 w-11 items-center justify-center rounded-full bg-[#0066cc] text-white transition-transform duration-200 group-hover:translate-x-0.5"
    >
      <ArrowUpRight size={18} strokeWidth={1.75} />
    </span>
  );
}

/** The lockup at the top of the auth screens, back to the homepage. */
export function AuthHomeLink() {
  return (
    <Link
      href="/"
      aria-label="Volver a RidePerks"
      className="animate-element inline-flex w-fit text-[#0b1220] transition-opacity hover:opacity-75"
    >
      <LogoMark size="md" />
    </Link>
  );
}

function GlassInputWrapper({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-foreground/5 backdrop-blur-sm transition-colors focus-within:border-ember/60 focus-within:bg-ember/5">
      {children}
    </div>
  );
}

// Shared two-column shell: form content on the left, the landing's silk
// gradient on the right (hidden below md; phones get a blue glow at the
// bottom instead). Used by SignInPage below, by AuthPage.tsx for
// register/recover, the PIN page and the admin login, so every auth screen
// shares one layout.
export function AuthShell({
  showHero = true,
  heroTagline,
  children,
}: {
  showHero?: boolean;
  heroTagline?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rp-auth flex h-[100dvh] w-full overflow-hidden overscroll-none font-sans">
      <main className="relative isolate flex-1 overflow-y-auto overscroll-none">
        {/* Phones (no side panel): the landing's blue glow rising from the
            bottom edge, behind the form. */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-[34dvh] bg-[radial-gradient(120%_80%_at_50%_100%,rgba(0,102,204,0.42),rgba(61,143,224,0.16)_48%,rgba(255,255,255,0)_78%)] md:hidden"
        />
        {/* min-h-full (a floor, not a cap) on this inner wrapper — not
            overflow-y-auto + items-center directly on the scroll
            container above — keeps a too-tall child (the register form
            on a short screen) reachable by scroll instead of getting
            centered into negative, unreachable offscroll space. */}
        <div className="flex min-h-full items-center justify-center p-6 sm:p-8">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
      {showHero && (
        <aside className="relative hidden flex-1 p-4 md:block">
          {/* The landing's silk: the tagline on white at the top, the brand
              blue rising from the bottom, like the landing's hero. */}
          <div className="animate-slide-right animate-delay-300 absolute inset-4 isolate overflow-hidden rounded-3xl">
            <SilkGradient lift={0.04} />
            {heroTagline && (
              <p className="rp-hero-fade-in-delayed absolute left-12 right-12 top-12 max-w-md text-balance text-[clamp(2.25rem,3.6vw,3.25rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-[#0b1220]">
                {heroTagline}
              </p>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}

export function SignInPage({
  title,
  description,
  heroTagline,
  audience = "driver",
  next = "/driver/dashboard",
  notice,
  noticeTone = "error",
  audienceSwitch,
  resetPasswordHref = "/recover",
  createAccountHref = "/register",
  createAccountLabel = "Crea tu cuenta",
  createAccountQuestion = "¿Nuevo aquí?",
}: {
  title: ReactNode;
  description?: ReactNode;
  heroTagline?: ReactNode;
  audience?: "driver" | "business";
  next?: string;
  notice?: ReactNode;
  /** "success" for good news (password changed, account deleted). */
  noticeTone?: "error" | "success";
  audienceSwitch?: ReactNode;
  resetPasswordHref?: string;
  createAccountHref?: string;
  createAccountLabel?: string;
  createAccountQuestion?: string;
}) {
  const [state, formAction, pending] = useFormAction(login);
  const kept = useKeptForm(formAction, state, true);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <AuthShell heroTagline={heroTagline}>
      <div className="flex flex-col gap-5">
        <AuthHomeLink />
        {audienceSwitch}
        <h1 className="animate-element animate-delay-200 text-balance text-4xl font-semibold tracking-[-0.035em] text-foreground sm:text-5xl">
          {title}
        </h1>
        {description && (
          <p className="animate-element animate-delay-300 text-muted-foreground">
            {description}
          </p>
        )}
        {notice &&
          (noticeTone === "success" ? (
            <p role="status" className="rp-success">
              {notice}
            </p>
          ) : (
            <p role="alert" className="animate-element rounded-2xl bg-ember-soft px-4 py-3 text-sm text-ember-2">
              {notice}
            </p>
          ))}

        <form {...kept} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="audience" value={audience} />

          <div className="animate-element animate-delay-400">
            <label htmlFor="email" className="text-sm font-medium text-muted-foreground">
              Correo electrónico
            </label>
            <GlassInputWrapper>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="tu@correo.com"
                maxLength={254}
                className="w-full rounded-2xl bg-transparent p-3.5 text-base focus:outline-none"
              />
            </GlassInputWrapper>
          </div>

          <div className="animate-element animate-delay-500">
            <label htmlFor="password" className="text-sm font-medium text-muted-foreground">
              Contraseña
            </label>
            <GlassInputWrapper>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  maxLength={128}
                  className="w-full rounded-2xl bg-transparent p-3.5 pr-12 text-base focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-muted-foreground transition-colors hover:text-foreground" />
                  ) : (
                    <Eye className="h-5 w-5 text-muted-foreground transition-colors hover:text-foreground" />
                  )}
                </button>
              </div>
            </GlassInputWrapper>
          </div>

          <div className="animate-element animate-delay-600 flex items-center justify-end text-sm">
            <Link href={resetPasswordHref} className="text-ember transition-colors hover:underline">
              Olvidé mi contraseña
            </Link>
          </div>

          {state.error && (
            <p role="alert" className="rounded-2xl bg-ember-soft px-4 py-3 text-sm text-ember-2">
              {state.error}
            </p>
          )}

          <div className="animate-element animate-delay-700 pt-1">
            <button type="submit" disabled={pending} className={ctaClass}>
              {pending ? "Un momento…" : "Iniciar sesión"}
              <CtaArrow />
            </button>
          </div>
        </form>

        <Link
          href={createAccountHref}
          className="animate-element animate-delay-900 group mt-2 flex min-h-14 items-center justify-between gap-3 rounded-full bg-white px-6 py-3 text-[15px] text-muted-foreground shadow-[0_12px_32px_-14px_rgba(0,46,102,0.45)] ring-1 ring-border transition-shadow hover:shadow-[0_16px_36px_-14px_rgba(0,46,102,0.55)]"
        >
          <span>
            {createAccountQuestion}{" "}
            <span className="font-semibold text-foreground">{createAccountLabel}</span>
          </span>
          <ArrowUpRight
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-foreground transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          />
        </Link>
      </div>
    </AuthShell>
  );
}

// Business PIN entry for on-site staff (no account). Letters and numbers
// (older PINs are all numbers), not case-sensitive; on success
// the action sets the PIN session and reloads /pin with the camera open.
export function PinForm() {
  const [state, formAction, pending] = useFormAction(enterPin);
  const kept = useKeptForm(formAction, state, true);
  const [showPin, setShowPin] = useState(false);

  return (
    <form {...kept} className="space-y-4">
      <div className="animate-element animate-delay-400">
        <label htmlFor="pin" className="text-sm font-medium text-muted-foreground">
          PIN del comercio
        </label>
        <GlassInputWrapper>
          <div className="relative">
            <input
              id="pin"
              name="pin"
              type={showPin ? "text" : "password"}
              pattern="[A-Za-z0-9]{6,10}"
              minLength={6}
              maxLength={10}
              required
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="••••••••"
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, "");
              }}
              className="w-full rounded-2xl bg-transparent p-3.5 pr-12 text-base tracking-[0.3em] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              aria-label={showPin ? "Ocultar PIN" : "Mostrar PIN"}
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center"
            >
              {showPin ? (
                <EyeOff className="h-5 w-5 text-muted-foreground transition-colors hover:text-foreground" />
              ) : (
                <Eye className="h-5 w-5 text-muted-foreground transition-colors hover:text-foreground" />
              )}
            </button>
          </div>
        </GlassInputWrapper>
      </div>

      {state.error && (
        <p role="alert" className="rounded-2xl bg-ember-soft px-4 py-3 text-sm text-ember-2">
          {state.error}
        </p>
      )}

      <div className="animate-element animate-delay-500 pt-1">
        <button type="submit" disabled={pending} className={ctaClass}>
          {pending ? "Un momento…" : "Confirmar y escanear"}
          <CtaArrow />
        </button>
      </div>
    </form>
  );
}
