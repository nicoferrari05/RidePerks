"use client";
import { suggestBusiness } from "@/lib/platform/support-actions";
import { Feedback } from "./Forms";
import { Button } from "@/components/ui/button";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormAction } from "@/lib/use-form-action";

// "¿Falta un comercio?" at the end of Beneficios and Comercios (#12; the
// phone app has the same form on its own screen).
export default function SuggestBusiness() {
  const [state, action, pending] = useFormAction(suggestBusiness);
  const kept = useKeptForm(action, state, true);
  return (
    <section className="rp-menu">
      <details>
        <summary>¿Falta un comercio? Pídelo</summary>
        <form {...kept} className="rp-form">
          <p className="rp-muted">
            Dinos dónde te gustaría ahorrar y hablamos con ese comercio.
          </p>
          <div className="rp-field">
            <label htmlFor="suggest-name">Nombre del comercio</label>
            <input
              id="suggest-name"
              name="name"
              required
              minLength={2}
              maxLength={120}
              autoComplete="off"
            />
          </div>
          <div className="rp-field">
            <label htmlFor="suggest-area">Zona o dirección (opcional)</label>
            <input id="suggest-area" name="area" maxLength={120} autoComplete="off" />
          </div>
          <div className="rp-field">
            <label htmlFor="suggest-note">Comentario (opcional)</label>
            <textarea id="suggest-note" name="note" maxLength={500} />
          </div>
          <Feedback state={state} />
          <Button
            type="submit"
            size="lg"
            disabled={pending || Boolean(state.success)}
          >
            {pending ? "Enviando…" : "Enviar pedido"}
          </Button>
        </form>
      </details>
    </section>
  );
}
