# Fimbulvetr

RPG de ação roguelike, isométrico e sombrio, com tema nórdico. Nove mundos gerados ao acaso, sete classes, árvore de talentos, itens com raridades e combinações, três chefes e morte definitiva. HTML, CSS e JavaScript puros, sem instalação. Funciona no computador e no celular, de preferência deitado.

## Publicar

1. Crie um repositório **público** no GitHub e envie todos os arquivos desta pasta para a raiz dele, incluindo a pasta oculta `.github`.
2. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
3. Confira se **Issues** está ligado em **Settings > General > Features** e se **Actions** está permitido em **Settings > Actions > General**.
4. Abra `https://SEU_USUARIO.github.io/SEU_REPOSITORIO/`.

O jogo descobre o repositório pelo endereço. Com domínio próprio, preencha `config.js`.

## Controles

| Ação | Teclado e mouse | Celular |
| --- | --- | --- |
| Andar | WASD, setas ou clique | Arrastar o polegar na metade esquerda |
| Atacar | J, F ou clique no inimigo | Botão Atacar (segure) |
| Habilidades | E e R | Botões do arco |
| Esquiva | Espaço | Botão Esquiva |
| Poção | Q | Botão Poção |
| Itens, talentos, pausa | I, T, Esc | Botões do alto |

## Classes

| Classe | Ataque | Habilidades |
| --- | --- | --- |
| Berserker | Machado em arco | Fúria, Salto |
| Escudeira | Espada rápida | Muralha, Investida |
| Völva | Bolas de energia | Galdr, Nevasca |
| Caçadora | Arco | Leque, Chuva de flechas |
| Sombra | Adagas | Bote, Roda de facas |
| Ferreiro | Martelo pesado | Trovão, Anel de brasas |
| Filha de Hel | Bolas de energia | Erguer mortos, Praga |

A segunda habilidade é aprendida na árvore de talentos. Cada nível dá 1 ponto, e cada linha da árvore pede 2 pontos a mais no mesmo ramo.

## Itens

- Seis espaços: arma, elmo, armadura, botas, anel e amuleto. A mochila guarda 12 peças.
- Raridades: comum, mágico, raro e lendário. Lendários têm um poder próprio.
- Conjuntos: peças raras podem pertencer a Matilha, Guarda de Asgard ou Cinzas de Surt, com bônus de 2 e de 3 peças.
- Combinações: Fogo + Gelo, Fogo + Raio e Gelo + Raio, somando as peças em uso, liberam efeitos extras.
- Forja: 3 peças da mesma raridade viram 1 da raridade seguinte.

## Run guardada

O jogo guarda a run no próprio aparelho a cada poucos segundos e ao fechar a página. Na abertura, **Continuar run** volta ao ponto exato. Cabe uma run por vez, e ela some quando o herói morre ou vence. Limpar os dados do navegador apaga a run.

## Como o ranking funciona

1. No fim da run, o botão **Registrar no GitHub** abre uma issue já preenchida. O jogador precisa de uma conta no GitHub e confirma o envio.
2. A Action `Ranking` refaz a run inteira a partir da semente e dos comandos, e calcula a pontuação. Pontuação digitada à mão não vale.
3. Se a run estiver entre as 5 melhores, a Action salva em `ranking.json`, responde com a posição e fecha a issue.
4. O jogo lê `ranking.json` e mostra as 5 melhores runs na abertura.

Se a branch `main` tiver proteção que impeça a Action de gravar, libere `github-actions[bot]`.

## Pontuação

| Item | Pontos |
| --- | --- |
| Experiência de cada inimigo vencido | x5 |
| Prata que sobrou | 1 por unidade |
| Cada mundo atravessado | 250 |
| Vencer Fenrir | 2000, mais 3000 menos 3 por segundo de jogo |

## Arquivos

- `engine.js`: regras do jogo. Usado pelo navegador e pela Action. Ao mudar uma regra, aumente `VERSION`.
- `game.js`, `style.css`, `index.html`: tela e controles.
- `scene.js`, `sprites.js`, `effects.js`: cenário, personagens e efeitos das habilidades.
- `ranking.js`, `config.js`: leitura do ranking e link de registro.
- `scripts/ranking.mjs`, `.github/workflows/ranking.yml`: conferência e gravação do top 5.
- `ranking.json`: as 5 melhores runs.
