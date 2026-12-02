# Central do Importador · Guia de marca

Escrito por Designer de Produto + Marketing e Marca em 02/12/2026. A base é o logotipo B ("A rota"), aprovado pelo Fábio, e a proposta visual em `design/project/*.dc.html`.
As mudanças de layout propostas aqui ainda não estão em DECISOES.md. Só escrevemos neste arquivo, então o Diretor precisa copiar para lá as que aprovar.

---

## 1. Arquivos do logotipo (`public/brand/`)

| Arquivo | Uso |
| --- | --- |
| `logo-horizontal-claro.svg` | Símbolo com o nome em duas linhas, em marinho, para fundo claro (login, site, PDF, e-mail). |
| `logo-horizontal-escuro.svg` | Mesma peça em branco, para fundo marinho (menu lateral, tela de carregamento). |
| `simbolo.svg` | Só o C, em marinho, sem fundo, para fundo claro. |
| `simbolo-escuro.svg` | Só o C, em branco, sem fundo, para fundo escuro. Não estava no pedido, mas o menu lateral precisa dele. |
| `simbolo-app.svg` | Quadrado de 512 com fundo marinho chapado, de ponta a ponta. É a base dos ícones do PWA. |
| `favicon.svg` | Versão simplificada para 16–32 px: traço mais grosso, bolinhas maiores e rota com 2 traços em vez de 3. Fundo marinho com cantos arredondados, para ler bem em aba clara e em aba escura. |
| `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (180) | Gerados do `simbolo-app.svg` com `rsvg-convert` e conferidos visualmente. |

**O nome já está em contornos.** O texto "Central do Importador" virou desenho (path) a partir da Fraunces Bold, instância estática do pacote `@fontsource/fraunces` 5.3.0, com o kerning da própria fonte. O arquivo não depende de a fonte estar instalada e aparece igual em qualquer navegador, no e-mail e no PDF. A Fraunces usa a licença SIL OFL 1.1, que permite usar os contornos em logotipo. Cada SVG traz `<title>` e `role="img"` para leitor de tela.

**Ícones e o que falta no app (tarefa do Dev Frontend):**
- O `manifest.json` ainda diz "ImportOS", usa `theme_color` teal `#0A7E96` e aponta para os ícones antigos. Trocar `name` para "Central do Importador", `short_name` para "Central", `theme_color` e `background_color` para `#0B1F3A`, e os ícones para os de `/brand/`.
- O símbolo do ícone de 512 cabe na zona segura do maskable (círculo de raio 40%; a ponta mais distante fica a ~197 px do centro). Por isso o mesmo PNG pode ser declarado `"purpose": "any"` e também `"maskable"`. É melhor declarar as duas entradas separadas do que `"any maskable"` na mesma.
- O `globals.css` ainda tem `--primary` teal (`#0A7E96`). Ele precisa virar marinho, senão botões e anéis de foco do shadcn continuam teal.

## 2. Cores

| Token | Hex | Uso | Contraste (WCAG) |
| --- | --- | --- | --- |
| Marinho | `#0B1F3A` | Menu lateral, cabeçalhos escuros, botão principal, símbolo em fundo claro | 14,9:1 sobre a areia |
| Marinho 2 | `#132B4D` | Cartões dentro de áreas escuras, campos em fundo escuro | — |
| Ouro | `#C9A227` | Item ativo do menu, bolinhas e rota do logo, destaques **sobre marinho** | 6,8:1 sobre marinho ✔ · **2,4:1 sobre branco ✘** |
| Ouro texto | `#7A5E0C` | Ouro para **texto em fundo claro** (sobretítulos, "Lucro líquido") | 6,1:1 sobre branco ✔ |
| Ouro escuro | `#9E7E17` | Só gráficos e ícones; nunca texto pequeno | 3,9:1 sobre branco |
| Ouro claro | `#F7EFD6` | Fundo de destaque suave | — |
| Areia | `#F6F3EC` | Fundo das telas (substitui o `#F8FAFC` atual) | — |
| Papel | `#FFFFFF` / `#FBFAF6` | Cartões / blocos dentro de cartões | — |
| Tinta | `#14202E` | Texto principal em fundo claro | 14,9:1 |
| Cinza texto | `#5B6472` | Texto de apoio | 5,4:1 sobre a areia ✔ |
| Borda | `#E7E1D2` | Divisória decorativa de cartão | 1,3:1. Não serve como borda de campo (ver 6) |
| Borda de campo | `#8A8270` | Contorno de input, select e botão secundário em fundo claro | 3,8:1 ✔ (mínimo de 3:1) |
| Borda em escuro | `#6B87AD` | Contorno de botão secundário sobre marinho | 4,5:1 ✔ (o `#3A5276` atual dá 2,1:1 ✘) |
| Positivo | `#1F7A4D` em `#E7F4EC` | Batido, ativo, lucro | 4,7:1 ✔ |
| Atenção | `#9A5B00` em `#FFF2DC` | A conciliar, vence em breve | 4,9:1 ✔ |
| Negativo | `#B42318` | Saída, vencido, erro | 6,6:1 ✔ |
| Informação | `#1D4E89` | Eventos neutros (chegada da carga) | 8,0:1 ✔ |

Regras:
1. **Ouro nunca é texto sobre fundo claro.** Nesse caso, use o Ouro texto `#7A5E0C`.
2. Em fundo ouro, o texto é sempre marinho (6,8:1), nunca branco.
3. A cor de destaque é fixa em ouro. As opções teal e laranja da proposta (`accent`) saem, para não abrir brecha de virar outra marca.
4. Status nunca depende só de cor: sempre há palavra ("Batido", "Vence em 5 dias") ou sinal (−).

## 3. Tipografia

| Fonte | Onde | Onde não |
| --- | --- | --- |
| **Fraunces 700** | Logotipo (já em contornos), título da tela de carregamento, no máximo o H1 do Comando | Menu, tabelas, botões, textos corridos |
| **Inter** 400/600/700/800 | Toda a interface | — |
| **JetBrains Mono** 500/700 | Valores em R$, datas, SKU, NF, cotação do dólar, atalhos de teclado | Rótulos e frases |

- Tamanho mínimo de texto: **12 px**. Rótulo em caixa alta com espaçamento pode ter 11 px. Os 9–10 px da proposta (selo "NOVO", nomes dos grupos do menu) sobem para 11 px.
- Números alinhados à direita nas tabelas, com `font-variant-numeric: tabular-nums`.
- Se a Fraunces entrar na interface, carregar via `next/font` só com o peso 700 (`display: swap`, fallback `Georgia, serif`).

## 4. Uso do logotipo

- **Área de proteção:** em volta do logo, deixe livre no mínimo **2 bolinhas** (2 × o diâmetro da bolinha dourada, ≈ 40% da altura do C). Nada de texto, borda ou foto nesse espaço.
- **Tamanhos mínimos:**
  - Logotipo horizontal: 140 px de largura na tela, 35 mm impresso.
  - Símbolo completo, com os 3 traços da rota: 24 px.
  - Abaixo de 24 px, só o `favicon.svg`.
- **Fundo:** o C fica marinho em fundo claro e branco em fundo escuro. Bolinhas e rota são sempre ouro `#C9A227`. Em foto ou fundo poluído, use o logo dentro de uma placa marinho.
- **Não fazer:**
  - Degradê, sombra, brilho ou 3D (como os `logo-3d*.png` antigos).
  - Girar o C, que precisa abrir para a direita, como a rota "chegando".
  - Trocar as cores das bolinhas.
  - Reescrever o nome em outra fonte.
  - Esticar.
  - Separar "Central do" e "Importador" em cores diferentes.
- O sobrenome "Namave" em caixa alta, sob o nome no menu, é opcional. Escrever sempre "Namave", nunca "Namave Store" em um lugar e "Namave" em outro. Hoje a tela de carregamento usa "Namave Store" e o menu usa "Namave".

## 5. Tom de voz dos textos do sistema

Como o Fábio fala: direto, informal, em "você", sem enrolação e sem prometer o que o sistema não faz.

| Faça | Evite |
| --- | --- |
| Botão com verbo e objeto: "Conciliar extrato", "Importar OFX", "Registrar aula" | "OK", "Enviar", "Clique aqui" |
| Erro diz o que houve e o que fazer: "O extrato do Inter não abriu. Baixe de novo em OFX e tente outra vez." | "Erro 500", "Algo deu errado!" |
| Vazio orienta: "Nenhuma NF de entrada este mês. Importe o XML da primeira." | Tela em branco |
| Número com contexto: "R$ 25,62 de diferença em 3 lançamentos" | "Divergência detectada" |
| Confirmação de ação séria repete o objeto: "Remover [aluno] do grupo?" | "Tem certeza?" |
| Datas no padrão `02/12/2026` e moeda `R$ 1.666,79` | Formato americano |

Outras regras:
- Nada de exclamação em série, emoji na interface, "Ops!" ou jargão de TI.
- O nome "ImportOS" sai de todo texto visível, inclusive do Radar ("Migração para o ImportOS em andamento" vira "Migração do Tiny em andamento").
- Dado sensível (nome de cliente, CPF, aluno) só aparece com o modo privacidade desligado.

## 6. Tela de carregamento

Textos aprovados, com ajustes:

- Marca: logotipo escuro, com o nome em contornos.
- Saudação por horário: "Bom dia, Fábio" / "Boa tarde, Fábio" / "Boa noite, Fábio". "Bem-vindo de volta, Fábio" fica só para o primeiro acesso do dia.
- Frase: **"Sua operação, do contêiner ao lucro."**
- Etapas, que devem refletir carregamentos reais (não um contador falso):
  1. Conectando com segurança…
  2. Atualizando o dólar…
  3. Conferindo saldos dos bancos…
  4. Sincronizando Mercado Livre…
  5. Abrindo o cockpit da importação…
  6. Pronto.
- Se uma etapa falhar, a tela não trava: "Mercado Livre fora do ar agora. Seguimos sem ele e tentamos de novo em 15 min."
- Rodapé: "Namave · Taubaté/SP".

Regras de comportamento:
- Duração máxima de 1,5 s quando tudo já está pronto.
- Aparece só na abertura do app, nunca na troca de tela.
- Com `prefers-reduced-motion`, sem a rota animada e sem o pulso.
- O texto da etapa fica em uma região `aria-live="polite"`.

---

## 7. Revisão do layout (as 8 telas da proposta)

Critérios usados: contraste de 4,5:1 para texto e 3:1 para borda de controle e ícone; alvo de toque de 44 px (o app roda como PWA no celular); consistência entre telas; densidade.
Os contrastes foram calculados com a fórmula da WCAG sobre os hex da proposta.

### Problemas que valem para todas as telas
1. **Hover dourado em fundo claro** (`a:hover{color:#C9A227}` em Comando, Financeiro e Vendas): 2,4:1. Troque por sublinhado mais Ouro texto `#7A5E0C`.
2. **Alvos pequenos.** Abaixo de 44 px hoje:
   - itens do menu (~33 px);
   - "Aprovar" (32 px);
   - "Faturamento/Lucro" da Curva ABC (32 px);
   - chips de período (36 px);
   - select de conta (36 px);
   - "Registrar aula" (36 px);
   - botões do topo (40 px);
   - checkbox de 18 px.

   Proposta: 44 px em tudo que é tocável no celular (`pointer: coarse`). No desktop, as tabelas podem manter botões de 32–36 px, desde que a área clicável tenha 44 px (padding no `td`).
3. **Bordas de controle invisíveis.** A busca e os campos com `#E7E1D2` dão 1,3:1. Os botões secundários sobre marinho, com `#3A5276`, dão 2,1:1. Use `#8A8270` e `#6B87AD` (seção 2).
4. **Anel de foco** visível em todo elemento: 2 px ouro sobre marinho, 2 px marinho sobre claro. A proposta não define foco.
5. **Dois padrões de menu.** O Comando tem o menu completo; o Financeiro tem submenu com "← Comando"; Vendas e Mentorias não têm menu. Proposta: **um só menu lateral** (estilo P360), com grupos recolhíveis. Só o grupo da tela atual fica aberto, e há uma breadcrumb no topo. No celular, o menu vira gaveta e entra uma barra inferior com 4 atalhos (Comando, Vendas, Financeiro, Busca). *Por quê:* 8 grupos e ~30 itens abertos de uma vez passam de uma tela, e cada módulo com menu próprio faz o Fábio reaprender onde as coisas estão.
6. **Faixa escura de destaque.** Hoje Comando e Vendas abrem com faixa marinho e Financeiro e Mentorias não. Proposta: faixa marinho só no Comando e na tela de carregamento. Os módulos abrem com cabeçalho claro e um único cartão escuro de destaque, como no P360. *Por quê:* fica consistente, e a faixa escura continua especial.

### Tela por tela

| Tela | O que mudar | Por quê |
| --- | --- | --- |
| **0 · Carregamento** | Rodapé `#4F6688` sobre `#061428` dá 3,1:1 com 12 px: passar para `#8FA0B8` (6,9:1). Limitar a duração, respeitar movimento reduzido e usar `aria-live` (seção 6). | Contraste e não atrasar quem só quer abrir o app. |
| **1 · Comando** | (a) Subir o **Radar** para logo abaixo do cabeçalho, ao lado dos saldos. O texto diz "o que pede ação aparece primeiro", mas hoje ele é o 4º bloco. (b) Encolher a saudação de 34 px para uma linha de 20 px; os botões de ação ficam. (c) Tirar os 6 cartões da "Central de decisões", que repetem o menu, e pôr no lugar "Atalhos fixados" que o Fábio escolhe. (d) Botão de privacidade com `aria-pressed` e ícone de olho, não só texto. (e) O "USD R$ 5,60" precisa de rótulo acessível ("Dólar comercial") e da hora da cotação, que já existe. | A tela tem 1.640 px de altura. Hoje o que exige ação fica abaixo da dobra e o espaço vai para navegação duplicada. |
| **2 · Financeiro** | (a) **Falta o modo privacidade**: a tela mostra R$ 78.962,06 e o nome de um pagador de Pix sem esconder nada, e o Mapa promete privacidade "inclusive no Financeiro". (b) Tirar nomes reais de clientes de qualquer protótipo compartilhado (LGPD). (c) Status hoje em caixa alta de 11 px ("VALOR DIFERENTE"): virar selo de 12 px como nas Mentorias. (d) "Aprovar" com 44 px de área e rótulo completo para leitor de tela ("Aprovar correção de R$ 0,60"). | Privacidade foi promessa da proposta; a tabela é a área de toque mais usada. |
| **3 · Mapa de funções** | É tela de documentação, não do app. Só trocar a grade fixa de 4 colunas por `auto-fit`, para ler no celular. | Baixa prioridade. |
| **4 · O que mudou** | Idem: documento. Coluna "Depois" com o título em Ouro texto `#7A5E0C` quando estiver em fundo claro. | Consistência da regra de ouro. |
| **5 · Vendas ML** | (a) Selo "B" da Curva ABC: branco sobre `#9E7E17` dá 3,9:1 com 12 px. Usar `#7A5E0C` (6,1:1). (b) Barra "Para onde vai cada R$ 100": separadores brancos de 1 px entre segmentos; `#B9A469` ao lado de `#9E7E17` não se distingue. (c) Tirar filtros e período da faixa escura e pôr numa barra clara fixa no topo ao rolar. (d) A tabela de 13 colunas (1.120 px) vira cartão por pedido no celular. Na tela grande, fixar a coluna Título e a coluna Lucro. (e) O selo "Sincronizado" precisa de texto que mude quando falhar, não só da bolinha verde. | Densidade e leitura no celular; o lucro é a coluna que importa e hoje fica fora da tela. |
| **6 · Mentorias** | (a) As 6 bolinhas de aula precisam de `aria-label` ("3 de 6 aulas"); o número já ajuda. (b) Cartão "Vencem em 7 dias" clicável, filtrando a tabela. (c) "Marcar removido" deve pedir confirmação com o nome do aluno. (d) Módulo com dado pessoal (LGPD): os nomes também passam pelo modo privacidade. | Ação irreversível no grupo e dado pessoal. |
| **7 · Logotipo** | Resolvido nos arquivos de `public/brand/`. No menu, usar `simbolo-escuro.svg` com o nome em texto Inter 600 ou o logo horizontal escuro. Abaixo de 160 px de largura, só o símbolo. | No menu, o nome em Fraunces de 16 px fica no limite da largura (~180 px de texto em ~190 px livres). Com o menu mais estreito ou zoom no navegador, quebra a linha. |

### Densidade, em resumo
- **Comando:** "o que fazer hoje" acima da dobra.
- **Módulos:** um cabeçalho, uma linha de KPIs e a tabela.
- **Espaçamento:** escala de 4 px (8/12/16/20/24). Cartões com raio de 14 px e seções com raio de 16 px; hoje há 9, 10, 12, 14 e 16 px misturados.

---

## 8. Riscos de marca

**Os fatos.**
- O curso do Fábio já tem uma ferramenta para alunos chamada "Portal do Importador" (também chamada de Portal Rota da Importação).
- Existe um site público, importos.com.br, que vende o ImportOS por R$ 59,90/mês. A equipe não acessou o site (regra desta tarefa), então não conferimos quantos clientes ele tem nem o que promete.
- Também não pesquisamos registro no INPI nem disponibilidade de domínio para "Central do Importador".

**Riscos.**
1. **Confusão entre "Central do Importador" e "Portal do Importador".** São a mesma estrutura ("X do Importador"), do mesmo dono, no mesmo público. Aluno de mentoria que ouvir "Central" vai achar que é a área dele. Quem atende o aluno vai ter que perguntar "qual dos dois?".
2. **Nome descritivo.** "Central do Importador" descreve o serviço, e marca puramente descritiva costuma ter registro difícil e proteção fraca. Precisa de busca no INPI antes de investir em site ou domínio.
3. **Duas marcas para o mesmo software.** Se o ImportOS continua vendido no site e a versão do Fábio vira "Central do Importador", quem pagar R$ 59,90 vai ver telas, prints e vídeos de outro nome. E se a Central ganhar módulos que só servem à Namave (Agilize, Bradesco, bolsistas da Camila), o produto vendido e o interno se separam no código, e a equipe passa a manter dois.

**Caminhos (a decisão é do Fábio):**

| Caminho | Como fica | A favor | Contra |
| --- | --- | --- | --- |
| **A · Separar bastidor e vitrine** | "Central do Importador" é só o sistema interno da Namave, sem venda. importos.com.br continua vendendo o ImportOS com a marca antiga, ou é desligado. O Portal continua sendo dos alunos. | Zero risco para quem já paga. Nenhum domínio novo. O nome interno não precisa de registro. | Continua a semelhança Central × Portal na fala com os alunos. Se um dia quiser vender a Central, recomeça do zero. |
| **B · Marca-mãe ImportOS** | O produto segue ImportOS (domínio e clientes intactos). "Central do Importador" vira o nome da tela inicial/cockpit ("ImportOS · Central do Importador"), como o P360 tem a "Central de decisões". | Aproveita o domínio e a base já existente. Não confunde com o Portal, porque o nome que circula é ImportOS. | O logotipo B passa a ser o símbolo do ImportOS e o nome em Fraunces muda. Desfaz parte da decisão de 02/12. |
| **C · Família "do Importador" assumida** | Tudo vira família da marca pessoal: **Central do Importador** (gestão, venda pública, importos.com.br redireciona com 301) e **Portal do Importador** (aluno), com o mesmo símbolo do C e cores trocadas (Portal em preto e ouro, Central em marinho e ouro). | Uma história única para o Instagram e o curso: o aluno começa no Portal e, quando importar de verdade, assina a Central. | Exige busca no INPI e no domínio antes, aviso aos assinantes atuais e migração do site. É o que mais dá trabalho. |

**Recomendação da dupla:** decidir primeiro uma pergunta, "a Central vai ser vendida para outros importadores?".
- Se **não**, o caminho é o **A**: é o mais barato e não mexe em quem já paga.
- Se **sim**, o caminho é o **C**, depois de uma busca no INPI (classes 9, 35 e 42) feita pelo Fábio ou pela Agilize. Antes dessa busca, nenhum domínio novo e nenhuma peça de marketing com o nome.

Em qualquer caminho, o site importos.com.br não muda até o Fábio decidir (está em "Limites" no EQUIPE.md).
