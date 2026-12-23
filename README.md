# Adota

Protótipo navegável de um aplicativo de adoção de animais. Roda no navegador,
sem servidor e sem instalação: são arquivos estáticos.

**Ver no ar:** https://rmanzarotto.github.io/adota/

## O que tem aqui

52 telas em três versões de cor (rosa, clássica branca e escura), com a
navegação real do projeto: baralho de animais, match e super match, cadastro
em quatro etapas, processo de adoção, doação, eventos e perfil. O painel ao
lado lista as telas e troca o tema. A tela do celular responde a toque,
arraste e transições como o aplicativo responderia.

A tese do produto é ser rápido na superfície e rigoroso embaixo. Adoção é
sempre gratuita, nenhum animal é vendido, e o dinheiro vai para ONGs com CNPJ
verificado e prestação de contas obrigatória.

## Como foi montado

As telas vêm do arquivo de design e são desenhadas por um renderizador
próprio, a partir de `dados.js`. A navegação não foi inventada no HTML: ela
sai das mesmas ligações do protótipo, com os mesmos destinos e as mesmas
transições.

| Arquivo | O que faz |
| --- | --- |
| `dados.js` | As 52 telas, nó a nó, mais ícones, ligações e as três paletas |
| `render.js` | Desenha uma tela a partir dos dados |
| `nav.js` | Motor de navegação, cabeçalho e barra de abas fixos |
| `anim.js` | Entradas, micro transições, Deu Match e Super Match |
| `vivo.js` | O que é interativo dentro de cada tela |
| `baralho.js` | Os 22 animais, filtros e cota de super match |
| `qa.js` | Bateria de conferência, 9 verificações em cada tela e tema |
| `personas.js` | Quatro personas sintéticas que percorrem os fluxos |

## Conferir sem ler o código

Abra o console do navegador e rode:

```js
await AdotaQA.rodar()        // 52 telas x 3 temas x 9 verificações
await AdotaQA.uma('17')      // uma tela só, no tema atual
await AdotaPersonas.rodar()  // as quatro personas percorrendo os fluxos
```

A bateria mede alvo de toque abaixo de 44 px, alvo coberto por outro, ação
desenhada sem toque, texto que vaza do quadro, tela sem saída e tema aplicado
errado. O resultado esperado é zero.

## Licença

As fotos dos animais e o projeto são de Rafael Manzarotto.
