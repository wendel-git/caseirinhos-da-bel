# Caseirinhos da Bel

App simples, feito para qualquer pessoa operar, que **precifica bolos, cucas e doces**, monta um **cardápio online** para os clientes e mostra a **curva ABC** do negócio: produtos mais vendidos, insumos mais usados e maiores desperdícios.

**No ar:** https://caseirinhos-da-bel.vercel.app · **Demonstração com dados de exemplo:** https://caseirinhos-da-bel.vercel.app/?demo · **Cardápio para clientes:** https://caseirinhos-da-bel.vercel.app/?vitrine

## Destaques

- **Bolo 3D interativo** (Three.js) na entrada, na tela inicial e no cardápio: gira sozinho, segue o mouse e dá para girar arrastando.
- **Cartões de produto que viram** para mostrar a conta do preço, passo a passo.
- **Simulador do preço**: arrastando, a pessoa vê como os insumos viram o preço final.
- Números que sobem ao abrir a tela, gráfico de vendas com valor de cada dia, cartões que inclinam em 3D e **confete de granulado** ao registrar uma venda.
- Funciona no computador (menu lateral) e no celular (menu embaixo). Respeita quem prefere menos animação no sistema.

## Como o preço é calculado

1. **Insumos**: custo de cada ingrediente da receita (preço pago ÷ quantidade da embalagem × quantidade usada).
2. **X** = insumos + 30% (energia, gás e materiais de limpeza).
3. **Mão de obra** = 100% de X.
4. **Preço final da receita** = X + mão de obra.
5. **Preço por fatia ou unidade** = preço final ÷ rendimento.

Exemplo: brigadeiro com R$ 11,52 de insumos → X = R$ 14,97 → mão de obra R$ 14,97 → **preço final R$ 29,95** → R$ 1,20 cada (rende 25).
Os dois percentuais podem ser mudados na aba **Ajustes**.

## Telas

- **Início**: saudação, atalhos “Vendi / Produzi / Perdi”, resumo de 30 dias, gráfico de vendas, campeão do mês, simulador do preço e últimos lançamentos.
- **Insumos**: ingredientes com o preço da embalagem e o custo por kg, litro ou unidade.
- **Produtos**: ficha técnica, foto e preço sugerido de cada receita, em cartões que viram para mostrar a conta.
- **Produção e vendas**: registra produções, vendas (com preço sugerido) e perdas de produto ou insumo.
- **Curva ABC**: três visões com filtro de período, gráfico e tabela (A ≈ 80% do valor, B ≈ 15%, C ≈ 5%).
- **Cardápio**: vitrine pública com logo, fotos, preços e botões de WhatsApp e Instagram; dá para imprimir.

## Tecnologias

- HTML, CSS e JavaScript puro, sem build.
- [Three.js](https://threejs.org) para o bolo 3D, carregado de CDN.
- Fontes Fraunces e Nunito (Google Fonts).
- [Supabase](https://supabase.com): banco Postgres com RLS, login por e-mail e senha, armazenamento das fotos e uma função pública (`portfolio()`) que mostra só nome, foto e preço do cardápio, nunca os custos.
- [Vercel](https://vercel.com): hospedagem do site.

## Como rodar

```powershell
python -m http.server 5179 -d app
```

Abra http://localhost:5179. Com o `app/config.js` vazio, ou abrindo com `?demo` no fim do endereço, o app roda em **modo demonstração**, com dados de exemplo salvos só no navegador.

Para usar com banco próprio:

1. Crie um projeto no Supabase e rode `supabase/schema.sql` no SQL Editor.
2. Em *Authentication → Users*, crie o usuário que vai operar o app.
3. Preencha `app/config.js` com a URL do projeto e a chave **publishable** (nunca a `service_role`).

## Estrutura

```
app/
  index.html   página
  app.js       telas, cálculos e acesso ao banco
  bolo3d.js    bolo 3D interativo (Three.js)
  styles.css   visual completo, com as cores da marca tiradas da logo
  config.js    URL do Supabase, chave publishable e contatos
  api/manter-ativo.js   consulta diária que evita a pausa do banco
  vercel.json  agendamento da consulta diária
supabase/
  schema.sql   tabelas, RLS, função do cardápio e bucket de fotos
```

## Infraestrutura atual

- Supabase: projeto `caseirinhos-da-bel` (organização NeuraLab, São Paulo).
- Vercel: projeto `caseirinhos-da-bel` (time NeuraLab), ligado a este repositório com a pasta `app` como raiz: todo push na `main` publica o site sozinho.
- Todo dia, por volta das 6h (Brasília), a Vercel chama `/api/manter-ativo`, que consulta o banco para o plano gratuito do Supabase não pausar por falta de uso.
- A logo fica no armazenamento do Supabase (`fotos/marca/logo.jpg`).
