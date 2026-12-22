import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Admin · RidePerks",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  // Rendered on every visit: its scripts carry a number that changes each
  // time (proxy.ts), which a page built beforehand can't have.
  await connection();
  // LoginForm renders the full-viewport AuthShell itself; don't wrap it in
  // another layout container.
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#eaf3fb]" />}>
      <LoginForm />
    </Suspense>
  );
}
