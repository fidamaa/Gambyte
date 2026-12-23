// Gambyte — Edge Function: contas de demonstração, só para o desenvolvedor.
//
// Corpo: { acao: "listar" }, { acao: "criar", nome, dias }, { acao: "senha", id }
// ou { acao: "apagar", id }. A cada pedido confere, no banco, se quem está logado
// é desenvolvedor. Só mexe em conta que está em contas_demo (migração 0019).
// A senha é sorteada aqui, vai uma vez na resposta e não é gravada em texto.
import { admin, json, preflight, usuario } from "../_stripe/comum.ts";
import { apagarFotos } from "../_stripe/fotos.ts";

// Subdomínio do próprio site, sem caixa de correio: não é o e-mail de ninguém.
const DOMINIO = "demo.gambyte.com.br";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Sem letras e números que se confundem (i, l, o, 0, 1).
const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";
function sortear(n: number): string {
  let s = "";
  while (s.length < n) {
    const b = crypto.getRandomValues(new Uint8Array(1))[0];
    if (b < 248) s += LETRAS[b % 31];   // 248 = 8 × 31: todas com a mesma chance
  }
  return s;
}
const novaSenha = () => `${sortear(4)}-${sortear(4)}-${sortear(4)}`;

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const user = await usuario(req);
    if (!user) return json({ error: "Entre na sua conta." }, 401);
    const { data: dev, error: errDev } = await admin.from("desenvolvedores").select("uid").eq("uid", user.id).maybeSingle();
    if (errDev) throw errDev;
    if (!dev) return json({ error: "Sem permissão." }, 403);

    const corpo = await req.json().catch(() => null) as Record<string, unknown> | null;
    const acao = corpo?.acao;

    if (acao === "listar") {
      const { data, error } = await admin.rpc("demo_lista");
      if (error) throw error;
      return json({ contas: data });
    }

    if (acao === "criar") {
      const nome = String(corpo?.nome ?? "").trim().replace(/\s+/g, " ");
      const dias = Number(corpo?.dias);
      if (nome.length < 2 || nome.length > 40) return json({ error: "Escreva para quem é, com 2 a 40 letras." }, 400);
      if (!Number.isInteger(dias) || dias < 1 || dias > 365) return json({ error: "Escolha um prazo de 1 a 365 dias." }, 400);
      const curto = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24).replace(/^-+|-+$/g, "");
      const email = `${curto || "conta"}-${sortear(3)}@${DOMINIO}`, senha = novaSenha();
      const ate = new Date(Date.now() + dias * 86_400_000).toISOString();
      const { data, error } = await admin.auth.admin.createUser({
        email, password: senha, email_confirm: true, user_metadata: { name: nome }, app_metadata: { demo: true },
      });
      if (error) throw error;
      const { error: errMarca } = await admin.rpc("demo_registrar", { p_uid: data.user.id, p_ate: ate, p_dev: user.id });
      if (errMarca) {
        // Sem a marca não há trava: a conta não pode sobrar.
        const { error: errVolta } = await admin.auth.admin.deleteUser(data.user.id);
        if (errVolta) console.error("[contas-demo] sobrou uma conta sem marca:", data.user.id, errVolta);
        if (/demo_limite/.test(errMarca.message)) return json({ error: "Você já tem 30 contas de demonstração ativas. Apague uma para criar outra." }, 409);
        throw errMarca;
      }
      return json({ nome, email, senha, ate });
    }

    if (acao === "senha" || acao === "apagar") {
      const id = String(corpo?.id ?? "");
      const { data: conta, error } = UUID.test(id)
        ? await admin.from("contas_demo").select("uid").eq("uid", id).maybeSingle()
        : { data: null, error: null };
      if (error) throw error;
      if (!conta) return json({ error: "Essa não é uma conta de demonstração." }, 404);

      if (acao === "senha") {
        const senha = novaSenha();
        const { error: errSenha } = await admin.rpc("demo_senha", { p_uid: id, p_senha: senha });
        if (errSenha) throw errSenha;
        return json({ senha });
      }
      await apagarFotos(id);
      const { error: errFeedback } = await admin.from("feedback").update({ uid: null }).eq("uid", id);
      if (errFeedback) throw errFeedback;
      const { error: errApagar } = await admin.auth.admin.deleteUser(id);
      if (errApagar) throw errApagar;
      return json({ ok: true });
    }
    return json({ error: "Pedido inválido." }, 400);
  } catch (err) {
    console.error("[contas-demo] Erro:", err);
    return json({ error: "Não consegui agora. Tente de novo em instantes." }, 500);
  }
});
