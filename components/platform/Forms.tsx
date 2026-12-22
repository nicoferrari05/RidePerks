"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import Turnstile from "@/components/Turnstile";
import {
  login,
  signup,
  signupBusiness,
  recover,
  changePassword,
} from "@/lib/platform/auth-actions";
import { saveProfile, uploadVerification } from "@/lib/platform/driver-actions";
import {
  platforms,
  type Profile,
  type ActionState,
} from "@/lib/platform/types";
import { Button } from "@/components/ui/button";
import { PasswordStrength } from "@/components/ui/password-strength";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/platform/password-rules";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormAction } from "@/lib/use-form-action";
export function Feedback({ state }: { state: ActionState }) {
  return (
    <>
      {state.error && (
        <p className="rp-error" role="alert">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="rp-success" role="status">
          {state.success}
        </p>
      )}
    </>
  );
}
export function Field({
  label,
  name,
  type = "text",
  defaultValue,
  required = true,
  autoComplete,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string;
  required?: boolean;
  autoComplete?: string;
  placeholder?: string;
}) {
  return (
    <div className="rp-field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        autoComplete={autoComplete}
        placeholder={placeholder}
        maxLength={type === "email" ? 254 : 100}
        inputMode={
          type === "tel" ? "tel" : type === "email" ? "email" : undefined
        }
      />
    </div>
  );
}
export function Password({
  name = "password",
  label = "Contraseña",
  newPassword = false,
  strength = newPassword && name === "password",
}: {
  name?: string;
  label?: string;
  newPassword?: boolean;
  /** The strength meter and checklist under the field (a new password's
   * first field; not its confirmation). */
  strength?: boolean;
}) {
  const [show, setShow] = useState(false);
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const rulesId = name + "-rules";
  // A form action resets the form when it finishes; follow it so the
  // meter never describes a password that is no longer there.
  useEffect(() => {
    const form = input.current?.form;
    if (!strength || !form) return;
    const clear = () => setValue("");
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, [strength]);
  return (
    <div className="rp-field">
      <label htmlFor={name}>{label}</label>
      <div className="rp-password">
        <input
          ref={input}
          id={name}
          name={name}
          type={show ? "text" : "password"}
          required
          autoComplete={newPassword ? "new-password" : "current-password"}
          minLength={newPassword ? PASSWORD_MIN : undefined}
          maxLength={PASSWORD_MAX}
          onChange={strength ? (e) => setValue(e.target.value) : undefined}
          aria-describedby={strength ? rulesId : undefined}
        />
        <button
          type="button"
          aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      {strength && <PasswordStrength value={value} id={rulesId} />}
    </div>
  );
}
export function PlatformField({ value }: { value?: string }) {
  return (
    <div className="rp-field">
      <label htmlFor="platform">¿En qué plataforma trabajas?</label>
      <select id="platform" name="platform" defaultValue={value || ""} required>
        <option value="" disabled>
          Selecciona tu plataforma
        </option>
        {Object.entries(platforms).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}
export function AuthForm({
  mode,
  next = "/driver/dashboard",
  audience = "driver",
  referral = "",
}: {
  mode: "login" | "register" | "recover";
  next?: string;
  audience?: "driver" | "business";
  /** Invitation code from a shared link (/r/CODE). */
  referral?: string;
}) {
  const action =
    mode === "login"
      ? login
      : mode === "register"
        ? audience === "business"
          ? signupBusiness
          : signup
        : recover;
  const [state, formAction, pending] = useFormAction(action);
  const kept = useKeptForm(formAction, state, true);
  return (
    <form {...kept} className="rp-form">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="audience" value={audience} />
      {mode === "register" && (
        <Field
          label="Nombre completo"
          name="full_name"
          autoComplete="name"
        />
      )}
      <Field
        label="Correo electrónico"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="tu@correo.com"
      />
      {mode !== "recover" && <Password newPassword={mode === "register"} />}
      {mode === "register" && (
        <>
          <Field
            label="WhatsApp (con código de país)"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+507 6000 0000"
          />
          {audience === "driver" && <PlatformField />}
          {audience === "driver" && (
            <Field
              label="Código de invitación (opcional)"
              name="referral_code"
              defaultValue={referral}
              required={false}
              autoComplete="off"
              placeholder="Si otro conductor te invitó"
            />
          )}
          <label className="rp-check">
            <input name="terms" type="checkbox" required />
            <span>
              Acepto los{" "}
              <Link href="/terminos" target="_blank">
                términos de uso
              </Link>{" "}
              y la{" "}
              <Link href="/privacidad" target="_blank">
                política de privacidad
              </Link>
              .
            </span>
          </label>
          <Turnstile key={String(pending)} />
        </>
      )}
      <Feedback state={state} />
      <button className="rp-button" disabled={pending}>
        {pending
          ? "Un momento…"
          : mode === "login"
            ? "Iniciar sesión"
            : mode === "register"
              ? audience === "business"
                ? "Crear cuenta de comercio"
                : "Crear mi cuenta gratis"
              : "Enviar enlace"}
        {!pending && <ArrowRight size={18} aria-hidden="true" />}
      </button>
      {mode === "login" && (
        <Link href="/recover" className="rp-text-link">
          Olvidé mi contraseña
        </Link>
      )}
    </form>
  );
}
export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useFormAction(saveProfile);
  const kept = useKeptForm(action, state);
  return (
    <form {...kept} className="rp-form">
      <Field
        label="Nombre completo"
        name="full_name"
        autoComplete="name"
        defaultValue={profile.full_name}
      />
      <Field
        label="WhatsApp (con código de país)"
        name="phone"
        type="tel"
        autoComplete="tel"
        defaultValue={profile.phone || ""}
      />
      <PlatformField value={profile.platform || ""} />
      <Feedback state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Guardar cambios"}
      </Button>
    </form>
  );
}
export function VerificationForm() {
  const [state, action, pending] = useFormAction(uploadVerification);
  const kept = useKeptForm(action, state, true);
  return (
    <form {...kept} className="rp-form">
      <div className="rp-field">
        <label htmlFor="photo">Captura de tu perfil de conductor</label>
        <input
          id="photo"
          type="file"
          name="photo"
          accept="image/jpeg,image/png,image/webp"
          required
          aria-describedby="photo-help"
        />
        <p id="photo-help" className="rp-muted">
          JPG, PNG o WebP. Máximo 5 MB. No incluyas cédula, datos de pasajeros
          ni información de pagos.
        </p>
      </div>
      <Feedback state={state} />
      <Button
        type="submit"
        size="lg"
        disabled={pending || Boolean(state.success)}
      >
        {pending ? "Enviando imagen…" : "Enviar para revisión"}
      </Button>
    </form>
  );
}
/** `recovering`: they just opened the recovery email, so there is no
 * current password to ask for. */
export function PasswordForm({ recovering = false }: { recovering?: boolean }) {
  const [state, action, pending] = useFormAction(changePassword);
  const kept = useKeptForm(action, state, true);
  return (
    <form {...kept} className="rp-form">
      {!recovering && <Password name="current" label="Contraseña actual" />}
      <Password newPassword label="Nueva contraseña" />
      <Password newPassword name="confirmation" label="Repite la contraseña" />
      <Feedback state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Actualizar contraseña"}
      </Button>
      {!recovering && (
        <Link className="rp-text-link" href="/recover">
          Olvidé mi contraseña actual
        </Link>
      )}
    </form>
  );
}
