-- =====================================================================
-- Caseirinhos da Bel — schema do banco (Supabase / Postgres)
-- Precificação: preço = (insumos + 30% custos fixos) × 2 (mão de obra 100%)
-- =====================================================================

-- Configurações (uma linha só) -------------------------------------------
create table if not exists public.configuracoes (
  id               int primary key default 1 check (id = 1),
  pct_custos_fixos numeric(6,2) not null default 30,   -- energia, gás, limpeza
  pct_mao_obra     numeric(6,2) not null default 100,  -- sobre (insumos + custos fixos)
  updated_at       timestamptz not null default now()
);
insert into public.configuracoes (id) values (1) on conflict do nothing;

-- Insumos ---------------------------------------------------------------
create table if not exists public.insumos (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null,
  unidade         text not null check (unidade in ('g','ml','un')),
  qtd_embalagem   numeric(12,3) not null check (qtd_embalagem > 0),
  preco_embalagem numeric(12,2) not null check (preco_embalagem >= 0),
  created_at      timestamptz not null default now()
);

-- Produtos (bolos, cucas, doces) ----------------------------------------
create table if not exists public.produtos (
  id           uuid primary key default gen_random_uuid(),
  nome         text not null,
  categoria    text not null default 'Bolo' check (categoria in ('Bolo','Cuca','Doce','Outro')),
  descricao    text,
  rendimento   numeric(10,2) not null default 1 check (rendimento > 0), -- unidades/fatias por receita
  unidade_venda text not null default 'unidade',
  foto_url     text,
  no_portfolio boolean not null default true,
  created_at   timestamptz not null default now()
);

-- Ficha técnica: insumos de cada receita ---------------------------------
create table if not exists public.receita_itens (
  id         uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos(id) on delete cascade,
  insumo_id  uuid not null references public.insumos(id) on delete restrict,
  quantidade numeric(12,3) not null check (quantidade > 0),
  created_at timestamptz not null default now()
);
create index if not exists receita_itens_produto_idx on public.receita_itens(produto_id);
create index if not exists receita_itens_insumo_idx  on public.receita_itens(insumo_id);

-- Produções (quantas receitas foram feitas) ------------------------------
create table if not exists public.producoes (
  id         uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos(id) on delete cascade,
  receitas   numeric(10,2) not null check (receitas > 0),
  custo      numeric(12,2) not null default 0,  -- custo dos insumos no dia
  data       date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists producoes_produto_idx on public.producoes(produto_id);

-- Vendas -----------------------------------------------------------------
create table if not exists public.vendas (
  id          uuid primary key default gen_random_uuid(),
  produto_id  uuid not null references public.produtos(id) on delete cascade,
  quantidade  numeric(10,2) not null check (quantidade > 0),
  valor_total numeric(12,2) not null check (valor_total >= 0),
  data        date not null default current_date,
  created_at  timestamptz not null default now()
);
create index if not exists vendas_produto_idx on public.vendas(produto_id);

-- Desperdícios -----------------------------------------------------------
create table if not exists public.desperdicios (
  id         uuid primary key default gen_random_uuid(),
  tipo       text not null check (tipo in ('produto','insumo')),
  produto_id uuid references public.produtos(id) on delete cascade,
  insumo_id  uuid references public.insumos(id) on delete cascade,
  quantidade numeric(12,3) not null check (quantidade > 0),
  valor      numeric(12,2) not null default 0,  -- custo perdido
  motivo     text,
  data       date not null default current_date,
  created_at timestamptz not null default now(),
  check ((tipo = 'produto' and produto_id is not null) or (tipo = 'insumo' and insumo_id is not null))
);
create index if not exists desperdicios_produto_idx on public.desperdicios(produto_id);
create index if not exists desperdicios_insumo_idx  on public.desperdicios(insumo_id);

-- Segurança (RLS): só quem fez login opera; o público só vê a vitrine ------
alter table public.configuracoes enable row level security;
alter table public.insumos       enable row level security;
alter table public.produtos      enable row level security;
alter table public.receita_itens enable row level security;
alter table public.producoes     enable row level security;
alter table public.vendas        enable row level security;
alter table public.desperdicios  enable row level security;

do $$
declare t text;
begin
  foreach t in array array['configuracoes','insumos','produtos','receita_itens','producoes','vendas','desperdicios'] loop
    execute format('drop policy if exists "equipe opera" on public.%I', t);
    execute format('create policy "equipe opera" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Vitrine pública: devolve só nome, foto e preço (sem custos) -------------
create or replace function public.portfolio()
returns table (id uuid, nome text, categoria text, descricao text, foto_url text,
               unidade_venda text, preco_unidade numeric)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.categoria, p.descricao, p.foto_url, p.unidade_venda,
         round(coalesce(sum(ri.quantidade * i.preco_embalagem / i.qtd_embalagem), 0)
               * (1 + c.pct_custos_fixos/100) * (1 + c.pct_mao_obra/100) / p.rendimento, 2)
  from produtos p
  cross join configuracoes c
  left join receita_itens ri on ri.produto_id = p.id
  left join insumos i on i.id = ri.insumo_id
  where p.no_portfolio
  group by p.id, c.pct_custos_fixos, c.pct_mao_obra
  order by p.categoria, p.nome;
$$;
revoke all on function public.portfolio() from public;
grant execute on function public.portfolio() to anon, authenticated;

-- Fotos: bucket público -------------------------------------------------
insert into storage.buckets (id, name, public) values ('fotos','fotos', true)
on conflict (id) do nothing;
drop policy if exists "equipe envia fotos" on storage.objects;
create policy "equipe envia fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos');
drop policy if exists "equipe troca fotos" on storage.objects;
create policy "equipe troca fotos" on storage.objects for update to authenticated
  using (bucket_id = 'fotos');
drop policy if exists "equipe apaga fotos" on storage.objects;
create policy "equipe apaga fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos');
