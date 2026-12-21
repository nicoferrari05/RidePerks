"use client";
import { startTransition, useEffect, useRef } from "react";

/**
 * React empties a form when its action ends, also when it ended in an error,
 * so one wrong field meant typing everything again. Spread this on the form
 * instead of `action`: it's emptied only when the action says it went well.
 * `action` stays on the form for a submit from before the page is ready.
 */
export function useKeptForm(action: (form: FormData) => void, state: { success?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success) ref.current?.reset();
  }, [state]);
  return {
    ref,
    action,
    onSubmit(e: React.FormEvent<HTMLFormElement>) {
      e.preventDefault();
      const { submitter } = e.nativeEvent as SubmitEvent;
      const form = new FormData(e.currentTarget, submitter);
      startTransition(() => action(form));
    },
  };
}
