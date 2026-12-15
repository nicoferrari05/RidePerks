import type { ReactNode } from "react";

// The signed-in areas' panel for a page that isn't there or failed to load:
// the platform's grey empty card, a title, a line of help and its buttons.
export default function PlatformStatus({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="rp-empty">
      <h1>{title}</h1>
      <p className="rp-muted">{text}</p>
      <div className="rp-actions">{children}</div>
    </div>
  );
}
