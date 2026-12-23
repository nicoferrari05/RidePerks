"use client";
import { useEffect, useRef, useState } from "react";

/**
 * A date field. An iPhone draws an empty one as a blank box, with nothing
 * that says it's a date: there it reads "Sin fecha" until one is chosen
 * (platform.css shows the words only on iOS; other browsers write their own).
 */
export function DateInput({
  defaultValue = "",
  empty = "Sin fecha",
  ...rest
}: Omit<React.ComponentProps<"input">, "type" | "defaultValue"> & {
  defaultValue?: string;
  empty?: string;
}) {
  const [blank, setBlank] = useState(!defaultValue);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const read = () => setBlank(!el.value);
    const reset = () => setTimeout(read, 0);
    // Also now: the browser may have restored a value on its own.
    read();
    el.form?.addEventListener("reset", reset);
    return () => el.form?.removeEventListener("reset", reset);
  }, []);
  return (
    <span className="rp-date" data-empty={blank ? empty : undefined}>
      <input
        {...rest}
        ref={input}
        type="date"
        defaultValue={defaultValue}
        onChange={(e) => setBlank(!e.target.value)}
      />
    </span>
  );
}
