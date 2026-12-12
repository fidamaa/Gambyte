// Gambyte — Edge Function: apaga a conta de quem está logado.
//
// Corpo: { confirmar: "<e-mail da conta>" }. Segurança:
//  - só apaga a conta do próprio token (nunca a de outra pessoa);
//  - a pessoa digita o e-mail da conta para confirmar;
//  - precisa ter entrado nas últimas 24 horas (sessão esquecida aberta num
//    aparelho não basta para apagar);
//  - com o Pro renovando no cartão, pede para cancelar antes; se a
//    assinatura já estava cancelada, encerra ela no Stripe na hora;
//  - o e-mail fica 7 dias sem poder criar conta nova (migração 0006).
// Apaga: as fotos autorizadas para treino, a conta, o perfil, as partidas
// guardadas e o histórico de pagamentos (on delete cascade). Os feedbacks ficam, sem ligação com a conta.
import { admin, json, preflight, stripe, usuario } from "../_stripe/comum.ts";

const ATIVAS = ["active", "trialing", "past_due"];
const DIA = 24 * 60 * 60 * 1000;

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const user = await usuario(req);
    if (!user || !user.email) return json({ error: "Entre na sua conta." }, 401);

    let confirmar = "";
    try { confirmar = String((await req.json())?.confirmar ?? ""); } catch { /* sem corpo */ }
    if (confirmar.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
      return json({ error: "Esse não é o e-mail desta conta." }, 400);
    }

    const entrou = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : 0;
    if (!entrou || Date.now() - entrou > DIA) {
      return json({ error: "Por segurança, saia da conta, entre de novo e depois apague.", codigo: "entrar_de_novo" }, 403);
    }

    const { data: perfil } = await admin.from("profiles")
      .select("stripe_subscription_id, stripe_status, cancelado_em").eq("id", user.id).maybeSingle();
    if (perfil?.stripe_subscription_id && ATIVAS.includes(perfil.stripe_status ?? "")) {
      if (!perfil.cancelado_em) {
        return json({ error: "Seu Pro ainda renova no cartão. Cancele a assinatura em \"Seu plano\" antes de apagar a conta.", codigo: "cancelar_pro" }, 409);
      }
      // Já cancelada para o fim do mês: encerra agora, para não sobrar nada no Stripe.
      try { await stripe.subscriptions.cancel(perfil.stripe_subscription_id); }
      catch (err) { console.warn("[apagar-conta] não consegui encerrar a assinatura:", err); }
    }

    // Fotos autorizadas para treino (uma pasta por conta). Se falhar, a conta
    // não é apagada: sem ela, ninguém acharia mais as fotos.
    const fotos = admin.storage.from("fotos-treino");
    for (;;) {
      const { data, error } = await fotos.list(user.id, { limit: 100 });
      if (error) throw error;
      if (!data?.length) break;
      const { data: fora, error: errFotos } = await fotos.remove(data.map((f) => `${user.id}/${f.name}`));
      if (errFotos) throw errFotos;
      if (!fora?.length) throw new Error("as fotos não saíram do armazenamento");
    }

    const { error: errRegistro } = await admin.rpc("registrar_conta_apagada", { p_email: user.email });
    if (errRegistro) throw errRegistro;
    await admin.from("feedback").update({ uid: null }).eq("uid", user.id);

    const { error: errApagar } = await admin.auth.admin.deleteUser(user.id);
    if (errApagar) throw errApagar;
    return json({ ok: true });
  } catch (err) {
    console.error("[apagar-conta] Erro:", err);
    return json({ error: "Não consegui apagar a conta agora. Tente de novo em instantes." }, 500);
  }
});
