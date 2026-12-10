# Site, segunda volta: o atlas vivo, os casos ligados ao mapa, a caverna explicada

Data: 10/12/2026. Desenho aprovado pelo Francisco no mesmo dia, com a opção 1 para o atlas («paragens e voos») e o pedido de ser «mesmo muito ambicioso».

## Objectivo

Levar o site já publicado (direcção C, «Capa e folhas») ao nível dos melhores sites pessoais. A direcção visual não muda. Muda a execução nos sítios que ainda parecem por acabar:

- a resolução;
- o atlas entre estações;
- a caverna.

E juntam-se três momentos novos:

- o atlas que segue o leitor até aos casos;
- a cidade que acende à noite;
- a saída da caverna para a luz.

O critério de sucesso é o mesmo da primeira volta, medido em cada fase:

- capturas a 1440 e a 390 px;
- Lighthouse móvel ≥ 90 três vezes, acessibilidade 100, CLS 0;
- uma revisão de design no fim, sem bloqueios nem maiores por resolver.

## O que o estudo de referências pede aqui

- **O mundo é o conteúdo** (Messenger). Cada estação deve ler-se como um sítio pequeno e cheio de detalhe, vivo, e não como um mapa parado.
- **Cada capítulo com a sua luz** (Huxley, SANTAL). As estações já diferem; falta que cada uma tenha um movimento próprio e verdadeiro.
- **O trabalho como objecto** (Ogunsola, Arc Marumo). O caso deve abrir dentro do lugar onde o trabalho aconteceu.

## Âmbito

### 1. Resolução e acabamento

- A cena das influências passa a usar a densidade de píxeis do ecrã até 2 (hoje está limitada a 1,5). O atlas já usa até 2.
- Antialiasing confirmado nos dois canvas (WebGL2 com `antialias`). Se o worker do atlas não o puder usar, o desenho passa por um FXAA no fim.
- Gravuras a 800 px (WebP), carregadas só para o acto III e para o diálogo. As de 400 px ficam para os actos I e II.
- Rótulos dos mapas fig. 0 e fig. 1 com pelo menos 11 px a 1440.
- Remates da primeira revisão de design:
  - a barra de topo dos casos muda de zona como a da página principal;
  - sai a linha dupla por cima da Exhibit B;
  - a cabeça do acto III centrada na célula.

### 2. O atlas: paragens e voos

Um modelo puro, `stationTimeline(progress) → { from, to, t, dwell }`, com teste, substitui a ligação directa entre o scroll e a câmara.

- **Paragem.** Cada estação fica parada enquanto o seu painel está no centro do ecrã: cerca de 60% do troço de scroll dessa estação. Durante a paragem a câmara tem um movimento lento, uma órbita de poucos graus, para a cena nunca parecer congelada.
- **Voo.** Os restantes 40% fazem a passagem pelo caminho de van Wijk–Nuij que já existe, com a curva comprimida.
- **Nunca uma prancha vazia.** Por baixo do voo há um relevo base da Península Ibérica e do Benelux a baixa resolução: Copernicus GLO-90, ou o GLO-30 reamostrado (já em `.data-src`). As linhas da costa e das fronteiras vêm do Natural Earth, que o localizador já usa.
- **Coreografia.** As camadas da cidade entram depois de a câmara parar e saem antes de levantar. Os nomes acendem em sequência: o lugar primeiro, depois o edifício.
- **Luxemburgo.** Linhas de comboio e de eléctrico do extracto da Geofabrik (`.data-src/luxembourg-latest.osm.pbf`, descarregado a 10/12, md5 confirmado): comboio a tinta, eléctrico a âmbar. Novo `luxembourg-layers.bin` dentro do orçamento de 150 kB.
- **Andar para trás** continua a funcionar. O reduced motion mantém as vistas paradas por estação, sem órbita nem voo.

### 3. O atlas vivo: cada estação com o seu movimento verdadeiro

Cada movimento corresponde a um facto do trabalho. Nenhum inventa dados.

- **Porto.** A rede de matching (candidatos e empresas sobre as freguesias) passa a correr: arcos que se acendem de um candidato para uma empresa, ao ritmo das colocações. Os números são os públicos que o site já cita (60 colocados, 99 vagas). Não há posições reais de pessoas, só a geometria que a fig. 0 já mostra.
- **Algés.** Os 18 bares da FR Eventos acendem pela ordem em que abriram nos dias 9 a 11 de Julho, com um relógio pequeno do festival. O ritmo vem de uma série agregada por hora dos eventos de picagem (944 no total, já citado), se o Francisco autorizar a extracção do repositório do UniSpot. Sem essa autorização, os bares acendem sem relógio e sem afirmar horas.
- **Luxemburgo.** Luz que percorre as linhas de comboio e de eléctrico, como movimento decorativo, sem horários e sem afirmar frequências. É a única estação onde o trabalho (o planeador) não pode mostrar dados do cliente.
- **FEUP.** O edifício do departamento (DEI) destacado a âmbar, com o percurso a pé desde o metro.
- **A cidade à noite.** Quando o sol real está abaixo do horizonte (já calculado), as janelas dos edifícios acendem em pontos âmbar, com densidade por altura do edifício. Quem visita o site às 23:00 vê o Porto aceso; às 15:00, com sombras.

### 4. O atlas segue o leitor até aos casos

- O atlas passa a viver no layout raiz (`app/layout.tsx`), que o Next mantém entre navegações. A página principal e cada caso declaram a estação que querem.
- **Do Porto para o opPORTOnities:** clicar em «Read the case study» com o atlas parado no Porto mantém a câmara. A capa de noite do caso abre por cima do mesmo mapa, e o título entra com a transição de vista que já existe.
- **Capa de cada caso:**
  - opPORTOnities: o Porto e a Câmara;
  - UniSpot: Algés;
  - planeador: o Luxemburgo;
  - EngineHER e KeyBlitz: a FEUP.
- **Fora do atlas:** em páginas sem atlas (agenda, 404) o layout não o monta e não carrega nada.
- **Telemóvel e reduced motion:** a capa mostra uma imagem fixa da estação, gerada no build (PNG/WebP por estação), com o mesmo enquadramento.
- **Peso:** o código do atlas continua fora do primeiro carregamento. O colofão é acertado no fim.

### 5. A caverna

- **O desfocado explicado.** Fica a citação da República, 514a–515a, na tradução de Jowett (domínio público): uma frase sobre os prisioneiros que só vêem sombras. Junta-se uma linha nossa a dizer que as sombras estão desfocadas de propósito, porque é tudo o que os prisioneiros têm.
- **O rato é o fogo.** No acto I, mexer o rato desloca a luz, e as sombras mudam de tamanho e de lugar na parede. Sem rato (teclado ou toque), o fogo faz o percurso que já tem.
- **Uma sombra, não uma pessoa.** No acto I, passar sobre uma sombra mostra «uma sombra», sem nome. O nome só aparece no acto II, quando o leitor se vira. É a alegoria como interacção.
- **Régua dos actos.** Uma régua vertical fina com I, II e III, clicável e acessível por teclado, que mostra onde o leitor está e salta para cada acto. Substitui as legendas soltas.
- **Acto II legível.** A carta debaixo do rato aproxima-se e fica legível. No teclado, a mesma aproximação acompanha o índice.
- **Acto III, a máquina de Turing.** A cabeça lê e escreve: por baixo de cada célula fica um símbolo (o ano de nascimento em binário), escrito quando a cabeça passa. A fita de nomes acompanha, como já faz.
- **A saída da caverna.** Nos últimos 8% do troço da cena, a luz sobe até ao papel e a zona de noite dá lugar à folha. O mapa estático, por baixo, fica em papel: o registo à luz do dia. Ao voltar para cima, volta a noite. Isto muda a regra «o apêndice é noite»: passa a ser «a caverna é noite, o registo é papel». O colofão (Footer.tsx) e a linha Register do `~/dev/ai-workflow/RUBRIC.md` são actualizados na mesma fase.

### Fora do âmbito

- som;
- novas secções de conteúdo, ou mudar textos verificados;
- dados do cliente do Luxemburgo;
- trocar a direcção visual, as fontes ou os tokens de base. Os tokens novos (luzes, janelas, citação) vão para `globals.css`.

## Arquitectura e unidades

| Unidade | Faz | Depende de |
|---|---|---|
| `lib/atlas/timeline.ts` (novo) | `stationTimeline(progress, stations)`: estação de partida, de chegada, `t` do voo e paragem | nada (puro, com teste) |
| `lib/atlas/base-relief` (novo .bin) | relevo de visão geral para o voo | script de dados, GLO-90 |
| `lib/atlas/signatures.ts` (novo) | o movimento de cada estação (arcos, bares, luz nas linhas, DEI) a partir do tempo e da estação | `scene.ts` |
| `lib/atlas/night.ts` (novo) | janelas acesas a partir dos edifícios e do sol | `layers.ts`, `sun` |
| `components/AtlasHost.tsx` (novo) | monta o atlas no layout raiz e recebe a estação pedida por cada página | `mount.ts` |
| `lib/influences-scene.ts` | ganha o fogo pelo rato, a escrita da fita, a saída para a luz | tokens novos |
| `components/InfluenceGallery.tsx` | régua dos actos, citação, aproximação no acto II, mudança de zona na saída | cena |

`scene.ts` já tem mais de 600 linhas. As assinaturas e a noite entram em módulos próprios para não o crescer mais.

## Dados e o que é preciso do Francisco

- **Já há:** o extracto do Luxemburgo; o GLO-30 das três zonas; o Natural Earth.
- **A descarregar por mim, de fonte aberta:** o GLO-90 da Península e do Benelux (Copernicus, licença aberta).
- **Pergunta ao Francisco:** posso extrair do repositório do UniSpot uma série agregada por hora dos eventos de picagem (só contagens por hora, sem pessoas) para o relógio de Algés?
- **Pergunta ao Francisco:** o edifício do DEI e o percurso desde o metro (Pólo Universitário) estão certos para a FEUP?

## Erros e degradação

- Sem WebGL, ou em ecrã lento: imagens fixas por estação, já usadas no telemóvel.
- Falha a carregar um `.bin`: a estação fica com o relevo, como hoje.
- Reduced motion: sem órbita, sem voo, sem fogo pelo rato e sem saída animada. A zona muda de uma vez.
- Impressão: igual à de hoje.

## Testes e verificação

- **Testes unitários:**
  - `stationTimeline`: paragens, voos, extremos, andar para trás;
  - o símbolo binário da fita;
  - a densidade das janelas por altura;
  - o parser das linhas do Luxemburgo no script de dados.
- **Por fase:** capturas a 1440 e 390 em pontos fixos (cada paragem, meio de cada voo, cada acto, a saída da caverna), e a cidade às 15:00 e às 23:00 com `?sun=`.
- **No fim:** Lighthouse móvel ×3 ≥ 90, acessibilidade 100, CLS 0; `browser-verify` nas rotas; `design-reviewer` uma vez; `code-review` desde `origin/main`.

## Ordem das fases

1. Resolução e acabamento.
2. Paragens e voos, relevo base, linhas do Luxemburgo.
3. O atlas vivo: assinaturas e a cidade à noite.
4. O atlas nos casos (layout raiz, imagens fixas).
5. A caverna.
6. Portão, antes e depois, pedido de OK para push e deploy.

Cada fase deixa o site publicável. Commits pequenos em cada fase, sem push até ao portão.
