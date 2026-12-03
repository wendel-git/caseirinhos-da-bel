# Caseirinhos da Bel

App simples, feito para qualquer pessoa operar, que **precifica bolos, cucas e doces**, monta um **cardápio online** para os clientes e mostra a **curva ABC** do negócio: produtos mais vendidos, insumos mais usados e maiores desperdícios.

**No ar:** https://caseirinhos-da-bel.vercel.app · **Cardápio para clientes:** https://caseirinhos-da-bel.vercel.app/?vitrine

## Como o preço é calculado

1. **Insumos**: custo de cada ingrediente da receita (preço pago ÷ quantidade da embalagem × quantidade usada).
2. **+30% de custos fixos** (energia, gás e materiais de limpeza) = subtotal.
3. **+100% de mão de obra** sobre o subtotal, ou seja, o preço da receita é o dobro do subtotal.
4. **Preço por fatia ou unidade** = preço da receita ÷ rendimento.

Exemplo: brigadeiro com R$ 11,52 de insumos → R$ 14,97 com custos fixos → **R$ 29,95 a receita** → R$ 1,20 cada (rende 25).
Os dois percentuais podem ser mudados na aba **Ajustes**.

## Telas

- **Início**: resumo de 30 dias (vendas, custo de produção, desperdício) e últimos lançamentos.
- **Insumos**: ingredientes com o preço da embalagem e o custo por kg, litro ou unidade.
- **Produtos**: ficha técnica, foto e preço sugerido de cada receita.
- **Produção e vendas**: registra produções, vendas (com preço sugerido) e perdas de produto ou insumo.
- **Curva ABC**: três visões com filtro de período, gráfico e tabela (A ≈ 80% do valor, B ≈ 15%, C ≈ 5%).
- **Cardápio**: vitrine pública com logo, fotos, preços e botões de WhatsApp e Instagram; dá para imprimir.

## Tecnologias

- HTML, CSS e JavaScript puro, sem build.
- [Supabase](https://supabase.com): banco Postgres com RLS, login por e-mail e senha, armazenamento das fotos e uma função pública (`portfolio()`) que mostra só nome, foto e preço do cardápio, nunca os custos.
- [Vercel](https://vercel.com): hospedagem do site.

## Como rodar

```powershell
python -m http.server 5179 -d app
```

Abra http://localhost:5179. Com o `app/config.js` vazio, o app roda em **modo demonstração**, com dados de exemplo salvos só no navegador.

Para usar com banco próprio:

1. Crie um projeto no Supabase e rode `supabase/schema.sql` no SQL Editor.
2. Em *Authentication → Users*, crie o usuário que vai operar o app.
3. Preencha `app/config.js` com a URL do projeto e a chave **publishable** (nunca a `service_role`).

## Estrutura

```
app/
  index.html   página
  app.js       telas, cálculos e acesso ao banco
  styles.css   visual base
  marca.css    cores da marca (tiradas da logo)
  marca.js     cabeçalho do cardápio com logo, WhatsApp e Instagram
  config.js    URL do Supabase, chave publishable e contatos
supabase/
  schema.sql   tabelas, RLS, função do cardápio e bucket de fotos
```

## Infraestrutura atual

- Supabase: projeto `caseirinhos-da-bel` (organização NeuraLab, São Paulo).
- Vercel: projeto `caseirinhos-da-bel` (time NeuraLab), ligado a este repositório com a pasta `app` como raiz: todo push na `main` publica o site sozinho.
- A logo fica no armazenamento do Supabase (`fotos/marca/logo.jpg`).
