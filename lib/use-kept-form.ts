"use client";
import { startTransition, useEffect, useRef } from "react";

/**
 * React empties a form when its action ends, also when it ended in an error,
 * so one wrong field meant typing everything again. Spread this on the form
 * instead of `action` and it keeps what was typed.
 *
 * `clear` is for forms that send something new each time (a message, a new
 * expense): they start over once the action says it went well; as a function,
 * it also resets the fields React controls. Forms that edit something saved
 * must not use it: a reset puts each <select> back to the option the page
 * opened with, and the next save wrote that old value over the new one.
 *
 * `action` stays on the form for a submit from before the page is ready.
 */
export function useKeptForm(
  action: (form: FormData) => void,
  state: { success?: string },
  clear: boolean | (() => void) = false,
) {
  const ref = useRef<HTMLFormElement>(null);
  const start = useRef(clear);
  useEffect(() => {
    start.current = clear;
  });
  useEffect(() => {
    if (!state.success || !start.current) return;
    ref.current?.reset();
    if (typeof start.current === "function") start.current();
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
