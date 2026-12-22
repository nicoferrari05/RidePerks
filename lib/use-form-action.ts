"use client";
import { useActionState } from "react";
import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";
import type { ActionState } from "@/lib/platform/types";

export type FormAction = (state: ActionState, form: FormData) => Promise<ActionState>;

/** What the form says when the server never answered. */
export const NO_ANSWER =
  "No pudimos conectar. Lo que escribiste sigue aquí: revisa tu internet e intenta de nuevo.";
const NEW_VERSION = "Actualizamos RidePerks. Copia lo que escribiste, recarga la página e intenta de nuevo.";

/**
 * A server action that answers instead of throwing when the connection drops
 * or the server fails. Thrown, the error replaced the whole page with "No
 * pudimos cargar esta página" and what the person typed was gone.
 */
export function answering(action: FormAction, noAnswer = NO_ANSWER): FormAction {
  return async (state, form) => {
    // The draft saved a moment ago is still the one on screen after an error;
    // without its number, the next save made a second draft.
    const kept = state.revisionId ? { revisionId: state.revisionId } : {};
    try {
      return { ...kept, ...(await action(state, form)) };
    } catch (e) {
      // redirect() and notFound() travel as errors: Next needs them back.
      unstable_rethrow(e);
      // A page left open while a new version was published.
      const error = unstable_isUnrecognizedActionError(e) ? NEW_VERSION : noAnswer;
      return { ...kept, error };
    }
  };
}

/** useActionState for every form on the web; see answering() above. */
export function useFormAction(action: FormAction, noAnswer?: string) {
  return useActionState(answering(action, noAnswer), {} as ActionState);
}
