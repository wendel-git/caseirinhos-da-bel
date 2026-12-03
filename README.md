# Caseirinhos da Bel

App simples, feito para qualquer pessoa operar, que **precifica bolos, cucas e doces**, monta um **cardápio online** para os clientes e mostra a **curva ABC** do negócio: produtos mais vendidos, insumos mais usados e maiores desperdícios.

**No ar:** https://caseirinhos-da-bel.vercel.app · **Cardápio para clientes:** https://caseirinhos-da-bel.vercel.app/?vitrine

## Como o preço é calculado

**1. Custo dos insumos da receita**

$$I = \sum_{i=1}^{n} q_i \cdot \frac{p_i}{e_i}$$

onde $q_i$ é a quantidade usada do insumo $i$, $p_i$ o preço da embalagem e $e_i$ o conteúdo da embalagem (em g, ml ou unidades).

**2. Base com custos fixos** (energia, gás e materiais de limpeza)

$$X = I \cdot (1 + c), \qquad c = 30\%$$

**3. Mão de obra**

$$M = m \cdot X, \qquad m = 100\%$$

**4. Preço da receita**

$$P = X + M = I \cdot (1 + c) \cdot (1 + m)$$

**5. Preço por unidade**

$$p = \frac{P}{R}, \qquad R = \text{rendimento da receita}$$

Com os valores padrão, $P = 1{,}3 \cdot 2 \cdot I = 2{,}6 \cdot I$.

Exemplo, com rendimento $R = 20$: $I = R\$\,10{,}00 \Rightarrow X = R\$\,13{,}00 \Rightarrow M = R\$\,13{,}00 \Rightarrow P = R\$\,26{,}00 \Rightarrow p = R\$\,1{,}30$.

Os percentuais $c$ e $m$ podem ser mudados na aba **Ajustes**.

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
