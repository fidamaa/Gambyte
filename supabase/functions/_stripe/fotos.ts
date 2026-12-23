import { admin } from "./comum.ts";

// Apaga as fotos autorizadas para treino (uma pasta por conta). Se falhar, quem
// chamou não apaga a conta: sem ela, ninguém acharia mais as fotos.
export async function apagarFotos(uid: string) {
  const fotos = admin.storage.from("fotos-treino");
  for (;;) {
    const { data, error } = await fotos.list(uid, { limit: 100 });
    if (error) throw error;
    if (!data?.length) return;
    const { data: fora, error: errFotos } = await fotos.remove(data.map((f) => `${uid}/${f.name}`));
    if (errFotos) throw errFotos;
    if (!fora?.length) throw new Error("as fotos não saíram do armazenamento");
  }
}
