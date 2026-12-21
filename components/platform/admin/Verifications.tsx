"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Dialog } from "@base-ui/react/dialog";
import { reviewVerification } from "@/lib/platform/admin-actions";
import { removeVerification } from "@/lib/platform/admin-cleanup-actions";
import { chatLink, firstName } from "@/lib/platform/admin-text";
import type { VerificationRow } from "@/lib/platform/admin-queue";
import { ConfirmButton, NoteButton, QuickButton } from "./Dialogs";

// Admin → Verificaciones (rebuilt December 21, 2026): each request is one
// compact card with its three answers, and tapping the screenshot opens it
// large with the same answers, moving on to the next one after each.

const RETRY = "No pudimos abrir tu captura. Súbela otra vez, por favor.";
const MESSAGES = [
  {
    label: "No se ve el nombre",
    text: "En la captura no se ve tu nombre. Sube una de tu perfil de conductor donde aparezca completo.",
  },
  {
    label: "No es el perfil",
    text: "Esa imagen no es de tu perfil de conductor. Abre tu app de conductor, entra a tu perfil y sube una captura de esa pantalla.",
  },
  {
    label: "Borrosa o cortada",
    text: "La captura se ve borrosa o cortada. Sube otra donde se lea bien.",
  },
  {
    label: "Otro nombre",
    text: "El nombre de la captura no coincide con el de tu cuenta. Corrige tu nombre en tu perfil o sube la captura de tu propia cuenta.",
  },
  { label: "No abre", text: RETRY },
];

/** The screenshot, or the news that there isn't one to see. */
function Shot({ v, alt, onBroken }: { v: VerificationRow; alt: string; onBroken: () => void }) {
  return (
    // Private signed URL: never through the public image optimizer.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={v.url!}
      alt={alt}
      decoding="async"
      loading="lazy"
      onError={onBroken}
      ref={(img) => {
        // It may have failed before this page was ready to listen.
        if (img?.complete && img.src && !img.naturalWidth) onBroken();
      }}
    />
  );
}

function Answers({
  v,
  broken,
  onDone,
}: {
  v: VerificationRow;
  broken: boolean;
  onDone?: () => void;
}) {
  return (
    <div className="rp-admin-answers">
      {v.account === "open" && !broken && (
        <QuickButton
          action={reviewVerification}
          fields={{ id: v.id, approved: "true", notes: "" }}
          label="Aprobar"
          onDone={onDone}
        />
      )}
      {v.account === "open" && (
        <NoteButton
          action={reviewVerification}
          fields={{ id: v.id, approved: "false" }}
          label="Pedir otra"
          title={"Pedir otra captura a " + firstName(v.name)}
          field="Mensaje"
          presets={MESSAGES}
          initial={broken ? RETRY : MESSAGES[0].text}
          look={{ variant: broken ? "default" : "secondary", size: "md" }}
          onDone={onDone}
        />
      )}
      <ConfirmButton
        action={removeVerification}
        fields={{ id: v.id }}
        label="Eliminar"
        title="¿Eliminar esta solicitud?"
        text={
          v.account === "closed"
            ? "La cuenta ya no existe, así que nadie espera respuesta."
            : "Se borra con su captura y no le avisamos. " +
              firstName(v.name) +
              " podrá subir otra cuando quiera."
        }
        onDone={onDone}
      />
    </div>
  );
}

function Card({ v, broken, onBroken, onOpen }: {
  v: VerificationRow;
  broken: boolean;
  onBroken: () => void;
  onOpen: () => void;
}) {
  const chat = chatLink(
    v.phone,
    "Hola " + firstName(v.name) + ", te escribimos de RidePerks sobre la verificación de tu cuenta.",
  );
  return (
    <li className="rp-admin-request">
      {broken ? (
        <span className="rp-admin-thumb empty">Sin imagen</span>
      ) : (
        <button
          type="button"
          className="rp-admin-thumb"
          onClick={onOpen}
          aria-label={"Ver la captura de " + v.name}
        >
          <Shot v={v} alt="" onBroken={onBroken} />
        </button>
      )}
      <div className="rp-admin-request-text">
        <h2>
          {v.account === "closed" ? (
            v.name
          ) : (
            <Link href={"/admin/accounts/" + v.driver}>{v.name}</Link>
          )}
        </h2>
        <p>
          {v.platform} · {v.since}
        </p>
        {chat && (
          <p>
            <a href={chat} target="_blank" rel="noopener noreferrer">
              {v.phone}
            </a>
          </p>
        )}
        {v.account === "suspended" && (
          <p className="rp-admin-missing">Suspendida: reactívala para poder aprobarla.</p>
        )}
        {v.account === "open" && broken && (
          <p className="rp-admin-missing">La captura no abre.</p>
        )}
      </div>
      <Answers v={v} broken={broken} />
    </li>
  );
}

export function VerificationList({ list }: { list: VerificationRow[] }) {
  const [failed, setFailed] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const root = useRef<HTMLElement | null>(null);
  const broken = (v: VerificationRow) => !v.url || failed.includes(v.id);
  const fail = (id: string) => setFailed((ids) => (ids.includes(id) ? ids : [...ids, id]));
  const at = list.findIndex((v) => v.id === open);
  const shown = at < 0 ? null : list[at];
  // The next one with something to look at, for after an answer.
  const after = shown ? list.slice(at + 1).find((v) => !broken(v)) : undefined;
  return (
    <>
      <ul
        className="rp-admin-queue"
        ref={(el) => {
          root.current = (el?.closest(".rp-app") as HTMLElement | null) ?? root.current;
        }}
      >
        {list.map((v) => (
          <Card
            key={v.id}
            v={v}
            broken={broken(v)}
            onBroken={() => fail(v.id)}
            onOpen={() => setOpen(v.id)}
          />
        ))}
      </ul>
      <Dialog.Root open={Boolean(shown)} onOpenChange={(next) => !next && setOpen(null)}>
        <Dialog.Portal container={root}>
          <Dialog.Backdrop className="rp-admin-dialog-backdrop" />
          <Dialog.Popup className="rp-admin-viewer">
            {shown && (
              <>
                <header>
                  <div>
                    <Dialog.Title className="rp-admin-dialog-title">{shown.name}</Dialog.Title>
                    <Dialog.Description className="rp-muted">
                      {shown.platform} · {shown.since}
                    </Dialog.Description>
                  </div>
                  <Dialog.Close className="rp-back" aria-label="Cerrar">
                    <X size={20} aria-hidden="true" />
                  </Dialog.Close>
                </header>
                <div className="rp-admin-viewer-shot" key={shown.id}>
                  {broken(shown) ? (
                    <p className="rp-muted">La captura no abre.</p>
                  ) : (
                    <Shot
                      v={shown}
                      alt={"Captura del perfil de " + shown.name}
                      onBroken={() => fail(shown.id)}
                    />
                  )}
                </div>
                <Answers
                  key={"answers-" + shown.id}
                  v={shown}
                  broken={broken(shown)}
                  onDone={() => setOpen(after?.id ?? null)}
                />
              </>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
