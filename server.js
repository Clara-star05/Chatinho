const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 3e6 });
const PORT = process.env.PORT || 3000;
app.use(express.static(__dirname));
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));

const users = new Map(); // socket.id -> name
const conversations = new Map();
conversations.set('geral', { id: 'geral', type: 'group', name: 'Geral', members: null, messages: [] });
let groupCounter = 1;

function userList() { return [...users.entries()].map(([id, name]) => ({ id, name })); }
function emitUsers() { io.emit('lista-usuarios', userList()); }
function canAccess(socketId, conversationId) {
  if (conversationId === 'geral') return true;
  const conv = conversations.get(conversationId);
  return !!conv && conv.members && conv.members.has(socketId);
}
function sendHistory(socket, conv) { socket.emit('historico', { id: conv.id, messages: conv.messages }); }

io.on('connection', (socket) => {
  console.log('Conectado:', socket.id);
  socket.on('entrar', (receivedName, callback) => {
    const name = String(receivedName || '').trim().slice(0, 30);
    if (name.length < 2) return callback?.({ ok: false, error: 'Digite um nome com pelo menos duas letras.' });
    users.set(socket.id, name);
    socket.join('geral');
    emitUsers();
    socket.emit('aviso', `${name}, você entrou no Chatinho.`);
    callback?.({ ok: true });
  });

  socket.on('criar-privada', (targetId, callback) => {
    const myName = users.get(socket.id);
    const targetName = users.get(targetId);
    if (!myName || !targetName || targetId === socket.id) return callback?.({ ok: false, error: 'Essa pessoa não está disponível.' });
    const ids = [socket.id, targetId].sort();
    const id = `privada:${ids.join(':')}`;
    let conv = conversations.get(id);
    if (!conv) {
      conv = { id, type: 'private', name: targetName, members: new Set(ids), messages: [] };
      conversations.set(id, conv);
    }
    socket.join(id);
    const targetSocket = io.sockets.sockets.get(targetId);
    targetSocket?.join(id);
    callback?.({ ok: true, id, members: ids, messages: conv.messages });
  });

  socket.on('criar-grupo', (data, callback) => {
    const creator = users.get(socket.id);
    const name = String(data?.name || '').trim().slice(0, 40);
    const requested = Array.isArray(data?.members) ? data.members : [];
    if (!creator || name.length < 2) return callback?.({ ok: false, error: 'Informe um nome válido para o grupo.' });
    const memberIds = [...new Set([socket.id, ...requested.filter(id => users.has(id))])];
    if (memberIds.length < 2) return callback?.({ ok: false, error: 'Escolha pelo menos uma pessoa online.' });
    const id = `grupo:${groupCounter++}`;
    const conv = { id, type: 'group', name, members: new Set(memberIds), messages: [] };
    conversations.set(id, conv);
    memberIds.forEach(memberId => {
      const memberSocket = io.sockets.sockets.get(memberId);
      memberSocket?.join(id);
      if (memberId !== socket.id) memberSocket?.emit('conversa-criada', { id, type: 'group', name, members: memberIds });
    });
    callback?.({ ok: true, id, name, members: memberIds });
  });

  socket.on('abrir-conversa', (id, callback) => {
    const conv = conversations.get(String(id));
    if (!conv || !canAccess(socket.id, conv.id)) return callback?.({ ok: false, error: 'Você não tem acesso a essa conversa.' });
    socket.join(conv.id);
    callback?.({ ok: true, messages: conv.messages });
  });

  socket.on('enviar-mensagem', (data, callback) => {
    const id = String(data?.conversationId || '');
    const text = String(data?.text || '').trim().slice(0, 1000);
    const image = typeof data?.image === 'string' ? data.image : '';
    const imageName = String(data?.imageName || '').slice(0, 100);
    if (!users.has(socket.id) || !canAccess(socket.id, id)) return callback?.({ ok: false, error: 'Você não tem acesso a essa conversa.' });
    if (!text && !image) return callback?.({ ok: false, error: 'Escreva uma mensagem ou escolha uma foto.' });
    if (image && (!/^data:image\/(png|jpeg|jpg|gif|webp);base64,/.test(image) || image.length > 2.2e6)) return callback?.({ ok: false, error: 'Imagem inválida ou muito grande.' });
    const conv = conversations.get(id);
    const message = { conversationId: id, senderId: socket.id, senderName: users.get(socket.id), text, image, imageName, time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) };
    conv.messages.push(message);
    if (conv.messages.length > 150) conv.messages.shift();
    io.to(id).emit('nova-mensagem', message);
    callback?.({ ok: true });
  });

  socket.on('disconnect', () => {
    const name = users.get(socket.id);
    users.delete(socket.id);
    emitUsers();
    if (name) io.to('geral').emit('aviso', `${name} saiu do Chatinho.`);
    console.log('Desconectado:', name || socket.id);
  });
});

server.listen(PORT, '0.0.0.0', () => console.log(`Chatinho funcionando em http://localhost:${PORT}`));
