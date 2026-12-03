/* Caseirinhos da Bel — precificação, cardápio e curva ABC
   X = insumos + 30% (energia, gás e limpeza); mão de obra = 100% de X; preço final = X + mão de obra */

const CFG = window.CDB_CONFIG || {};
const MODO = CFG.supabaseUrl && CFG.supabaseKey && window.supabase ? "nuvem" : "demo";
const sb = MODO === "nuvem" ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey) : null;
const TABELAS = ["insumos", "produtos", "receita_itens", "producoes", "vendas", "desperdicios"];
const UNIDADES = { g: "gramas (g)", ml: "mililitros (ml)", un: "unidades" };
const CATEGORIAS = ["Bolo", "Cuca", "Doce", "Outro"];

const S = { insumos: [], produtos: [], receita_itens: [], producoes: [], vendas: [], desperdicios: [],
            config: { pct_custos_fixos: 30, pct_mao_obra: 100 } };
let abaAtual = "inicio";
let abcVisao = "vendas";
let abcPeriodo = "90";

/* ---------------- utilidades ---------------- */
const $ = (s, el = document) => el.querySelector(s);
const brl = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num = (v, d = 2) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: d });
const pct = v => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
const dataLocal = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const hoje = () => dataLocal(new Date());
const dataBR = d => d ? d.split("-").reverse().join("/") : "";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function lerNum(v) {
  let s = String(v ?? "").trim().replace(/\s|R\$/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return Number(s) || 0;
}
const lerNumSimples = lerNum;
const porId = (t, id) => S[t].find(r => r.id === id);

function aviso(msg, erro = false) {
  const el = $("#aviso");
  el.textContent = msg;
  el.className = "aviso mostra" + (erro ? " erro" : "");
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => el.className = "aviso", 3200);
}

function redimensionar(file, max, qualidade, comoBlob) {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => {
      const esc = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      if (comoBlob) c.toBlob(ok, "image/jpeg", qualidade); else ok(c.toDataURL("image/jpeg", qualidade));
    };
    img.onerror = () => falha(new Error("Não consegui abrir essa imagem."));
    img.src = URL.createObjectURL(file);
  });
}

/* ---------------- banco: demonstração (navegador) ---------------- */
const demo = {
  ler(t) { return JSON.parse(localStorage.getItem("cdb_" + t) || "[]"); },
  gravar(t, v) { localStorage.setItem("cdb_" + t, JSON.stringify(v)); },
  async listar(t) { return this.ler(t); },
  async inserir(t, linha) {
    const r = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...linha };
    this.gravar(t, [...this.ler(t), r]); return r;
  },
  async inserirVarios(t, linhas) { for (const l of linhas) await this.inserir(t, l); },
  async atualizar(t, id, mud) {
    const a = this.ler(t).map(r => r.id === id ? { ...r, ...mud } : r);
    this.gravar(t, a); return a.find(r => r.id === id);
  },
  async apagar(t, id) { this.gravar(t, this.ler(t).filter(r => r.id !== id)); },
  async apagarOnde(t, col, val) { this.gravar(t, this.ler(t).filter(r => r[col] !== val)); },
  async lerConfig() { return JSON.parse(localStorage.getItem("cdb_config") || "null") || { pct_custos_fixos: 30, pct_mao_obra: 100 }; },
  async gravarConfig(c) { localStorage.setItem("cdb_config", JSON.stringify(c)); },
  async enviarFoto(file) { return redimensionar(file, 520, 0.78, false); },
  async portfolio() { return portfolioLocal(); }
};

/* ---------------- banco: Supabase (nuvem) ---------------- */
function ok({ data, error }) { if (error) throw error; return data; }
const nuvem = {
  async listar(t) { return ok(await sb.from(t).select("*").order("created_at")); },
  async inserir(t, linha) { return ok(await sb.from(t).insert(linha).select().single()); },
  async inserirVarios(t, linhas) { if (linhas.length) ok(await sb.from(t).insert(linhas)); },
  async atualizar(t, id, mud) { return ok(await sb.from(t).update(mud).eq("id", id).select().single()); },
  async apagar(t, id) { ok(await sb.from(t).delete().eq("id", id)); },
  async apagarOnde(t, col, val) { ok(await sb.from(t).delete().eq(col, val)); },
  async lerConfig() { return ok(await sb.from("configuracoes").select("*").eq("id", 1).single()); },
  async gravarConfig(c) { ok(await sb.from("configuracoes").update({ ...c, updated_at: new Date().toISOString() }).eq("id", 1)); },
  async enviarFoto(file) {
    const blob = await redimensionar(file, 1200, 0.85, true);
    const caminho = `${crypto.randomUUID()}.jpg`;
    ok(await sb.storage.from("fotos").upload(caminho, blob, { contentType: "image/jpeg" }));
    return sb.storage.from("fotos").getPublicUrl(caminho).data.publicUrl;
  },
  async portfolio() { return ok(await sb.rpc("portfolio")); }
};
const DB = MODO === "nuvem" ? nuvem : demo;

async function carregarTudo() {
  const [cfg, ...dados] = await Promise.all([DB.lerConfig(), ...TABELAS.map(t => DB.listar(t))]);
  S.config = { pct_custos_fixos: Number(cfg.pct_custos_fixos), pct_mao_obra: Number(cfg.pct_mao_obra) };
  TABELAS.forEach((t, i) => S[t] = dados[i]);
}

/* ---------------- cálculos de preço ---------------- */
const custoUnitario = i => Number(i.preco_embalagem) / Number(i.qtd_embalagem);
const itensDe = produtoId => S.receita_itens.filter(r => r.produto_id === produtoId);

function precoDe(p) {
  const insumos = itensDe(p.id).reduce((s, r) => {
    const i = porId("insumos", r.insumo_id);
    return s + (i ? Number(r.quantidade) * custoUnitario(i) : 0);
  }, 0);
  const fixos = insumos * S.config.pct_custos_fixos / 100;
  const subtotal = insumos + fixos;
  const maoObra = subtotal * S.config.pct_mao_obra / 100;
  const total = subtotal + maoObra;
  const rend = Number(p.rendimento) || 1;
  return { insumos, fixos, subtotal, maoObra, total, unidade: total / rend,
           custoUnidade: subtotal / rend, rend };
}

function portfolioLocal() {
  return S.produtos.filter(p => p.no_portfolio).map(p => ({ ...p, preco_unidade: precoDe(p).unidade }))
    .sort((a, b) => (a.categoria + a.nome).localeCompare(b.categoria + b.nome));
}

/* ---------------- curva ABC ---------------- */
function dentroDoPeriodo(data) {
  if (abcPeriodo === "tudo") return true;
  const limite = new Date(); limite.setDate(limite.getDate() - Number(abcPeriodo));
  return new Date(data + "T12:00:00") >= limite;
}

function classificar(mapa) {
  const lista = [...mapa.values()].filter(x => x.valor > 0).sort((a, b) => b.valor - a.valor);
  const total = lista.reduce((s, x) => s + x.valor, 0);
  let acum = 0;
  lista.forEach((x, idx) => {
    const antes = acum;
    acum += x.valor;
    x.part = total ? x.valor / total * 100 : 0;
    x.acum = total ? acum / total * 100 : 0;
    const antesPct = total ? antes / total * 100 : 0;
    x.classe = idx === 0 || antesPct < 80 ? "A" : antesPct < 95 ? "B" : "C";
  });
  return { lista, total };
}

function dadosABC() {
  const mapa = new Map();
  const somar = (chave, nome, valor, qtd, unidade) => {
    const x = mapa.get(chave) || { nome, valor: 0, qtd: 0, unidade };
    x.valor += valor; x.qtd += qtd; mapa.set(chave, x);
  };
  if (abcVisao === "vendas") {
    S.vendas.filter(v => dentroDoPeriodo(v.data)).forEach(v => {
      const p = porId("produtos", v.produto_id); if (!p) return;
      somar(p.id, p.nome, Number(v.valor_total), Number(v.quantidade), p.unidade_venda || "un");
    });
  } else if (abcVisao === "insumos") {
    S.producoes.filter(x => dentroDoPeriodo(x.data)).forEach(pr => {
      itensDe(pr.produto_id).forEach(r => {
        const i = porId("insumos", r.insumo_id); if (!i) return;
        const q = Number(r.quantidade) * Number(pr.receitas);
        somar(i.id, i.nome, q * custoUnitario(i), q, i.unidade);
      });
    });
  } else {
    S.desperdicios.filter(d => dentroDoPeriodo(d.data)).forEach(d => {
      const item = d.tipo === "produto" ? porId("produtos", d.produto_id) : porId("insumos", d.insumo_id);
      if (!item) return;
      const un = d.tipo === "produto" ? (item.unidade_venda || "un") : item.unidade;
      somar(d.tipo + item.id, item.nome + (d.tipo === "insumo" ? " (insumo)" : ""), Number(d.valor), Number(d.quantidade), un);
    });
  }
  return classificar(mapa);
}

/* ---------------- telas ---------------- */
const telas = {
  inicio() {
    const ult30 = d => (Date.now() - new Date(d + "T12:00:00")) / 864e5 <= 30;
    const vendas30 = S.vendas.filter(v => ult30(v.data));
    const fat = vendas30.reduce((s, v) => s + Number(v.valor_total), 0);
    const perdas = S.desperdicios.filter(d => ult30(d.data)).reduce((s, d) => s + Number(d.valor), 0);
    const prod = S.producoes.filter(p => ult30(p.data)).reduce((s, p) => s + Number(p.custo), 0);
    const recentes = [
      ...S.vendas.map(v => ({ data: v.data, tipo: "Venda", nome: porId("produtos", v.produto_id)?.nome, valor: v.valor_total, q: v.quantidade })),
      ...S.producoes.map(v => ({ data: v.data, tipo: "Produção", nome: porId("produtos", v.produto_id)?.nome, valor: v.custo, q: v.receitas + " receita(s)" })),
      ...S.desperdicios.map(v => ({ data: v.data, tipo: "Perda", nome: (v.tipo === "produto" ? porId("produtos", v.produto_id) : porId("insumos", v.insumo_id))?.nome, valor: v.valor, q: v.quantidade }))
    ].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 8);
    return `
      <div class="cabeca"><div><h2>Olá, Bel!</h2><span class="sub">Resumo dos últimos 30 dias</span></div>
        <div class="acoes">
          <button class="btn" data-acao="nova-venda">Registrar venda</button>
          <button class="btn fantasma" data-acao="nova-producao">Registrar produção</button>
          <button class="btn fantasma" data-acao="nova-perda">Registrar perda</button>
        </div></div>
      <div class="kpis">
        <div class="kpi"><small>Vendas</small><b>${brl(fat)}</b><small>${vendas30.length} registro(s)</small></div>
        <div class="kpi"><small>Custo de produção</small><b>${brl(prod)}</b><small>insumos usados</small></div>
        <div class="kpi"><small>Desperdício</small><b>${brl(perdas)}</b><small>${fat ? pct(perdas / fat * 100) + " das vendas" : "—"}</small></div>
        <div class="kpi"><small>Produtos</small><b>${S.produtos.length}</b><small>${S.insumos.length} insumos cadastrados</small></div>
      </div>
      <div class="cartao"><h3>Como o preço é calculado</h3>
        ${formulaPreco()}</div>
      <div class="cartao"><h3>Últimos lançamentos</h3>
        ${recentes.length ? `<div class="tabela-rolagem"><table><thead><tr><th>Data</th><th>Tipo</th><th>Produto / insumo</th><th class="num">Qtd.</th><th class="num">Valor</th></tr></thead><tbody>
        ${recentes.map(r => `<tr><td>${dataBR(r.data)}</td><td><span class="etiqueta">${r.tipo}</span></td><td>${esc(r.nome || "—")}</td><td class="num">${esc(typeof r.q === "number" ? num(r.q) : r.q)}</td><td class="num">${brl(r.valor)}</td></tr>`).join("")}
        </tbody></table></div>` : `<p class="vazio">Nenhum lançamento ainda.</p>`}</div>`;
  },

  insumos() {
    const lista = [...S.insumos].sort((a, b) => a.nome.localeCompare(b.nome));
    return `
      <div class="cabeca"><div><h2>Insumos</h2><span class="sub">Ingredientes e embalagens com o preço que você paga</span></div>
        <button class="btn" data-acao="novo-insumo">+ Novo insumo</button></div>
      <div class="cartao tabela-rolagem">
        ${lista.length ? `<table><thead><tr><th>Insumo</th><th class="num">Embalagem</th><th class="num">Preço pago</th><th class="num">Custo por unidade</th><th></th></tr></thead><tbody>
        ${lista.map(i => `<tr><td>${esc(i.nome)}</td><td class="num">${num(i.qtd_embalagem, 3)} ${i.unidade}</td><td class="num">${brl(i.preco_embalagem)}</td>
          <td class="num">${brl(custoUnitario(i) * (i.unidade === "un" ? 1 : 1000))} / ${i.unidade === "un" ? "un" : i.unidade === "g" ? "kg" : "litro"}</td>
          <td class="num"><div class="acoes" style="justify-content:flex-end">
            <button class="btn fantasma peq" data-acao="editar-insumo" data-id="${i.id}">Editar</button>
            <button class="btn perigo peq" data-acao="apagar-insumo" data-id="${i.id}">Apagar</button></div></td></tr>`).join("")}
        </tbody></table>` : `<p class="vazio">Cadastre o primeiro insumo: farinha, açúcar, ovos…</p>`}
      </div>`;
  },

  produtos() {
    const lista = [...S.produtos].sort((a, b) => (a.categoria + a.nome).localeCompare(b.categoria + b.nome));
    return `
      <div class="cabeca"><div><h2>Produtos e preços</h2><span class="sub">Ficha técnica de cada receita com o preço sugerido</span></div>
        <button class="btn" data-acao="novo-produto">+ Novo produto</button></div>
      ${lista.length ? `<div class="grade">${lista.map(p => {
        const c = precoDe(p);
        return `<article class="cartao produto">
          <div class="foto" style="${p.foto_url ? `background-image:url('${esc(p.foto_url)}')` : ""}">${p.foto_url ? "" : esc(p.categoria)}</div>
          <div class="corpo">
            <div><span class="etiqueta">${esc(p.categoria)}</span></div>
            <h3>${esc(p.nome)}</h3>
            <div class="preco">
              <span>Insumos</span><span>${brl(c.insumos)}</span>
              <span>+ ${num(S.config.pct_custos_fixos)}% energia, gás e limpeza</span><span>${brl(c.fixos)}</span>
              <span><b>= X</b></span><span><b>${brl(c.subtotal)}</b></span>
              <span>+ mão de obra (${num(S.config.pct_mao_obra)}% de X)</span><span>${brl(c.maoObra)}</span>
              <span class="total">Receita inteira</span><span class="total">${brl(c.total)}</span>
              <span class="total">Por ${esc(p.unidade_venda)} (rende ${num(c.rend)})</span><span class="total">${brl(c.unidade)}</span>
            </div>
            ${itensDe(p.id).length ? "" : `<small style="color:var(--erro)">Sem ficha técnica: adicione os insumos.</small>`}
            <div class="acoes" style="margin-top:auto;padding-top:8px">
              <button class="btn fantasma peq" data-acao="editar-produto" data-id="${p.id}">Editar receita</button>
              <button class="btn perigo peq" data-acao="apagar-produto" data-id="${p.id}">Apagar</button>
            </div>
          </div></article>`;
      }).join("")}</div>` : `<div class="cartao"><p class="vazio">Nenhum produto. Cadastre os insumos primeiro e depois crie a receita.</p></div>`}`;
  },

  movimento() {
    const linhas = (t, cols) => [...S[t]].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 30);
    const nomeP = id => esc(porId("produtos", id)?.nome || "—");
    return `
      <div class="cabeca"><div><h2>Produção, vendas e perdas</h2><span class="sub">Esses registros alimentam a curva ABC</span></div>
        <div class="acoes">
          <button class="btn" data-acao="nova-venda">Registrar venda</button>
          <button class="btn fantasma" data-acao="nova-producao">Registrar produção</button>
          <button class="btn fantasma" data-acao="nova-perda">Registrar perda</button>
        </div></div>
      <div class="cartao tabela-rolagem"><h3>Vendas</h3>
        ${S.vendas.length ? `<table><thead><tr><th>Data</th><th>Produto</th><th class="num">Qtd.</th><th class="num">Valor</th><th></th></tr></thead><tbody>
        ${linhas("vendas").map(v => `<tr><td>${dataBR(v.data)}</td><td>${nomeP(v.produto_id)}</td><td class="num">${num(v.quantidade)}</td><td class="num">${brl(v.valor_total)}</td>
          <td class="num"><button class="btn perigo peq" data-acao="apagar-reg" data-tabela="vendas" data-id="${v.id}">Apagar</button></td></tr>`).join("")}</tbody></table>`
        : `<p class="vazio">Nenhuma venda registrada.</p>`}</div>
      <div class="cartao tabela-rolagem"><h3>Produções</h3>
        ${S.producoes.length ? `<table><thead><tr><th>Data</th><th>Produto</th><th class="num">Receitas</th><th class="num">Custo dos insumos</th><th></th></tr></thead><tbody>
        ${linhas("producoes").map(v => `<tr><td>${dataBR(v.data)}</td><td>${nomeP(v.produto_id)}</td><td class="num">${num(v.receitas)}</td><td class="num">${brl(v.custo)}</td>
          <td class="num"><button class="btn perigo peq" data-acao="apagar-reg" data-tabela="producoes" data-id="${v.id}">Apagar</button></td></tr>`).join("")}</tbody></table>`
        : `<p class="vazio">Nenhuma produção registrada.</p>`}</div>
      <div class="cartao tabela-rolagem"><h3>Perdas e desperdícios</h3>
        ${S.desperdicios.length ? `<table><thead><tr><th>Data</th><th>Item</th><th class="num">Qtd.</th><th class="num">Valor perdido</th><th>Motivo</th><th></th></tr></thead><tbody>
        ${linhas("desperdicios").map(d => {
          const it = d.tipo === "produto" ? porId("produtos", d.produto_id) : porId("insumos", d.insumo_id);
          return `<tr><td>${dataBR(d.data)}</td><td>${esc(it?.nome || "—")} <small>(${d.tipo})</small></td><td class="num">${num(d.quantidade, 3)} ${d.tipo === "insumo" ? esc(it?.unidade || "") : ""}</td><td class="num">${brl(d.valor)}</td><td>${esc(d.motivo || "")}</td>
          <td class="num"><button class="btn perigo peq" data-acao="apagar-reg" data-tabela="desperdicios" data-id="${d.id}">Apagar</button></td></tr>`;
        }).join("")}</tbody></table>` : `<p class="vazio">Nenhuma perda registrada.</p>`}</div>`;
  },

  abc() {
    const { lista, total } = dadosABC();
    const max = lista[0]?.valor || 1;
    const titulos = { vendas: "Produtos mais vendidos (por faturamento)", insumos: "Insumos mais usados (por custo consumido nas produções)", perdas: "Maiores desperdícios (por valor perdido)" };
    const cont = { A: 0, B: 0, C: 0 }, soma = { A: 0, B: 0, C: 0 };
    lista.forEach(x => { cont[x.classe]++; soma[x.classe] += x.valor; });
    return `
      <div class="cabeca"><div><h2>Curva ABC</h2><span class="sub">A = poucos itens que somam ~80% do valor · B = próximos 15% · C = o restante</span></div></div>
      <div class="filtros">
        <div class="seg" role="tablist">
          ${[["vendas", "Mais vendidos"], ["insumos", "Insumos mais usados"], ["perdas", "Desperdícios"]].map(([k, t]) => `<button data-acao="abc-visao" data-v="${k}" class="${abcVisao === k ? "ativa" : ""}">${t}</button>`).join("")}
        </div>
        <label style="margin:0;display:flex;gap:8px;align-items:center">Período
          <select data-acao="abc-periodo" style="width:auto;margin:0">
            ${[["30", "Últimos 30 dias"], ["90", "Últimos 90 dias"], ["365", "Último ano"], ["tudo", "Tudo"]].map(([k, t]) => `<option value="${k}" ${abcPeriodo === k ? "selected" : ""}>${t}</option>`).join("")}
          </select></label>
      </div>
      <div class="kpis">
        <div class="kpi"><small>Total no período</small><b>${brl(total)}</b><small>${lista.length} item(ns)</small></div>
        ${["A", "B", "C"].map(c => `<div class="kpi"><small><span class="cls cls-${c}">${c}</span> Classe ${c}</small><b>${cont[c]}</b><small>${brl(soma[c])} · ${pct(total ? soma[c] / total * 100 : 0)}</small></div>`).join("")}
      </div>
      <div class="cartao">
        <h3>${titulos[abcVisao]}</h3>
        ${lista.length ? `
          <div class="legenda" style="margin-top:8px">${["A", "B", "C"].map(c => `<span><span class="cls cls-${c}">${c}</span> Classe ${c}</span>`).join("")}</div>
          <div class="barras">${lista.slice(0, 15).map(x => `
            <div class="barra" title="${esc(x.nome)}: ${brl(x.valor)} · ${pct(x.part)} do total · acumulado ${pct(x.acum)} · classe ${x.classe}">
              <span class="nome">${esc(x.nome)}</span>
              <div class="trilho"><div class="preench cls-${x.classe}" style="width:${(x.valor / max * 100).toFixed(1)}%"></div></div>
              <span class="v">${brl(x.valor)}</span></div>`).join("")}
          </div>
          <div class="tabela-rolagem"><table><thead><tr><th>Classe</th><th>Item</th><th class="num">Quantidade</th><th class="num">Valor</th><th class="num">% do total</th><th class="num">% acumulado</th></tr></thead><tbody>
          ${lista.map(x => `<tr><td><span class="cls cls-${x.classe}">${x.classe}</span></td><td>${esc(x.nome)}</td><td class="num">${num(x.qtd, 2)} ${esc(x.unidade)}</td><td class="num">${brl(x.valor)}</td><td class="num">${pct(x.part)}</td><td class="num">${pct(x.acum)}</td></tr>`).join("")}
          </tbody></table></div>
          <p class="sub" style="margin-top:12px">${dicaABC()}</p>`
        : `<p class="vazio">Sem dados nesse período. Registre ${abcVisao === "vendas" ? "vendas" : abcVisao === "insumos" ? "produções" : "perdas"} na aba “Produção e vendas”.</p>`}
      </div>`;
  },

  async vitrine() {
    let itens = [];
    try { itens = await DB.portfolio(); } catch (e) { return `<div class="cartao"><p class="vazio">Não consegui carregar o cardápio: ${esc(e.message)}</p></div>`; }
    const logado = !!$("#abas:not([hidden])");
    const link = location.origin + location.pathname + "?vitrine";
    return `
      <div class="cabeca"><div><h2>Cardápio</h2><span class="sub">Bolos, cucas e doces feitos com carinho</span></div>
        ${logado ? `<div class="acoes">${MODO === "nuvem" ? `<button class="btn fantasma" data-acao="copiar-link" data-link="${esc(link)}">Copiar link para clientes</button>` : ""}
          <button class="btn fantasma" onclick="window.print()">Imprimir cardápio</button></div>` : ""}</div>
      ${CATEGORIAS.map(cat => {
        const doGrupo = itens.filter(p => p.categoria === cat);
        if (!doGrupo.length) return "";
        return `<h3 style="margin:18px 0 10px">${cat === "Doce" ? "Doces" : cat === "Outro" ? "Outros" : cat + "s"}</h3>
        <div class="grade">${doGrupo.map(p => `
          <article class="cartao produto">
            <div class="foto" style="${p.foto_url ? `background-image:url('${esc(p.foto_url)}')` : ""}">${p.foto_url ? "" : esc(p.nome)}</div>
            <div class="corpo"><h3>${esc(p.nome)}</h3>
              ${p.descricao ? `<span class="sub">${esc(p.descricao)}</span>` : ""}
              <span class="valor" style="margin-top:auto">${brl(p.preco_unidade)} <small>/ ${esc(p.unidade_venda)}</small></span>
            </div></article>`).join("")}</div>`;
      }).join("") || `<div class="cartao"><p class="vazio">Nenhum produto marcado para aparecer no cardápio.</p></div>`}`;
  },

  ajustes() {
    return `
      <div class="cabeca"><div><h2>Ajustes</h2><span class="sub">Percentuais usados em todos os preços</span></div></div>
      <div class="cartao"><form id="form-config">
        <div class="linha-form">
          <label>Custos fixos (energia, gás, limpeza) %<input name="pct_custos_fixos" inputmode="decimal" value="${num(S.config.pct_custos_fixos)}" required></label>
          <label>Mão de obra % (sobre X = insumos + custos fixos)<input name="pct_mao_obra" inputmode="decimal" value="${num(S.config.pct_mao_obra)}" required></label>
          <label><button class="btn" type="submit">Salvar</button></label>
        </div>
        <p class="sub">Exemplo com R$ 10,00 de insumos: X = 10 + ${num(S.config.pct_custos_fixos)}% = ${brl(10 * (1 + S.config.pct_custos_fixos / 100))};
          mão de obra = ${num(S.config.pct_mao_obra)}% de X = ${brl(10 * (1 + S.config.pct_custos_fixos / 100) * S.config.pct_mao_obra / 100)};
          preço final = X + mão de obra = <b>${brl(10 * (1 + S.config.pct_custos_fixos / 100) * (1 + S.config.pct_mao_obra / 100))}</b>.</p>
      </form></div>
      <div class="cartao"><h3>Onde os dados ficam</h3>
        ${MODO === "nuvem"
          ? `<p class="sub">Conectado ao Supabase: os dados ficam na nuvem e aparecem em qualquer aparelho com login.</p>`
          : `<p class="sub">Modo demonstração: os dados ficam só neste navegador. Para usar na nuvem, preencha o arquivo <code>config.js</code> com os dados do Supabase.</p>
             <div class="acoes"><button class="btn fantasma" data-acao="exportar">Baixar cópia dos dados</button>
             <button class="btn perigo" data-acao="zerar-demo">Apagar dados de exemplo</button></div>`}
      </div>`;
  }
};

function formulaPreco() {
  const c = S.config.pct_custos_fixos, m = S.config.pct_mao_obra;
  const fc = 1 + c / 100, fm = 1 + m / 100, k = fc * fm;
  const ex = 10, X = ex * fc, M = X * m / 100;
  return `
    <dl class="formula">
      <dt>1. Custo dos insumos</dt>
      <dd><var>I</var> = &Sigma; <var>q<sub>i</sub></var> &middot; <var>p<sub>i</sub></var> / <var>e<sub>i</sub></var></dd>
      <dd class="leg"><var>q<sub>i</sub></var> = quantidade usada do insumo <var>i</var>; <var>p<sub>i</sub></var> = preço da embalagem; <var>e<sub>i</sub></var> = conteúdo da embalagem</dd>
      <dt>2. Base com custos fixos (energia, gás e limpeza)</dt>
      <dd><var>X</var> = <var>I</var> &middot; (1 + <var>c</var>), &nbsp; com <var>c</var> = ${num(c)}%</dd>
      <dt>3. Mão de obra</dt>
      <dd><var>M</var> = <var>m</var> &middot; <var>X</var>, &nbsp; com <var>m</var> = ${num(m)}%</dd>
      <dt>4. Preço da receita</dt>
      <dd><var>P</var> = <var>X</var> + <var>M</var> = <var>I</var> &middot; (1 + <var>c</var>) &middot; (1 + <var>m</var>)</dd>
      <dt>5. Preço por unidade</dt>
      <dd><var>p</var> = <var>P</var> / <var>R</var>, &nbsp; onde <var>R</var> = rendimento da receita</dd>
    </dl>
    <p class="sub">Com os valores atuais: <b><var>P</var> = ${num(fc, 2)} &middot; ${num(fm, 2)} &middot; <var>I</var> = ${num(k, 3)} &middot; <var>I</var></b>.
    Exemplo: <var>I</var> = ${brl(ex)} &rArr; <var>X</var> = ${brl(X)} &rArr; <var>M</var> = ${brl(M)} &rArr; <var>P</var> = <b>${brl(X + M)}</b>.</p>`;
}

function dicaABC() {
  if (abcVisao === "vendas") return "Classe A: os campeões de venda. Nunca deixe faltar e capriche na divulgação. Classe C: avalie se vale manter no cardápio.";
  if (abcVisao === "insumos") return "Classe A: insumos que mais pesam no custo. Pesquise preço e compre em quantidade; um desconto aqui faz muita diferença.";
  return "Classe A: onde está a maior parte do dinheiro perdido. Ajuste a quantidade produzida ou a forma de armazenar esses itens.";
}

async function mostrar(aba) {
  abaAtual = aba;
  document.querySelectorAll("#abas button").forEach(b => b.classList.toggle("ativa", b.dataset.aba === aba));
  const html = await telas[aba]();
  $("#conteudo").innerHTML = html;
}

/* ---------------- janelas (formulários) ---------------- */
function abrirJanela(html, aoSalvar) {
  const dlg = $("#janela"), form = $("#janela-form");
  form.innerHTML = html;
  form.onsubmit = async ev => {
    ev.preventDefault();
    const btn = ev.submitter; if (btn) btn.disabled = true;
    try { await aoSalvar(new FormData(form), form); dlg.close(); await mostrar(abaAtual); }
    catch (e) { aviso(e.message || "Algo deu errado.", true); }
    finally { if (btn) btn.disabled = false; }
  };
  dlg.showModal();
}
const rodape = (txt = "Salvar") => `<div class="rodape-janela"><button type="button" class="btn fantasma" onclick="this.closest('dialog').close()">Cancelar</button><button class="btn" type="submit">${txt}</button></div>`;
const opcoesProdutos = (sel) => [...S.produtos].sort((a, b) => a.nome.localeCompare(b.nome)).map(p => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${esc(p.nome)}</option>`).join("");
const opcoesInsumos = (sel) => [...S.insumos].sort((a, b) => a.nome.localeCompare(b.nome)).map(i => `<option value="${i.id}" ${i.id === sel ? "selected" : ""}>${esc(i.nome)} (${i.unidade})</option>`).join("");

function janelaInsumo(i = {}) {
  abrirJanela(`
    <h2>${i.id ? "Editar insumo" : "Novo insumo"}</h2>
    <label>Nome<input name="nome" value="${esc(i.nome || "")}" required placeholder="Ex.: Farinha de trigo"></label>
    <div class="linha-form">
      <label>Medida<select name="unidade">${Object.entries(UNIDADES).map(([k, t]) => `<option value="${k}" ${i.unidade === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label>Quantidade na embalagem<input name="qtd_embalagem" inputmode="decimal" value="${i.qtd_embalagem ? num(i.qtd_embalagem, 3) : ""}" required placeholder="Ex.: 1000"></label>
      <label>Preço pago (R$)<input name="preco_embalagem" inputmode="decimal" value="${i.preco_embalagem != null ? num(i.preco_embalagem) : ""}" required placeholder="Ex.: 6,50"></label>
    </div>
    <p class="dica">Ex.: farinha de 1 kg = medida “gramas”, quantidade 1000. Dúzia de ovos = “unidades”, quantidade 12.</p>
    ${rodape()}`, async fd => {
      const dados = { nome: fd.get("nome").trim(), unidade: fd.get("unidade"),
        qtd_embalagem: lerNum(fd.get("qtd_embalagem")), preco_embalagem: lerNumSimples(fd.get("preco_embalagem")) };
      if (dados.qtd_embalagem <= 0) throw new Error("A quantidade da embalagem precisa ser maior que zero.");
      if (i.id) Object.assign(i, await DB.atualizar("insumos", i.id, dados));
      else S.insumos.push(await DB.inserir("insumos", dados));
      aviso("Insumo salvo.");
    });
}

function linhaItem(item = {}) {
  return `<div class="item">
    <label>Insumo<select name="insumo_id" required><option value="">Escolha…</option>${opcoesInsumos(item.insumo_id)}</select></label>
    <label>Quantidade<input name="quantidade" inputmode="decimal" value="${item.quantidade ? num(item.quantidade, 3) : ""}" required></label>
    <button type="button" class="btn perigo peq" data-acao="tirar-item" title="Tirar insumo" aria-label="Tirar insumo">×</button></div>`;
}

function janelaProduto(p = { categoria: "Bolo", rendimento: 1, unidade_venda: "fatia", no_portfolio: true }) {
  if (!S.insumos.length) { aviso("Cadastre os insumos antes de criar uma receita.", true); return; }
  const itens = p.id ? itensDe(p.id) : [];
  abrirJanela(`
    <h2>${p.id ? "Editar produto" : "Novo produto"}</h2>
    <div class="linha-form">
      <label>Nome<input name="nome" value="${esc(p.nome || "")}" required placeholder="Ex.: Bolo de cenoura"></label>
      <label>Categoria<select name="categoria">${CATEGORIAS.map(c => `<option ${p.categoria === c ? "selected" : ""}>${c}</option>`).join("")}</select></label>
    </div>
    <div class="linha-form">
      <label>A receita rende<input name="rendimento" inputmode="decimal" value="${num(p.rendimento)}" required></label>
      <label>Vendido por<select name="unidade_venda">${["fatia", "unidade", "inteiro", "kg", "cento"].map(u => `<option ${p.unidade_venda === u ? "selected" : ""}>${u}</option>`).join("")}</select></label>
    </div>
    <label>Descrição para o cardápio<textarea name="descricao" rows="2" placeholder="Ex.: Massa fofinha com cobertura de chocolate">${esc(p.descricao || "")}</textarea></label>
    <div class="linha-form">
      <label>Foto<input type="file" name="foto" accept="image/*"></label>
      <label class="check"><input type="checkbox" name="no_portfolio" ${p.no_portfolio ? "checked" : ""}> Mostrar no cardápio</label>
    </div>
    <h3 style="margin:8px 0 10px">Ficha técnica (insumos de UMA receita)</h3>
    <div class="itens-receita" id="itens">${(itens.length ? itens : [{}]).map(linhaItem).join("")}</div>
    <button type="button" class="btn fantasma peq" data-acao="mais-item">+ Adicionar insumo</button>
    <p class="dica" style="margin-top:12px">Use a mesma medida do insumo: gramas, ml ou unidades.</p>
    ${rodape()}`, async (fd, form) => {
      const ids = fd.getAll("insumo_id"), qts = fd.getAll("quantidade");
      const novos = ids.map((id, k) => ({ insumo_id: id, quantidade: lerNum(qts[k]) })).filter(x => x.insumo_id && x.quantidade > 0);
      const dados = { nome: fd.get("nome").trim(), categoria: fd.get("categoria"), rendimento: lerNumSimples(fd.get("rendimento")),
        unidade_venda: fd.get("unidade_venda"), descricao: fd.get("descricao").trim() || null, no_portfolio: !!fd.get("no_portfolio") };
      if (dados.rendimento <= 0) throw new Error("O rendimento precisa ser maior que zero.");
      const arq = form.foto.files[0];
      if (arq) dados.foto_url = await DB.enviarFoto(arq);
      let prod;
      if (p.id) { prod = await DB.atualizar("produtos", p.id, dados); Object.assign(p, prod); }
      else { prod = await DB.inserir("produtos", dados); S.produtos.push(prod); }
      await DB.apagarOnde("receita_itens", "produto_id", prod.id);
      await DB.inserirVarios("receita_itens", novos.map(n => ({ ...n, produto_id: prod.id })));
      S.receita_itens = await DB.listar("receita_itens");
      aviso("Produto salvo. Preço atualizado!");
    });
}

function janelaVenda() {
  if (!S.produtos.length) { aviso("Cadastre um produto primeiro.", true); return; }
  abrirJanela(`
    <h2>Registrar venda</h2>
    <label>Produto<select name="produto_id" id="v-prod">${opcoesProdutos()}</select></label>
    <div class="linha-form">
      <label>Quantidade vendida<input name="quantidade" id="v-qtd" inputmode="decimal" value="1" required></label>
      <label>Valor recebido (R$)<input name="valor_total" id="v-valor" inputmode="decimal" required></label>
      <label>Data<input type="date" name="data" value="${hoje()}" required></label>
    </div>
    <p class="dica" id="v-dica"></p>
    ${rodape()}`, async fd => {
      const dados = { produto_id: fd.get("produto_id"), quantidade: lerNumSimples(fd.get("quantidade")), valor_total: lerNumSimples(fd.get("valor_total")), data: fd.get("data") };
      if (dados.quantidade <= 0) throw new Error("Informe a quantidade.");
      S.vendas.push(await DB.inserir("vendas", dados));
      aviso("Venda registrada.");
    });
  const sugerir = () => {
    const p = porId("produtos", $("#v-prod").value); if (!p) return;
    const q = lerNumSimples($("#v-qtd").value), c = precoDe(p);
    $("#v-valor").value = (q * c.unidade).toFixed(2).replace(".", ",");
    $("#v-dica").textContent = `Preço sugerido: ${brl(c.unidade)} por ${p.unidade_venda}. Pode mudar o valor se deu desconto.`;
  };
  $("#v-prod").onchange = sugerir; $("#v-qtd").oninput = sugerir; sugerir();
}

function janelaProducao() {
  if (!S.produtos.length) { aviso("Cadastre um produto primeiro.", true); return; }
  abrirJanela(`
    <h2>Registrar produção</h2>
    <label>Produto<select name="produto_id" id="p-prod">${opcoesProdutos()}</select></label>
    <div class="linha-form">
      <label>Quantas receitas foram feitas<input name="receitas" id="p-qtd" inputmode="decimal" value="1" required></label>
      <label>Data<input type="date" name="data" value="${hoje()}" required></label>
    </div>
    <p class="dica" id="p-dica"></p>
    ${rodape()}`, async fd => {
      const p = porId("produtos", fd.get("produto_id")), r = lerNumSimples(fd.get("receitas"));
      if (r <= 0) throw new Error("Informe quantas receitas.");
      S.producoes.push(await DB.inserir("producoes", { produto_id: p.id, receitas: r, custo: +(r * precoDe(p).insumos).toFixed(2), data: fd.get("data") }));
      aviso("Produção registrada.");
    });
  const info = () => {
    const p = porId("produtos", $("#p-prod").value); if (!p) return;
    const r = lerNumSimples($("#p-qtd").value), c = precoDe(p);
    $("#p-dica").textContent = `Gasto de insumos: ${brl(r * c.insumos)} · rende ${num(r * c.rend)} ${p.unidade_venda}(s).`;
  };
  $("#p-prod").onchange = info; $("#p-qtd").oninput = info; info();
}

function janelaPerda() {
  if (!S.produtos.length && !S.insumos.length) { aviso("Cadastre insumos ou produtos primeiro.", true); return; }
  abrirJanela(`
    <h2>Registrar perda / desperdício</h2>
    <label>O que foi perdido<select name="tipo" id="d-tipo">
      <option value="produto">Produto pronto (sobrou, estragou, quebrou)</option>
      <option value="insumo">Insumo (venceu, estragou, derramou)</option></select></label>
    <label id="d-l-item">Item<select name="item" id="d-item"></select></label>
    <div class="linha-form">
      <label id="d-l-qtd">Quantidade<input name="quantidade" id="d-qtd" inputmode="decimal" value="1" required></label>
      <label>Data<input type="date" name="data" value="${hoje()}" required></label>
    </div>
    <label>Motivo<input name="motivo" placeholder="Ex.: passou da validade"></label>
    <p class="dica" id="d-dica"></p>
    ${rodape()}`, async fd => {
      const tipo = fd.get("tipo"), id = fd.get("item"), q = lerNumSimples(fd.get("quantidade"));
      if (!id) throw new Error("Escolha o item.");
      if (q <= 0) throw new Error("Informe a quantidade.");
      const dados = { tipo, quantidade: q, valor: +valorPerda(tipo, id, q).toFixed(2), motivo: fd.get("motivo").trim() || null, data: fd.get("data"),
        produto_id: tipo === "produto" ? id : null, insumo_id: tipo === "insumo" ? id : null };
      S.desperdicios.push(await DB.inserir("desperdicios", dados));
      aviso("Perda registrada.");
    });
  const atualizar = (trocouTipo) => {
    const tipo = $("#d-tipo").value;
    if (trocouTipo) $("#d-item").innerHTML = tipo === "produto" ? opcoesProdutos() : opcoesInsumos();
    const id = $("#d-item").value, q = lerNumSimples($("#d-qtd").value);
    const it = tipo === "produto" ? porId("produtos", id) : porId("insumos", id);
    $("#d-l-qtd").firstChild.textContent = it ? `Quantidade (${tipo === "produto" ? it.unidade_venda : it.unidade})` : "Quantidade";
    $("#d-dica").textContent = it ? `Valor perdido (custo): ${brl(valorPerda(tipo, id, q))}` : "";
  };
  $("#d-tipo").onchange = () => atualizar(true); $("#d-item").onchange = () => atualizar(); $("#d-qtd").oninput = () => atualizar();
  atualizar(true);
}

function valorPerda(tipo, id, q) {
  if (tipo === "produto") { const p = porId("produtos", id); return p ? q * precoDe(p).custoUnidade : 0; }
  const i = porId("insumos", id); return i ? q * custoUnitario(i) : 0;
}

/* ---------------- ações ---------------- */
document.addEventListener("click", async ev => {
  const aba = ev.target.closest("[data-aba]");
  if (aba) return mostrar(aba.dataset.aba);
  const el = ev.target.closest("[data-acao]"); if (!el || el.tagName === "SELECT") return;
  const id = el.dataset.id;
  try {
    switch (el.dataset.acao) {
      case "novo-insumo": return janelaInsumo();
      case "editar-insumo": return janelaInsumo(porId("insumos", id));
      case "apagar-insumo": {
        const usado = S.receita_itens.filter(r => r.insumo_id === id).map(r => porId("produtos", r.produto_id)?.nome);
        if (usado.length) return aviso(`Esse insumo está na receita de: ${[...new Set(usado)].join(", ")}. Tire de lá primeiro.`, true);
        if (!confirm("Apagar este insumo?")) return;
        await DB.apagarOnde("desperdicios", "insumo_id", id);
        await DB.apagar("insumos", id);
        S.insumos = S.insumos.filter(x => x.id !== id); S.desperdicios = S.desperdicios.filter(x => x.insumo_id !== id);
        aviso("Insumo apagado."); return mostrar(abaAtual);
      }
      case "novo-produto": return janelaProduto();
      case "editar-produto": return janelaProduto(porId("produtos", id));
      case "apagar-produto": {
        if (!confirm("Apagar este produto? As vendas, produções e perdas dele também serão apagadas.")) return;
        for (const t of ["receita_itens", "producoes", "vendas", "desperdicios"]) { await DB.apagarOnde(t, "produto_id", id); S[t] = S[t].filter(x => x.produto_id !== id); }
        await DB.apagar("produtos", id); S.produtos = S.produtos.filter(x => x.id !== id);
        aviso("Produto apagado."); return mostrar(abaAtual);
      }
      case "mais-item": return $("#itens").insertAdjacentHTML("beforeend", linhaItem());
      case "tirar-item": { const lin = el.closest(".item"); if ($("#itens").children.length > 1) lin.remove(); else lin.querySelectorAll("select,input").forEach(c => c.value = ""); return; }
      case "nova-venda": return janelaVenda();
      case "nova-producao": return janelaProducao();
      case "nova-perda": return janelaPerda();
      case "apagar-reg": {
        if (!confirm("Apagar este registro?")) return;
        const t = el.dataset.tabela; await DB.apagar(t, id); S[t] = S[t].filter(x => x.id !== id);
        aviso("Registro apagado."); return mostrar(abaAtual);
      }
      case "abc-visao": abcVisao = el.dataset.v; return mostrar("abc");
      case "copiar-link": await navigator.clipboard.writeText(el.dataset.link); return aviso("Link copiado! Envie para seus clientes.");
      case "exportar": {
        const blob = new Blob([JSON.stringify({ config: S.config, ...Object.fromEntries(TABELAS.map(t => [t, S[t]])) }, null, 2)], { type: "application/json" });
        const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `caseirinhos-${hoje()}.json` });
        a.click(); return;
      }
      case "zerar-demo": {
        if (!confirm("Apagar todos os dados deste navegador e começar do zero?")) return;
        TABELAS.forEach(t => localStorage.setItem("cdb_" + t, "[]")); localStorage.setItem("cdb_seed", "zerado");
        await carregarTudo(); aviso("Pronto, tudo limpo."); return mostrar("inicio");
      }
    }
  } catch (e) { aviso(e.message || "Algo deu errado.", true); }
});

document.addEventListener("change", ev => {
  if (ev.target.dataset.acao === "abc-periodo") { abcPeriodo = ev.target.value; mostrar("abc"); }
});

document.addEventListener("submit", async ev => {
  if (ev.target.id !== "form-config") return;
  ev.preventDefault();
  const fd = new FormData(ev.target);
  const c = { pct_custos_fixos: lerNumSimples(fd.get("pct_custos_fixos")), pct_mao_obra: lerNumSimples(fd.get("pct_mao_obra")) };
  try { await DB.gravarConfig(c); S.config = c; aviso("Percentuais salvos. Todos os preços foram recalculados."); mostrar("ajustes"); }
  catch (e) { aviso(e.message, true); }
});

/* ---------------- dados de exemplo (modo demonstração) ---------------- */
async function semearDemo() {
  if (localStorage.getItem("cdb_seed")) return;
  const ins = [["Farinha de trigo", "g", 1000, 6.5], ["Açúcar", "g", 1000, 5.2], ["Ovos", "un", 12, 11], ["Leite", "ml", 1000, 5.8],
    ["Manteiga", "g", 200, 9.9], ["Chocolate em pó 50%", "g", 200, 8.5], ["Fermento químico", "g", 100, 4.2], ["Banana", "un", 12, 7],
    ["Leite condensado", "g", 395, 7.5], ["Granulado", "g", 150, 5], ["Óleo", "ml", 900, 8], ["Canela", "g", 30, 4], ["Fubá", "g", 1000, 4.5]];
  const I = {};
  for (const [nome, unidade, q, p] of ins) I[nome] = (await demo.inserir("insumos", { nome, unidade, qtd_embalagem: q, preco_embalagem: p })).id;
  const prods = [
    ["Bolo de chocolate", "Bolo", 12, "fatia", "Massa fofinha de chocolate com cobertura cremosa.", { "Farinha de trigo": 300, "Açúcar": 250, "Ovos": 4, "Leite": 240, "Chocolate em pó 50%": 100, "Fermento químico": 15, "Óleo": 120 }],
    ["Cuca de banana", "Cuca", 10, "fatia", "Cuca alemã com banana e farofa de canela.", { "Farinha de trigo": 350, "Açúcar": 200, "Ovos": 3, "Leite": 200, "Manteiga": 100, "Banana": 6, "Fermento químico": 10, "Canela": 5 }],
    ["Brigadeiro", "Doce", 25, "unidade", "Brigadeiro tradicional enrolado no granulado.", { "Leite condensado": 395, "Chocolate em pó 50%": 30, "Manteiga": 15, "Granulado": 60 }],
    ["Bolo de fubá", "Bolo", 12, "fatia", "Bolo de fubá de vó, para o café da tarde.", { "Fubá": 200, "Farinha de trigo": 100, "Açúcar": 200, "Ovos": 3, "Leite": 240, "Óleo": 120, "Fermento químico": 10 }]
  ];
  const P = [];
  for (const [nome, categoria, rendimento, unidade_venda, descricao, rec] of prods) {
    const p = await demo.inserir("produtos", { nome, categoria, rendimento, unidade_venda, descricao, no_portfolio: true, foto_url: null });
    for (const [n, q] of Object.entries(rec)) await demo.inserir("receita_itens", { produto_id: p.id, insumo_id: I[n], quantidade: q });
    P.push(p);
  }
  await carregarTudo();
  const dia = n => { const d = new Date(); d.setDate(d.getDate() - n); return dataLocal(d); };
  const ritmo = [[0, 3, 7], [1, 5, 4], [2, 2, 18], [3, 9, 3]]; // [produto, a cada N dias, qtd vendida]
  for (let n = 0; n < 60; n++) for (const [k, cada, qtd] of ritmo) {
    if (n % cada) continue;
    const p = P[k], c = precoDe(p);
    await demo.inserir("producoes", { produto_id: p.id, receitas: 1, custo: +c.insumos.toFixed(2), data: dia(n) });
    await demo.inserir("vendas", { produto_id: p.id, quantidade: qtd, valor_total: +(qtd * c.unidade).toFixed(2), data: dia(n) });
  }
  await carregarTudo();
  const perdas = [["produto", P[0].id, 3, "Sobrou no fim do dia", 5], ["produto", P[1].id, 2, "Ressecou", 12], ["insumo", I["Leite"], 500, "Azedou", 20],
    ["insumo", I["Banana"], 4, "Passou do ponto", 8], ["produto", P[2].id, 6, "Derreteu na entrega", 30], ["insumo", I["Ovos"], 2, "Quebraram", 40]];
  for (const [tipo, id, q, motivo, d] of perdas)
    await demo.inserir("desperdicios", { tipo, produto_id: tipo === "produto" ? id : null, insumo_id: tipo === "insumo" ? id : null,
      quantidade: q, valor: +valorPerda(tipo, id, q).toFixed(2), motivo, data: dia(d) });
  localStorage.setItem("cdb_seed", "ok");
}

/* ---------------- login e início ---------------- */
function telaLogin(msg = "") {
  $("#abas").hidden = true; $("#sair").hidden = true;
  $("#conteudo").innerHTML = `
    <div class="cartao login"><h2>Entrar</h2><p class="sub">Use o e-mail e a senha cadastrados para a equipe.</p>
      ${msg ? `<p class="dica">${esc(msg)}</p>` : ""}
      <form id="form-login">
        <label>E-mail<input type="email" name="email" required autocomplete="username"></label>
        <label>Senha<input type="password" name="senha" required autocomplete="current-password"></label>
        <button class="btn" type="submit" style="width:100%">Entrar</button>
      </form>
      <p style="text-align:center;margin-top:14px"><a href="?vitrine">Ver cardápio</a></p></div>`;
  $("#form-login").onsubmit = async ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const { error } = await sb.auth.signInWithPassword({ email: fd.get("email"), password: fd.get("senha") });
    if (error) return aviso("E-mail ou senha incorretos.", true);
    iniciarApp();
  };
}

async function iniciarApp() {
  $("#abas").hidden = false; $("#sair").hidden = MODO !== "nuvem";
  $("#conteudo").innerHTML = `<p class="vazio">Carregando…</p>`;
  try {
    if (MODO === "demo") await semearDemo();
    await carregarTudo();
    mostrar(abaAtual);
  } catch (e) { $("#conteudo").innerHTML = `<div class="cartao"><p class="vazio">Erro ao carregar: ${esc(e.message)}</p></div>`; }
}

(async function () {
  $("#modo").textContent = MODO === "nuvem" ? "Dados na nuvem (Supabase)" : "Modo demonstração: dados só neste navegador";
  $("#sair").onclick = async () => { await sb.auth.signOut(); telaLogin(); };
  if (new URLSearchParams(location.search).has("vitrine")) {
    if (MODO === "demo") await carregarTudo();
    $("#conteudo").innerHTML = await telas.vitrine();
    return;
  }
  if (MODO === "nuvem") {
    const { data } = await sb.auth.getSession();
    if (!data.session) return telaLogin();
  }
  iniciarApp();
})();
