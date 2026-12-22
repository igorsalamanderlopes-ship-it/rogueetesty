# Fimbulvetr

RPG roguelike por turnos com tema nórdico. Nove mundos gerados ao acaso, três classes, quatro armas, doze runas, três chefes e morte definitiva. HTML, CSS e JavaScript puros, sem instalação.

## Publicar

1. Crie um repositório **público** no GitHub e envie todos os arquivos desta pasta para a raiz dele, incluindo a pasta oculta `.github`.
2. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
3. Confira se **Issues** está ligado em **Settings > General > Features** e se **Actions** está permitido em **Settings > Actions > General**.
4. Abra `https://SEU_USUARIO.github.io/SEU_REPOSITORIO/`.

O jogo descobre o repositório pelo endereço. Com domínio próprio, preencha `config.js`.

## Como o ranking funciona

1. No fim da run, o botão **Registrar no GitHub** abre uma issue já preenchida. O jogador precisa de uma conta no GitHub e confirma o envio.
2. A Action `Ranking` refaz a run inteira a partir da semente e das ações, e calcula a pontuação. Pontuação digitada à mão não vale.
3. Se a run estiver entre as 5 melhores, a Action salva em `ranking.json`, responde com a posição e fecha a issue.
4. O jogo lê `ranking.json` e mostra as 5 melhores runs na abertura.

Se a branch `main` tiver proteção que impeça a Action de gravar, libere `github-actions[bot]`.

## Armas

| Arma | Golpe |
| --- | --- |
| Machado | Atinge também os dois lados do alvo com metade do dano |
| Lança | Alcança 2 casas e atravessa quem estiver na frente |
| Martelo | Metade dos golpes empurra o alvo e interrompe o ataque dele |
| Espada | +15% de chance de golpe crítico |

## Pontuação

| Item | Pontos |
| --- | --- |
| Experiência de cada inimigo vencido | x5 |
| Prata que sobrou | 1 por unidade |
| Cada mundo atravessado | 250 |
| Vencer Fenrir | 2000, mais 1 por turno abaixo de 3000 |

## Controles

| Ação | Teclado | Celular |
| --- | --- | --- |
| Mover e atacar | Setas, WASD ou clique no mapa | Direcional, deslizar ou tocar no mapa |
| Esquivar 2 casas | Shift com direção | Botão Esquiva e depois a direção |
| Esperar | Espaço | Botão central |
| Habilidade | E | Botão da habilidade |
| Hidromel | Q | Botão Hidromel |
| Escolher opção | 1, 2, 3 | Tocar |

## Arquivos

- `engine.js`: regras do jogo. Usado pelo navegador e pela Action. Ao mudar uma regra, aumente `VERSION`.
- `game.js`, `sprites.js`, `scene.js`, `style.css`, `index.html`: tela, arte e controles.
- `ranking.js`, `config.js`: leitura do ranking e link de registro.
- `scripts/ranking.mjs`, `.github/workflows/ranking.yml`: conferência e gravação do top 5.
- `ranking.json`: as 5 melhores runs.
