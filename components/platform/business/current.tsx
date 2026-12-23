"use client";
import { createContext, useContext } from "react";

// The business a merchant's page was opened for. One person can run several,
// and choose another in a second tab: every form of the portal says which one
// it's about, so a save never lands on the wrong business.
const Current = createContext<string | null>(null);

export function CurrentBusiness({ id, children }: { id: string | null; children: React.ReactNode }) {
  return <Current value={id}>{children}</Current>;
}

/** Inside every form that changes something of the business. */
export function BusinessField() {
  const id = useContext(Current);
  return id ? <input type="hidden" name="for_business" value={id} /> : null;
}
