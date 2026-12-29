"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { withTimeout } from "@/lib/async/timeout";
import { authClient } from "@/lib/auth/client";
import { AUTH_REQUEST_TIMEOUT_MS } from "@/lib/auth/request-timeout";
import {
  getPasswordResetErrorMessage,
  getThrownPasswordResetErrorMessage,
  PASSWORD_MIN_LENGTH,
} from "../errors";
import styles from "./AuthForm.module.css";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [completed, setCompleted] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token) {
      setError("O link de recuperação é inválido ou está incompleto. Solicite um novo link.");
      return;
    }

    if (password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }

    setPending(true);
    setError("");

    try {
      const result = await withTimeout(
        authClient.resetPassword({ newPassword: password, token }),
        AUTH_REQUEST_TIMEOUT_MS,
      );

      if (result.error) {
        setError(getPasswordResetErrorMessage(result.error));
        return;
      }

      setCompleted(true);
    } catch (error) {
      setError(getThrownPasswordResetErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  if (completed) {
    return (
      <AuthLayout
        eyebrow="Recuperação de acesso"
        title="Senha atualizada"
        description="Sua senha foi redefinida. Entre com a nova senha para acessar sua conta."
      >
        <Alert tone="success">A senha foi alterada com sucesso.</Alert>
        <ButtonLink href="/auth/sign-in" fullWidth>
          Ir para o login
        </ButtonLink>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Recuperação de acesso"
      title="Crie uma nova senha"
      description="Escolha uma senha com pelo menos oito caracteres para voltar a acessar sua conta."
      footer={<Link href="/auth/sign-in">Voltar para entrar</Link>}
    >
      <form className={styles.form} onSubmit={submit}>
        {!token && (
          <Alert tone="error">
            O link de recuperação é inválido ou está incompleto. Solicite um novo link.
          </Alert>
        )}
        <TextField
          label="Nova senha"
          type="password"
          required
          minLength={PASSWORD_MIN_LENGTH}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <TextField
          label="Confirme a nova senha"
          type="password"
          required
          minLength={PASSWORD_MIN_LENGTH}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
        {error && <Alert tone="error">{error}</Alert>}
        <Button type="submit" fullWidth loading={pending} disabled={!token}>
          Salvar nova senha
        </Button>
      </form>
    </AuthLayout>
  );
}
