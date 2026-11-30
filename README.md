# Chatinho

Chat simples inspirado no WhatsApp, feito com Node.js, Express, HTTP e Socket.IO.

## Executar localmente
1. Abra esta pasta no VS Code.
2. No terminal, execute `npm install`.
3. Execute `npm start`.
4. Abra `http://localhost:3000` (não abra o index.html diretamente).
5. Para testar, abra o mesmo endereço em duas abas/janelas e entre com nomes diferentes.

## Recursos
- Conversa geral para todos os usuários online.
- Conversas privadas entre duas pessoas online.
- Criação de grupos com pessoas online.
- Envio de mensagens e fotos (até 1,5 MB).
- Histórico temporário mantido enquanto o servidor estiver ligado.

## Publicar no Render
- Crie um Web Service ligado ao repositório GitHub.
- Build Command: `npm install`
- Start Command: `npm start`

## Limitações desta versão
As conversas e fotos ficam em memória no servidor. Se o servidor reiniciar, o histórico é apagado. O projeto ainda não tem cadastro/senha, autenticação segura nem banco de dados. Conversas privadas e grupos funcionam entre usuários conectados no momento; para uso real, adicione autenticação e armazenamento persistente.


## Correção de entrada
A confirmação de entrada foi alinhada entre o navegador e o servidor. Após substituir os arquivos:
1. Pare o servidor com Ctrl+C.
2. Execute `npm start` novamente.
3. Abra `http://localhost:3000` (não abra o index.html diretamente).
