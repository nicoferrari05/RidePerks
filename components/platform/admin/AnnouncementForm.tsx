"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/platform/Forms";
import { sendAnnouncement } from "@/lib/platform/access-actions";
import { answering } from "@/lib/use-form-action";
import { announce } from "./status";

type Audience = "drivers" | "businesses" | "all";

// Where tapping the notification leads, by who receives it: only screens
// both the website and the apps have.
const PLACES: Record<Audience, [string, string][]> = {
  drivers: [
    ["", "Solo leerlo"],
    ["/driver/benefits", "Beneficios"],
    ["/driver/directory", "Comercios"],
    ["/driver/membership", "Membresía"],
    ["/driver/rewards", "Recompensas"],
    ["/driver/help", "Ayuda"],
  ],
  businesses: [
    ["", "Solo leerlo"],
    ["/business/benefits", "Beneficios"],
    ["/business/activity", "Actividad"],
  ],
  all: [["", "Solo leerlo"]],
};

/** Written once and sent to everyone, so it is read back before it goes. */
export function AnnouncementForm({ people }: { people: Record<Audience, number> }) {
  const [audience, setAudience] = useState<Audience>("drivers");
  const [review, setReview] = useState<{ title: string; body: string } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const container = useRef<HTMLElement | null>(null);
  const [state, send, pending] = useActionState(
    async (previous: { error?: string }, data: FormData) => {
      const next = await answering(
        sendAnnouncement,
        // Sending again could reach everyone twice: look first.
        "No pudimos confirmar el envío. Recarga la página y revisa los últimos avisos antes de enviarlo de nuevo.",
      )(previous, data);
      setReview(null);
      if (!next.success) return next;
      announce(next.success);
      form.current?.reset();
      setAudience("drivers");
      return {};
    },
    {},
  );
  const reaches = people[audience] + (people[audience] === 1 ? " cuenta" : " cuentas");
  return (
    <form
      ref={(el) => {
        form.current = el;
        container.current = (el?.closest(".rp-app") as HTMLElement | null) ?? container.current;
      }}
      id="announcement"
      action={send}
      className="rp-form"
      onSubmit={(e) => {
        // The first tap only opens the summary; its button sends. By hand,
        // because React empties the form of an action also when it fails.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        if (review) return startTransition(() => send(data));
        setReview({ title: String(data.get("title")), body: String(data.get("body")) });
      }}
    >
      <div className="rp-field">
        <label htmlFor="audience">Para</label>
        <select
          id="audience"
          name="audience"
          value={audience}
          onChange={(e) => setAudience(e.target.value as Audience)}
        >
          <option value="drivers">Conductores ({people.drivers})</option>
          <option value="businesses">Comercios ({people.businesses})</option>
          <option value="all">Todos ({people.all})</option>
        </select>
      </div>
      <div className="rp-field">
        <label htmlFor="title">Título</label>
        <input id="title" name="title" required minLength={3} maxLength={140} />
      </div>
      <div className="rp-field">
        <label htmlFor="body">Mensaje</label>
        <textarea id="body" name="body" required minLength={3} maxLength={1000} />
      </div>
      <div className="rp-field">
        <label htmlFor="href">Al tocarlo abre</label>
        <select id="href" name="href" key={audience} defaultValue="">
          {PLACES[audience].map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <Feedback state={state} />
      <Button type="submit" size="lg">
        Revisar y enviar
      </Button>
      <AlertDialog.Root open={Boolean(review)} onOpenChange={(open) => !open && setReview(null)}>
        <AlertDialog.Portal container={container}>
          <AlertDialog.Backdrop className="rp-admin-dialog-backdrop" />
          <AlertDialog.Popup className="rp-admin-dialog">
            <AlertDialog.Title className="rp-admin-dialog-title">
              ¿Enviar a {reaches}?
            </AlertDialog.Title>
            <AlertDialog.Description className="rp-admin-dialog-text">
              Les llega ahora mismo.
            </AlertDialog.Description>
            {review && (
              <div className="rp-panel">
                <strong>{review.title}</strong>
                <p className="rp-admin-message">{review.body}</p>
              </div>
            )}
            <div className="rp-admin-dialog-actions">
              <AlertDialog.Close render={<Button type="button" variant="secondary" size="lg" />}>
                Volver
              </AlertDialog.Close>
              <Button type="submit" form="announcement" size="lg" loading={pending}>
                Enviar
              </Button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </form>
  );
}
