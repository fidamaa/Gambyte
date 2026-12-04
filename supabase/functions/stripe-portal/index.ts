// Gambyte — Edge Function: abre o portal do Stripe, onde a pessoa troca o
// cartão, vê as faturas ou cancela a assinatura do Pro.
// Corpo opcional { fluxo: "cancelar" | "cartao" } abre direto nessa tela;
// se o Stripe recusar o atalho, abre o portal normal.
import { admin, json, preflight, SITE, stripe, usuario } from "../_stripe/comum.ts";

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const user = await usuario(req);
    if (!user) return json({ error: "Entre na sua conta." }, 401);
    const { data: perfil } = await admin.from("profiles")
      .select("stripe_customer_id, stripe_subscription_id").eq("id", user.id).single();
    if (!perfil?.stripe_customer_id) return json({ error: "Esta conta não tem assinatura no cartão." }, 404);

    let fluxo = "";
    try { fluxo = String((await req.json())?.fluxo ?? ""); } catch { /* sem corpo */ }

    const base = {
      customer: perfil.stripe_customer_id,
      return_url: `${SITE}/gambyte-login.html#plano`,
      locale: "pt-BR" as const,
    };
    // deno-lint-ignore no-explicit-any
    let flow_data: any = null;
    if (fluxo === "cancelar" && perfil.stripe_subscription_id) {
      flow_data = {
        type: "subscription_cancel",
        subscription_cancel: { subscription: perfil.stripe_subscription_id },
        after_completion: { type: "redirect", redirect: { return_url: `${SITE}/gambyte-login.html?plano=cancelado#plano` } },
      };
    } else if (fluxo === "cartao") {
      flow_data = {
        type: "payment_method_update",
        after_completion: { type: "redirect", redirect: { return_url: `${SITE}/gambyte-login.html?plano=cartao#plano` } },
      };
    }

    let sessao;
    if (flow_data) {
      try {
        sessao = await stripe.billingPortal.sessions.create({ ...base, flow_data });
      } catch (err) {
        console.warn("[stripe-portal] atalho recusado, abrindo o portal normal:", err);
      }
    }
    if (!sessao) sessao = await stripe.billingPortal.sessions.create(base);
    return json({ url: sessao.url });
  } catch (err) {
    console.error("[stripe-portal] Erro:", err);
    return json({ error: "Não consegui abrir o portal agora. Tente de novo em instantes." }, 500);
  }
});
