// Decide o Pro a partir do estado da assinatura no Stripe. Sem rede nem banco,
// para dar para testar: tools/testes-banco/plano.test.mjs.

export const ATIVAS = ["active", "trialing", "past_due"];
// Cobrança da renovação falhou: dias de Pro, contados da renovação, para trocar o cartão.
const DIAS_PARA_PAGAR = 7;

export interface Assinatura { status: string; inicio: number | null; fim: number | null }   // datas em ms
export interface Perfil { premium: boolean; proximo_vencimento: string | null }

export function decidir(perfil: Perfil, sub: Assinatura, agora: number): Record<string, unknown> {
  let atual = perfil.proximo_vencimento ? new Date(perfil.proximo_vencimento).getTime() : 0;
  let vence = sub.fim;
  // Ao renovar, o Stripe avança o período ANTES de cobrar. Se a cobrança falha,
  // o mês novo não foi pago: vale só o prazo para trocar o cartão.
  if (sub.status === "past_due" && sub.fim && sub.inicio) {
    vence = Math.min(sub.fim, sub.inicio + DIAS_PARA_PAGAR * 86_400_000);
    if (atual === sub.fim) atual = vence;   // a data guardada era a desse mês não pago
  }
  if (ATIVAS.includes(sub.status) && vence && vence > agora) {
    // Se a pessoa já tinha acesso até mais tarde por outro caminho, mantém a data maior.
    const mudanca: Record<string, unknown> = { premium: true, proximo_vencimento: new Date(Math.max(vence, atual)).toISOString() };
    if (!perfil.premium) mudanca.premium_ativado_em = new Date(agora).toISOString();
    return mudanca;
  }
  // Sem assinatura paga e sem outro período em aberto: volta ao grátis.
  return atual <= agora + 60_000 ? { premium: false } : {};
}
