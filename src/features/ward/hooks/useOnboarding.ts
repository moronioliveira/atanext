"use client";

import { useEffect, useState } from "react";
import { requestJson } from "@/lib/api/client";
import { withTimeout } from "@/lib/async/timeout";
import { authClient } from "@/lib/auth/client";
import { AUTH_REQUEST_TIMEOUT_MS } from "@/lib/auth/request-timeout";
import { replaceWithFreshPage } from "@/lib/navigation/full-page";

const SESSION_CHECK_ERROR =
  "Não foi possível verificar seu acesso agora. Recarregue a página em instantes.";

type PendingInvitation = {
  id: string;
};

/**
 * Primeiro acesso: confere a sessão, procura um convite pendente para o
 * e-mail do usuário e permite aceitá-lo ou criar uma nova ala.
 */
export function useOnboarding() {
  const [checking, setChecking] = useState(true);
  const [invitationId, setInvitationId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    /** `null` quando o serviço de autenticação falha ou não responde. */
    async function readSession() {
      try {
        const session = await withTimeout(authClient.getSession(), AUTH_REQUEST_TIMEOUT_MS);

        return session.error ? null : session;
      } catch {
        return null;
      }
    }

    async function loadInvitation() {
      const session = await readSession();

      // Falha do serviço de autenticação não significa sessão ausente:
      // mostra o erro em vez de mandar o usuário de volta ao login.
      if (!session) {
        if (active) {
          setError(SESSION_CHECK_ERROR);
          setChecking(false);
        }

        return;
      }

      if (!session.data?.user) {
        replaceWithFreshPage("/auth/sign-in");
        return;
      }

      const result = await requestJson<{ invitations: PendingInvitation[] }>("/api/invitations", {
        fallbackError: "Não foi possível verificar convites.",
      });

      if (active) {
        setInvitationId(result.ok ? (result.data.invitations?.[0]?.id ?? "") : "");
        setChecking(false);
      }
    }

    void loadInvitation();

    return () => {
      active = false;
    };
  }, []);

  async function createWard(name: string) {
    setPending(true);
    setError("");

    const result = await requestJson("/api/wards", {
      method: "POST",
      body: { name },
      fallbackError: "Não foi possível criar a ala. Tente novamente.",
    });

    if (result.ok) {
      replaceWithFreshPage("/");
      return;
    }

    if (result.status === 401) {
      replaceWithFreshPage("/auth/sign-in");
      return;
    }

    setError(result.error);
    setPending(false);
  }

  async function acceptInvitation() {
    setPending(true);
    setError("");

    const result = await requestJson("/api/invitations", {
      method: "PATCH",
      body: { invitationId },
      fallbackError: "Não foi possível aceitar o convite.",
    });

    if (result.ok) {
      replaceWithFreshPage("/");
      return;
    }

    setError(result.error);
    setPending(false);
  }

  return { checking, invitationId, pending, error, createWard, acceptInvitation };
}
