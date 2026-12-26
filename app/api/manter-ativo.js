// Consulta o banco uma vez por dia (agendada em vercel.json) para o Supabase gratuito não pausar por falta de uso.
// Usa a mesma função pública do cardápio e não devolve dados, só se deu certo.
globalThis.window = globalThis.window || {};
require("../config.js");
const { supabaseUrl, supabaseKey } = globalThis.window.CDB_CONFIG;

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const r = await fetch(`${supabaseUrl}/rest/v1/rpc/portfolio`, {
      method: "POST",
      headers: { apikey: supabaseKey, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
    await r.json();
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error("Banco fora do ar:", e.message);
    res.status(500).json({ ok: false });
  }
};
