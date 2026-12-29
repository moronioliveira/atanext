"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { withTimeout } from "@/lib/async/timeout";
import { authClient } from "@/lib/auth/client";
import { AUTH_REQUEST_TIMEOUT_MS } from "@/lib/auth/request-timeout";
import { getPasswordRecoveryErrorMessage, getThrownPasswordRecoveryErrorMessage } from "../errors";
import styles from "./AuthForm.module.css";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setSent(false);

    try {
      const result = await withTimeout(
        authClient.requestPasswordReset({
          email,
          redirectTo: `${window.location.origin}/auth/reset-password`,
        }),
        AUTH_REQUEST_TIMEOUT_MS,
      );

      if (result.error) {
        setError(getPasswordRecoveryErrorMessage(result.error));
        return;
      }

      setSent(true);
    } catch (error) {
      setError(getThrownPasswordRecoveryErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Recuperação de acesso"
      title="Redefinir senha"
      description="Informe o e-mail da conta. Se houver uma conta associada, enviaremos um link para criar uma nova senha."
      footer={
        <>
          Lembrou da senha? <Link href="/auth/sign-in">Voltar para entrar</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={submit}>
        <TextField
          label="E-mail"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {error && <Alert tone="error">{error}</Alert>}
        {sent && (
          <Alert tone="success">
            Se houver uma conta com esse e-mail, enviaremos as instruções de recuperação. Confira
            também a caixa de spam.
          </Alert>
        )}
        <Button type="submit" fullWidth loading={pending}>
          Enviar link de recuperação
        </Button>
      </form>
    </AuthLayout>
  );
}
