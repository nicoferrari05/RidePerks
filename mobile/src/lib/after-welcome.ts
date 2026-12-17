// The welcome screens end on "Verificar ahora" or "Explorar". The tabs only
// exist once the session says the driver is onboarded (app/_layout.tsx), so
// the welcome screen can't push the next screen itself: it leaves the
// choice here and the tabs open it when they mount.
let next: "verify" | null = null;

export function openAfterWelcome(screen: "verify" | null) {
  next = screen;
}

export function takeAfterWelcome() {
  const screen = next;
  next = null;
  return screen;
}
