/**
 * Troca de tela com carregamento completo do navegador.
 *
 * Use sempre que a sessão ou a ala mudar (entrar, cadastrar, sair, criar,
 * aceitar ou deixar uma ala). Com `cacheComponents`, o `router.push` do
 * Next.js esconde a tela anterior em vez de descartá-la: ao voltar, ela
 * reaparece com o estado antigo ("não está logado", botão carregando), o que
 * prendia o usuário na tela de login. O carregamento completo descarta esse
 * estado. A entrada atual do histórico é substituída, então o botão "voltar"
 * não retorna para uma tela que já não vale.
 */
export function replaceWithFreshPage(path: string) {
  window.location.replace(path);
}
