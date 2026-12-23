import { useEffect, useState } from "react";
import { useNavigation, usePreventRemove } from "expo-router";
import { confirm } from "./ask";

type Leaving = Parameters<NonNullable<Parameters<typeof usePreventRemove>[1]>>[0]["data"]["action"];

/** "¿Salir sin guardar?" on Volver, Android's back and iPhone's swipe while something typed isn't saved. */
export function useLeaveGuard(unsaved: boolean) {
  const navigation = useNavigation();
  // The guard has to be off before leaving: with it on, going asks again,
  // forever (seen on December 23, 2026).
  const [leaving, setLeaving] = useState<{ action: Leaving } | null>(null);
  usePreventRemove(unsaved && !leaving, ({ data }) =>
    confirm("¿Salir sin guardar?", "Perderás lo que cambiaste.", "Salir", () => setLeaving({ action: data.action })),
  );
  useEffect(() => {
    if (leaving) navigation.dispatch(leaving.action);
  }, [leaving, navigation]);
}
