"use client";

import { useState } from "react";
import { requestJson } from "@/lib/api/client";
import { withTimeout } from "@/lib/async/timeout";
import { authClient } from "@/lib/auth/client";
import { AUTH_REQUEST_TIMEOUT_MS } from "@/lib/auth/request-timeout";
import { replaceWithFreshPage } from "@/lib/navigation/full-page";

const SIGN_OUT_ERROR = "Não foi possível sair da conta. Tente novamente.";

/** Ações da conta: sair da ala, excluir a ala (líder) e encerrar a sessão. */
export function useWardAccountActions() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [signOutError, setSignOutError] = useState("");

  async function runWardDeletion(body: Record<string, string>, fallbackError: string) {
    setPending(true);
    setError("");

    const result = await requestJson("/api/wards", { method: "DELETE", body, fallbackError });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    replaceWithFreshPage("/onboarding");
  }

  function leaveWard() {
    return runWardDeletion({ action: "leave" }, "Não foi possível sair da ala.");
  }

  function deleteWard(confirmation: string) {
    return runWardDeletion({ action: "delete", confirmation }, "Não foi possível excluir a ala.");
  }

  async function signOut() {
    setPending(true);
    setSignOutError("");

    try {
      const result = await withTimeout(authClient.signOut(), AUTH_REQUEST_TIMEOUT_MS);

      if (!result.error) {
        replaceWithFreshPage("/auth/sign-in");
        return;
      }
    } catch {
      // Falha de rede ou tempo esgotado: mostra o mesmo erro abaixo.
    }

    setSignOutError(SIGN_OUT_ERROR);
    setPending(false);
  }

  function clearError() {
    setError("");
  }

  return { pending, error, signOutError, clearError, leaveWard, deleteWard, signOut };
}
