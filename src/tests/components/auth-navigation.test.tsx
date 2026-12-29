/**
 * Regressão: quando a sessão ou a ala mudam, a troca de tela precisa
 * recarregar a página. Com a navegação interna do Next.js, o estado antigo
 * ficava guardado e o usuário ficava preso na tela de login.
 */
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";
import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";
import { SignInForm } from "@/features/auth/components/SignInForm";
import { SignUpForm } from "@/features/auth/components/SignUpForm";
import { WardShell } from "@/features/ward/components/WardShell";
import { useOnboarding } from "@/features/ward/hooks/useOnboarding";
import { useWardAccountActions } from "@/features/ward/hooks/useWardAccountActions";

const mocks = vi.hoisted(() => ({
  replaceWithFreshPage: vi.fn(),
  requestJson: vi.fn(),
  signInEmail: vi.fn(),
  signUpEmail: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  signOut: vi.fn(),
  getSession: vi.fn(),
  searchParams: "",
}));

vi.mock("@/lib/navigation/full-page", () => ({
  replaceWithFreshPage: mocks.replaceWithFreshPage,
}));

vi.mock("@/lib/api/client", () => ({ requestJson: mocks.requestJson }));

vi.mock("@/lib/auth/client", () => ({
  authClient: {
    signIn: { email: mocks.signInEmail },
    signUp: { email: mocks.signUpEmail },
    requestPasswordReset: mocks.requestPasswordReset,
    resetPassword: mocks.resetPassword,
    signOut: mocks.signOut,
    getSession: mocks.getSession,
  },
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mocks.searchParams),
  usePathname: () => "/",
}));

const SESSION = { data: { user: { id: "user-1" } }, error: null };
const SUCCESS = { data: {}, error: null };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.searchParams = "";
});

describe("entrar e cadastrar", () => {
  async function fillCredentials() {
    const user = userEvent.setup();

    await user.type(screen.getByLabelText(/e-mail/i), "pessoa@example.test");
    await user.type(screen.getByLabelText(/senha/i), "senha-de-teste");

    return user;
  }

  it("recarrega o planejamento depois de entrar", async () => {
    mocks.signInEmail.mockResolvedValue(SUCCESS);
    render(<SignInForm />);

    const user = await fillCredentials();

    await user.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(mocks.replaceWithFreshPage).toHaveBeenCalledWith("/"));
  });

  it("libera o botão e não navega quando a senha está errada", async () => {
    mocks.signInEmail.mockRejectedValue(Object.assign(new Error("inválido"), { status: 401 }));
    render(<SignInForm />);

    const user = await fillCredentials();

    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Verifique o e-mail e a senha");
    expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
    expect(mocks.replaceWithFreshPage).not.toHaveBeenCalled();
  });

  it("recarrega o primeiro acesso depois de criar a conta", async () => {
    mocks.signUpEmail.mockResolvedValue(SUCCESS);
    mocks.getSession.mockResolvedValue(SESSION);
    render(<SignUpForm />);

    const user = await fillCredentials();

    await user.type(screen.getByLabelText(/seu nome/i), "Pessoa Teste");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    await waitFor(() => expect(mocks.replaceWithFreshPage).toHaveBeenCalledWith("/onboarding"));
  });

  it("solicita recuperação sem revelar se o e-mail está cadastrado", async () => {
    mocks.requestPasswordReset.mockResolvedValue(SUCCESS);
    render(<ForgotPasswordForm />);

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/e-mail/i), "pessoa@example.test");
    await user.click(screen.getByRole("button", { name: "Enviar link de recuperação" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se houver uma conta com esse e-mail",
    );
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith({
      email: "pessoa@example.test",
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
  });

  it("preserva o e-mail e mostra erro quando não consegue solicitar a recuperação", async () => {
    mocks.requestPasswordReset.mockResolvedValue({
      data: null,
      error: { status: 503 },
    });
    render(<ForgotPasswordForm />);

    const user = userEvent.setup();
    const email = screen.getByLabelText(/e-mail/i);
    await user.type(email, "pessoa@example.test");
    await user.click(screen.getByRole("button", { name: "Enviar link de recuperação" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível conectar à autenticação",
    );
    expect(email).toHaveValue("pessoa@example.test");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("redefine a senha usando o token e exige confirmação igual", async () => {
    mocks.searchParams = "token=token-de-teste";
    mocks.resetPassword.mockResolvedValue(SUCCESS);
    render(<ResetPasswordForm />);

    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Nova senha"), "senha-nova-segura");
    await user.type(screen.getByLabelText("Confirme a nova senha"), "senha-diferente");
    await user.click(screen.getByRole("button", { name: "Salvar nova senha" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("As senhas não coincidem.");
    expect(mocks.resetPassword).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Confirme a nova senha"));
    await user.type(screen.getByLabelText("Confirme a nova senha"), "senha-nova-segura");
    await user.click(screen.getByRole("button", { name: "Salvar nova senha" }));

    expect(await screen.findByRole("status")).toHaveTextContent("A senha foi alterada");
    expect(mocks.resetPassword).toHaveBeenCalledWith({
      newPassword: "senha-nova-segura",
      token: "token-de-teste",
    });
  });

  it("não tenta redefinir a senha sem token", () => {
    render(<ResetPasswordForm />);

    expect(screen.getByRole("alert")).toHaveTextContent("link de recuperação é inválido");
    expect(screen.getByRole("button", { name: "Salvar nova senha" })).toBeDisabled();
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });
});

describe("redirecionamentos da ala", () => {
  it.each([
    [401, "/auth/sign-in"],
    [404, "/onboarding"],
  ])("com a API respondendo %i, recarrega em %s", async (status, path) => {
    mocks.requestJson.mockResolvedValue({ ok: false, status, error: "erro" });

    render(<WardShell>conteúdo</WardShell>);

    await waitFor(() => expect(mocks.replaceWithFreshPage).toHaveBeenCalledWith(path));
  });
});

describe("sair da conta e da ala", () => {
  it("recarrega o login depois de sair", async () => {
    mocks.signOut.mockResolvedValue(SUCCESS);
    const { result } = renderHook(() => useWardAccountActions());

    await act(() => result.current.signOut());

    expect(mocks.replaceWithFreshPage).toHaveBeenCalledWith("/auth/sign-in");
  });

  it("avisa e libera o botão quando não consegue sair", async () => {
    mocks.signOut.mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useWardAccountActions());

    await act(() => result.current.signOut());

    expect(result.current.pending).toBe(false);
    expect(result.current.signOutError).toContain("Não foi possível sair");
    expect(mocks.replaceWithFreshPage).not.toHaveBeenCalled();
  });

  it("recarrega o primeiro acesso depois de sair da ala", async () => {
    mocks.requestJson.mockResolvedValue({ ok: true, data: {} });
    const { result } = renderHook(() => useWardAccountActions());

    await act(() => result.current.leaveWard());

    expect(mocks.replaceWithFreshPage).toHaveBeenCalledWith("/onboarding");
  });
});

describe("primeiro acesso", () => {
  it("recarrega o planejamento depois de criar a ala", async () => {
    mocks.getSession.mockResolvedValue(SESSION);
    mocks.requestJson.mockResolvedValue({ ok: true, data: { invitations: [] } });
    const { result } = renderHook(() => useOnboarding());

    await waitFor(() => expect(result.current.checking).toBe(false));
    await act(() => result.current.createWard("Ala de Teste"));

    expect(mocks.replaceWithFreshPage).toHaveBeenCalledWith("/");
  });

  it("não fica carregando quando a verificação de sessão falha", async () => {
    mocks.getSession.mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useOnboarding());

    await waitFor(() => expect(result.current.checking).toBe(false));

    expect(result.current.error).toContain("Não foi possível verificar");
    expect(mocks.replaceWithFreshPage).not.toHaveBeenCalled();
  });
});
