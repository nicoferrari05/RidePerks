"use client";
import { useActionState, useRef, useState } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/platform/Forms";
import type { ActionState } from "@/lib/platform/types";
import { answering } from "@/lib/use-form-action";
import { announce } from "./status";

// The admin's two dialogs: "are you sure?" before deleting, and "why?" before
// sending something back. Both close and say what happened when it works, and
// stay open with the reason when it doesn't.

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;
type ButtonLook = Pick<React.ComponentProps<typeof Button>, "variant" | "size" | "className">;

/** An action that closes its dialog and announces the result. */
export function useAnnounced(action: Action, onDone?: () => void) {
  return useActionState(async (state: ActionState, form: FormData) => {
    const next = await answering(action)(state, form);
    if (next.success) {
      announce(next.success);
      onDone?.();
    }
    return next.success ? {} : next;
  }, {});
}

const Hidden = ({ fields }: { fields: Record<string, string> }) =>
  Object.entries(fields).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));

function Frame({
  trigger,
  look,
  title,
  text,
  open,
  setOpen,
  children,
}: {
  trigger: string;
  look: ButtonLook;
  title: string;
  text?: string;
  open: boolean;
  setOpen: (open: boolean) => void;
  children: React.ReactNode;
}) {
  // Portaled into .rp-app, where the platform's colours are defined.
  const container = useRef<HTMLElement | null>(null);
  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <span
        ref={(el) => {
          container.current = (el?.closest(".rp-app") as HTMLElement | null) ?? container.current;
        }}
        hidden
      />
      <AlertDialog.Trigger render={<Button type="button" {...look} />}>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal container={container}>
        <AlertDialog.Backdrop className="rp-admin-dialog-backdrop" />
        <AlertDialog.Popup className="rp-admin-dialog">
          <AlertDialog.Title className="rp-admin-dialog-title">{title}</AlertDialog.Title>
          {text && (
            <AlertDialog.Description className="rp-admin-dialog-text">{text}</AlertDialog.Description>
          )}
          {children}
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

/** A button that asks first. For anything that can't be undone. */
export function ConfirmButton({
  action,
  fields,
  label,
  title,
  text,
  confirm = "Eliminar",
  look = { variant: "ghost", size: "md", className: "rp-admin-danger-button" },
  danger = true,
  onDone,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  title: string;
  text?: string;
  confirm?: string;
  look?: ButtonLook;
  danger?: boolean;
  onDone?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [state, run, pending] = useAnnounced(action, () => {
    setOpen(false);
    onDone?.();
  });
  return (
    <Frame trigger={label} look={look} title={title} text={text} open={open} setOpen={setOpen}>
      <form action={run} className="rp-admin-dialog-actions">
        <Hidden fields={fields} />
        <Feedback state={state} />
        <AlertDialog.Close render={<Button type="button" variant="secondary" size="lg" />}>
          Cancelar
        </AlertDialog.Close>
        <Button type="submit" variant={danger ? "destructive" : "default"} size="lg" loading={pending}>
          {confirm}
        </Button>
      </form>
    </Frame>
  );
}

/** A button that asks for a message first, with ready-made ones to pick. */
export function NoteButton({
  action,
  fields,
  label,
  title,
  text,
  name = "notes",
  field,
  presets = [],
  initial = "",
  confirm = "Enviar",
  look = { variant: "secondary", size: "md" },
  danger,
  onDone,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  title: string;
  text?: string;
  /** The form field the message goes in. */
  name?: string;
  /** What the message is called. */
  field: string;
  presets?: { label: string; text: string }[];
  initial?: string;
  confirm?: string;
  look?: ButtonLook;
  /** It can't be undone. */
  danger?: boolean;
  onDone?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(initial);
  const id = "note-" + Object.values(fields).join("-");
  const [state, run, pending] = useAnnounced(action, () => {
    setOpen(false);
    onDone?.();
  });
  return (
    <Frame trigger={label} look={look} title={title} text={text} open={open} setOpen={setOpen}>
      <form action={run} className="rp-form">
        <Hidden fields={fields} />
        {presets.length > 0 && (
          <div className="rp-admin-presets" role="group" aria-label="Mensajes listos">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                aria-pressed={note === p.text}
                onClick={() => setNote(p.text)}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
        <div className="rp-field">
          <label htmlFor={id}>{field}</label>
          <textarea
            id={id}
            name={name}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            required
            minLength={3}
            maxLength={1000}
          />
        </div>
        <Feedback state={state} />
        <div className="rp-admin-dialog-actions">
          <AlertDialog.Close render={<Button type="button" variant="secondary" size="lg" />}>
            Cancelar
          </AlertDialog.Close>
          <Button type="submit" variant={danger ? "destructive" : "default"} size="lg" loading={pending}>
            {confirm}
          </Button>
        </div>
      </form>
    </Frame>
  );
}

/** One tap, no questions: approving, marking as done. */
export function QuickButton({
  action,
  fields,
  label,
  look = { variant: "default", size: "md" },
  onDone,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  look?: ButtonLook;
  onDone?: () => void;
}) {
  const [state, run, pending] = useAnnounced(action, onDone);
  return (
    <form action={run} className="rp-admin-quick">
      <Hidden fields={fields} />
      <Button type="submit" loading={pending} {...look}>
        {label}
      </Button>
      <Feedback state={state} />
    </form>
  );
}
