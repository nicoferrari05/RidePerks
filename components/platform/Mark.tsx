"use client";
import { useState } from "react";

/** A business's logo; without one, or if it doesn't load, its two letters. */
export function LogoOrInitials({ logo, letters }: { logo?: string | null; letters: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!logo || failed === logo)
    return (
      <span className="rp-category-icon rp-initials" aria-hidden="true">
        {letters}
      </span>
    );
  return (
    <div className="rp-category-icon rp-logo-mark">
      {/* Public logo from Supabase Storage. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} alt="" loading="lazy" decoding="async" onError={() => setFailed(logo)} />
    </div>
  );
}

/** Public photos of a business; one that doesn't load leaves instead of a broken picture. */
export function Photos({ urls, name }: { urls: string[]; name: string }) {
  const [failed, setFailed] = useState<string[]>([]);
  const good = urls.filter((url) => !failed.includes(url));
  if (!good.length) return null;
  return (
    <div className="rp-photos">
      {good.map((url, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={url}
          src={url}
          alt={name + ", foto " + (i + 1)}
          loading="lazy"
          decoding="async"
          onError={() => setFailed((list) => [...list, url])}
        />
      ))}
    </div>
  );
}
