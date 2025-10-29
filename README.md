# PocketLoop

PocketLoop é um mini *music loop maker* que roda localmente em Node + Express com uma interface web leve.
Ele usa Web Audio API para gerar sons (sintetizados) e permite salvar/carregar sessões via API (em `data/sessions.json`).

## Como rodar

1. Copie o projeto para uma pasta `pocketloop/`.
2. Rode `npm install`.
3. Para desenvolvimento com recarga automática: `npm run dev` (usa nodemon).
4. Abra `http://localhost:3000` no navegador.

## Funcionalidades

- Grade de pads (4x8) onde cada célula representa uma batida.
- Controle de tempo (BPM).
- Escolha de timbres básicos (sine / square / sawtooth).
- Volume e master play/stop.
- Salvar sessão (nome + data) no backend.
- Listar, carregar e deletar sessões salvas.

## Notas técnicas

- Backend simples em Express que serve arquivos estáticos em `public/` e uma API REST para gerenciar sessões.
- As sessões são salvas em `data/sessions.json`.
- Implementado com Web Audio API — não precisa de samples.

## Estrutura
Veja os arquivos principais em `server.js` e `public/`.

Divirta-se e customize os timbres e padrões como quiser!
