# O atlas — desenho

Aprovado pelo Francisco a 10/12/2026 (caminho A, «afina ao máximo e avança").
Lei visual: `~/dev/ai-workflow/RUBRIC.md`. Tokens: só `src/app/globals.css`.

## Objectivo

Quem abre franciscocascalheira.com percebe a competência de quem o fez antes de
ler uma frase. O primeiro ecrã é um lugar real em relevo gravado, e o scroll pelos
trabalhos é um voo entre os lugares onde cada trabalho aconteceu. O texto actual
fica, mais curto no primeiro ecrã; o espectáculo passa a fazer o primeiro trabalho.

Critério de sucesso: um fundador, nos primeiros cinco segundos e sem rolar, vê uma
coisa que nunca viu num portefólio e que só funciona porque é verdade (o sol do
Porto agora, o relevo real). Sem perder: LCP ≤ 2,7 s e desempenho Lighthouse em
telemóvel ≥ 80, acessibilidade 100, `verify-*` verdes.

## A ideia visual: gravura de nota de banco, viva

O site já tem a técnica: o shader de `bust-scene.ts` grava os bustos como uma nota
de banco (linhas quase horizontais deslocadas pelo relevo, espessura = tom, segunda
família de linhas só nas sombras fortes). O atlas aplica-a à Terra: o relevo real
desloca as linhas, e o tom vem da luz do sol real sobre aquele lugar. Tinta
(`--text`) sobre papel (`--bg`); âmbar (`--accent`) só para o que é do Francisco
(a rede da plataforma, os bares dele). Na edição nocturna, linha branca que segue a
luz, como os bustos. Nada de fotografia aérea, nada de mapa de satélite: é uma
gravura, coerente com a linguagem «documento municipal».

## Estações

| # | Lugar | Trabalho | O que se monta |
|---|---|---|---|
| 0 | Porto, as sete freguesias | hero + opPORTOnities | relevo gravado, Douro, limites CAOP, pontes, rede da plataforma (geometria de `plate-network.ts`) a erguer-se em âmbar, como no `plate-depth.ts` |
| 1 | Algés, Passeio Marítimo | UniSpot | relevo e costa de Algés; a planta estilizada do NOS Alive (`nosalive-plate.ts`) entra como uma folha impressa pousada sobre o sítio, não colada ao chão |
| 2 | Luxemburgo | planner | relevo do país e contorno; legenda «a Luxembourg transport authority». Sem rede de autocarros (decisão: lembraria o trabalho da empresa sem nome) |
| 3 | FEUP, Asprela | Unilinkr app, EngineHER, KeyBlitz | volta ao Porto, aproxima à FEUP; os edifícios da faculdade em extrusão (OSM) |

As outras linhas do registo (segurança, VETO) não ganham estação: ficam no
registo, sem voo.

**Honestidade das figuras.** A rede do Porto e a planta do NOS Alive são
ilustrativas (posições à mão sobre geografia real), como as legendas actuais já
dizem. O atlas mantém essas legendas. Por isso a planta do NOS Alive flutua como
folha sobre Algés em vez de ser projectada no terreno: projectá-la diria que é um
levantamento, e não é.

**Legenda viva.** Cada estação tem uma legenda à maneira das figuras do site, com
os dados que produziram a imagem, por exemplo:
`fig. 0 — Porto, relief from Copernicus DEM GLO-30 · lit by the sun over Porto at
14:32, altitude 21°, azimuth 198°`. A hora e os ângulos são calculados no momento.

## Comportamento

- **Primeiro ecrã (≥1024 px).** Texto à esquerda (título, uma frase, acções). O
  atlas ocupa a metade direita até à margem, sangrado. Os recibos (Exhibit record)
  descem para debaixo do título. O ponteiro inclina o relevo até 3°.
- **Scroll pela secção Work.** O canvas fica fixo (sticky) e os cartões dos
  trabalhos passam ao lado. Ao entrar no cartão de uma estação, a câmara voa para
  ela. O voo segue a fórmula de van Wijk e Nuij (a mesma do `flyTo` do MapLibre):
  sobe para ver os dois lugares e desce, com duração proporcional à distância, e a
  curva de tempo é a `--ease-press`. O voo é comandado pelo scroll (posição, não
  tempo) para nunca prender o leitor; ao parar, assenta em 450 ms.
- **Fim da secção Work.** O canvas desvanece; o resto da página (Path, About,
  Stack, Contact) fica como está.
- **Clique num trabalho com estação.** Transição entre páginas (React
  `ViewTransition`, como na Vestfold) da figura para o topo da página do caso.

## Degradação (as quatro condições do RUBRIC, cada uma verificada com captura)

| Condição | O que se vê |
|---|---|
| Sem JS ou sem WebGL | as gravuras SVG actuais (fig. 0 do Porto no hero, planta do NOS Alive no cartão do UniSpot); nenhum canvas |
| `prefers-reduced-motion` | o atlas desenhado parado na estação do Porto, sem voos nem inclinação; as estações seguintes mostram as gravuras SVG |
| Telemóvel (<1024 px ou ponteiro grosso) | só a estação 0 em 3D, por cima do título, sem voos; se a medição de FPS falhar (< 45 fps nos primeiros 2 s), cai para a gravura SVG |
| Dia / noite | luz do sol real; com o sol abaixo do horizonte, luz rasante fixa de noroeste e a legenda diz «after sunset», com a edição nocturna em linha branca se o tema for escuro. Verificado com hora forçada `?sun=` |
| Claro / escuro | as cores lidas dos tokens no arranque e na troca de tema, como em `plate-depth.ts` |

Ganchos de verificação: `#atlas` força o 3D; `?sun=2026-06-21T13:00Z` força a hora.

## Dados (gerados por script, versionados como binários pequenos)

| Ficheiro | Fonte | Forma | Peso alvo (gzip) |
|---|---|---|---|
| `public/atlas/porto.bin` | Copernicus GLO-30, folha N41 W009, cortada às sete freguesias + margem | grelha 256×144, Uint16 em decímetros | ≤ 45 kB |
| `public/atlas/alges.bin` | GLO-30, N38 W010 | 192×128 | ≤ 30 kB |
| `public/atlas/luxembourg.bin` | GLO-30, N49 E006, reamostrado a ~300 m | 192×256 | ≤ 45 kB |
| `public/atlas/context.bin` | Natural Earth 1:10m, costa de Portugal a Luxemburgo | linhas simplificadas | ≤ 20 kB |
| `src/lib/atlas/feup.ts` | OSM (Overpass), edifícios da FEUP com alturas/pisos | polígonos | ≤ 5 kB |

Total de dados ≤ 150 kB, carregados depois da primeira pintura. Atribuições no
rodapé do atlas e no colofão: Copernicus (© DLR/Airbus, licença Copernicus),
Natural Earth (domínio público), OpenStreetMap (ODbL), CAOP (DGT).

Os ficheiros `.bin` vão para `public/atlas/` já em gzip com `Content-Encoding`
em `next.config.ts`, como os da fig. 4 (o CDN não comprime binários).

## Arquitectura

```
src/lib/atlas/
  sun.ts          posição do sol (NOAA simplificado), pura, com teste
  project.ts      lon/lat → plano do atlas (Mercator local), pura, com teste
  flight.ts       caminho de van Wijk–Nuij entre duas vistas, puro, com teste
  stations.ts     as quatro estações: centro, escala, inclinação, legenda
  terrain.ts      .bin → BufferGeometry de grelha com normais
  engrave.ts      o material de gravura (o shader de bust-scene generalizado)
  scene.ts        monta renderer, câmara, estações; expõe setProgress(p), dispose()
src/components/
  Atlas.tsx       o portão: testa condições, carrega scene.ts após LCP, liga ao scroll
  AtlasCaption.tsx a legenda viva
```

`scene.ts` só conhece progresso (0…n estações); `Atlas.tsx` traduz scroll em
progresso. Assim o voo testa-se sem DOM e o scroll sem WebGL.

Reaproveita: `plate-network.ts` (rede), `porto-plate.ts` (freguesias, rio,
pontes), `nosalive-plate.ts` (planta), o padrão de portão de `Fig0Depth.tsx`, o
shader de `bust-scene.ts`. O `plate-depth.ts` actual deixa de ser montado na
página inicial (o atlas substitui-o); fica para a página do caso se ainda servir,
senão sai.

## Desempenho

- O `three` já é um chunk separado (~133 kB gzip) carregado depois da pintura.
- Módulos do atlas ≤ 25 kB gzip. Dados ≤ 150 kB.
- Primeira carga (o número do colofão) não muda: tudo o que é atlas é dinâmico.
- Renderização: só redesenha quando algo muda (scroll, ponteiro, minuto do sol,
  voo); parado, zero frames. `devicePixelRatio` limitado a 2.
- Medição: script de FPS como o da Vestfold (`capturas/ui-2026-12/fps.mjs`),
  Lighthouse em telemóvel antes e depois.

## Processo

1. **Referências.** Capturas de 6 a 8 sites de topo (Awwwards Site of the Year e
   prémios de 2025 e 2026, portefólios de engenheiros de WebGL) a 1440 e 390 px,
   em `ficheiros/site/2026-12/referencias/`, com uma nota do que cada um faz bem.
2. **Protótipo da estação 0** (relevo gravado do Porto com sol real) numa rota
   escondida `/lab/atlas`. Mostro capturas ao Francisco antes de seguir.
3. **Estações 1–3, voos, scroll, legenda viva.**
4. **Hero e Work redesenhados à volta do atlas; transições entre páginas.**
5. **Portão:** matriz de capturas (1440/390 × claro/escuro × dia/noite × WebGL
   on/off × movimento on/off), FPS, Lighthouse, `design-reviewer` uma vez.
6. Commits pequenos no `main`; deploy só com OK do Francisco para esse deploy.

## Regras das referências (10/12, ver `ficheiros/site/2026-12/referencias/notas.md`)

1. Nunca há carregador: o primeiro ecrã pinta texto e a gravura SVG; o atlas aparece por cima sem anunciar.
2. A legenda viva é uma faixa de instrumentos por baixo do atlas: latitude, longitude, rumo, largura visível em km, sol (altitude e azimute), fonte do relevo, todos ao vivo.
3. Curvas de nível do relevo real como segunda família de linhas (10 m no Porto, 50 m no Luxemburgo).
4. Só linha, nunca superfície: o papel fica papel.
5. Em cada estação, um cartão pequeno do trabalho ancorado ao ponto do mapa, com o número que importa.

## Fora de âmbito

Rede de autocarros do Luxemburgo; fotografia aérea; som; voos no telemóvel;
estações para segurança e VETO; mudar Path, About, Stack, Contact.
