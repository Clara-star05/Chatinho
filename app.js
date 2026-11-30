const socket = io({ maxHttpBufferSize: 3e6 });
const $ = (id) => document.getElementById(id);
const loginModal = $('loginModal'), loginForm = $('loginForm'), nameInput = $('nameInput');
const groupModal = $('groupModal'), groupForm = $('groupForm');
const messagesBox = $('messages'), messageInput = $('messageInput'), sendButton = $('sendButton');
const conversations = new Map();
let myName = '', currentId = 'geral', currentType = 'group', onlineUsers = [];

function initials(name) { return (name || '?').trim().split(/\s+/).slice(0,2).map(x => x[0]).join('').toUpperCase(); }
function toast(text) { const el = $('toast'); el.textContent = text; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2600); }
function ensureConversation(id, info) {
  if (!conversations.has(id)) conversations.set(id, { id, type: info.type, name: info.name, members: info.members || [], messages: [] });
  else Object.assign(conversations.get(id), info);
  return conversations.get(id);
}
ensureConversation('geral', { type: 'group', name: 'Geral', members: [] });
function renderConversations() {
  const list = $('conversationList'); list.replaceChildren();
  for (const conv of conversations.values()) {
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'conversation-item' + (conv.id === currentId ? ' selected' : '');
    const av = document.createElement('span'); av.className = 'avatar' + (conv.type === 'group' ? ' group-avatar' : ''); av.textContent = initials(conv.name);
    const copy = document.createElement('span'); copy.className = 'item-copy';
    const strong = document.createElement('strong'); strong.textContent = conv.name;
    const small = document.createElement('small'); const last = conv.messages.at(-1); small.textContent = last ? (last.text || '📷 Foto') : (conv.type === 'private' ? 'Conversa privada' : 'Grupo');
    copy.append(strong, small); btn.append(av, copy); btn.addEventListener('click', () => openConversation(conv.id)); list.append(btn);
  }
}
function renderPeople() {
  const list = $('peopleList'); list.replaceChildren();
  const others = onlineUsers.filter(u => u.id !== socket.id);
  $('onlineCount').textContent = onlineUsers.length;
  if (!others.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = 'Nenhuma outra pessoa online.'; list.append(p); }
  others.forEach(user => {
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'person-item';
    const av = document.createElement('span'); av.className = 'avatar'; av.textContent = initials(user.name);
    const copy = document.createElement('span'); copy.className = 'item-copy'; const strong = document.createElement('strong'); strong.textContent = user.name; const small = document.createElement('small'); small.textContent = '● Disponível'; small.style.color = '#168c65'; copy.append(strong, small); btn.append(av, copy); btn.addEventListener('click', () => startPrivate(user)); list.append(btn);
  });
  renderMemberChoices();
}
function renderMemberChoices() {
  const box = $('memberChoices'); box.replaceChildren();
  const others = onlineUsers.filter(u => u.id !== socket.id);
  if (!others.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = 'Não há outras pessoas online ainda.'; box.append(p); return; }
  others.forEach(user => { const label = document.createElement('label'); label.className = 'member-choice'; const input = document.createElement('input'); input.type = 'checkbox'; input.value = user.id; const span = document.createElement('span'); span.textContent = user.name; label.append(input, span); box.append(label); });
}
function renderMessages() {
  messagesBox.replaceChildren(); const conv = conversations.get(currentId);
  if (!conv || conv.messages.length === 0) { const welcome = document.createElement('div'); welcome.className = 'welcome'; const mark = document.createElement('div'); mark.className = 'welcome-mark'; mark.textContent = 'C'; const strong = document.createElement('strong'); strong.textContent = `Esta é a conversa ${conv?.name || ''}`; const p = document.createElement('p'); p.textContent = 'Envie uma mensagem ou uma foto para começar.'; welcome.append(mark, strong, p); messagesBox.append(welcome); return; }
  conv.messages.forEach(addMessageElement); messagesBox.scrollTop = messagesBox.scrollHeight;
}
function addMessageElement(msg) {
  const row = document.createElement('div'); row.className = 'message' + (msg.senderId === socket.id ? ' mine' : '');
  if (msg.senderId !== socket.id) { const author = document.createElement('span'); author.className = 'author'; author.textContent = msg.senderName; row.append(author); }
  if (msg.image) { const img = document.createElement('img'); img.src = msg.image; img.alt = msg.imageName || 'Imagem enviada'; row.append(img); }
  if (msg.text) { const text = document.createElement('div'); text.className = 'text'; text.textContent = msg.text; row.append(text); }
  const time = document.createElement('span'); time.className = 'time'; time.textContent = msg.time; row.append(time); messagesBox.append(row);
}
function openConversation(id) {
  const conv = conversations.get(id); if (!conv) return;
  currentId = id; currentType = conv.type;
  $('chatTitle').textContent = conv.name;
  $('chatSubtitle').textContent = conv.type === 'private' ? 'Conversa privada' : (id === 'geral' ? 'Conversa de toda a equipe' : 'Grupo');
  $('chatAvatar').textContent = initials(conv.name);
  renderConversations(); renderMessages();
  socket.emit('abrir-conversa', id, (result) => { if (!result?.ok) toast(result?.error || 'Não foi possível abrir a conversa.'); else { conv.messages = result.messages || []; renderMessages(); } });
}
function startPrivate(user) {
  socket.emit('criar-privada', user.id, (result) => {
    if (!result?.ok) return toast(result?.error || 'Não foi possível iniciar a conversa.');
    ensureConversation(result.id, { type: 'private', name: user.name, members: result.members, messages: result.messages || [] });
    openConversation(result.id);
  });
}
loginForm.addEventListener('submit', (e) => { e.preventDefault(); const name = nameInput.value.trim(); if (name.length < 2) { $('loginError').textContent = 'Digite pelo menos duas letras.'; return; } myName = name.slice(0,30); $('myName').textContent = myName; $('myAvatar').textContent = initials(myName); $('loginError').textContent = ''; socket.emit('entrar', myName, (result) => { if (!result?.ok) { $('loginError').textContent = result?.error || 'Não foi possível entrar. Tente novamente.'; return; } loginModal.classList.add('hidden'); $('headerOnline').textContent = '● conectado'; $('messageInput').disabled = false; sendButton.disabled = false; openConversation('geral'); }); });
socket.on('connect', () => { $('headerOnline').textContent = '● conectado'; if (myName && loginModal.classList.contains('hidden')) socket.emit('entrar', myName, () => {}); });
socket.on('disconnect', () => { $('headerOnline').textContent = '● reconectando...'; $('messageInput').disabled = true; sendButton.disabled = true; });
socket.on('connect_error', () => { $('headerOnline').textContent = '● sem conexão'; $('connectionError').textContent = 'Não foi possível conectar. Abra o chat por http://localhost:3000 com npm start em execução.'; });
socket.on('lista-usuarios', (users) => { onlineUsers = users; renderPeople(); });
socket.on('conversa-criada', (data) => { if (data.id === currentId) return; if (data.type === 'group') { ensureConversation(data.id, { type: 'group', name: data.name, members: data.members, messages: [] }); renderConversations(); toast(`Você foi adicionado ao grupo ${data.name}`); } });
socket.on('nova-mensagem', (msg) => { const conv = conversations.get(msg.conversationId); if (!conv) return; conv.messages.push(msg); if (currentId === msg.conversationId) { if (messagesBox.querySelector('.welcome')) messagesBox.replaceChildren(); addMessageElement(msg); messagesBox.scrollTop = messagesBox.scrollHeight; } renderConversations(); });
socket.on('aviso', (text) => { if (currentId === 'geral') { const notice = document.createElement('div'); notice.className = 'notice'; notice.textContent = text; messagesBox.append(notice); } });
$('newPrivate').addEventListener('click', () => { if (!onlineUsers.some(u => u.id !== socket.id)) toast('Espere outra pessoa entrar para iniciar uma conversa.'); else { const first = onlineUsers.find(u => u.id !== socket.id); startPrivate(first); } });
$('newGroup').addEventListener('click', () => { renderMemberChoices(); $('groupError').textContent = ''; $('groupName').value = ''; groupModal.classList.remove('hidden'); });
$('closeGroup').addEventListener('click', () => groupModal.classList.add('hidden'));
groupForm.addEventListener('submit', (e) => { e.preventDefault(); const name = $('groupName').value.trim(); const members = [...$('memberChoices').querySelectorAll('input:checked')].map(el => el.value); if (name.length < 2) { $('groupError').textContent = 'Digite um nome para o grupo.'; return; } if (!members.length) { $('groupError').textContent = 'Escolha pelo menos uma pessoa.'; return; } socket.emit('criar-grupo', { name, members }, (result) => { if (!result?.ok) { $('groupError').textContent = result?.error || 'Não foi possível criar o grupo.'; return; } ensureConversation(result.id, { type: 'group', name: result.name, members: result.members, messages: [] }); groupModal.classList.add('hidden'); openConversation(result.id); }); });
$('messageForm').addEventListener('submit', (e) => { e.preventDefault(); const text = messageInput.value.trim(); if (!text) return; socket.emit('enviar-mensagem', { conversationId: currentId, text }, (result) => { if (!result?.ok) toast(result?.error || 'Mensagem não enviada.'); }); messageInput.value = ''; });
$('photoButton').addEventListener('click', () => $('photoInput').click());
$('photoInput').addEventListener('change', () => { const file = $('photoInput').files[0]; if (!file) return; if (!file.type.startsWith('image/')) { toast('Escolha um arquivo de imagem.'); $('photoInput').value = ''; return; } if (file.size > 1.5 * 1024 * 1024) { toast('A foto precisa ter no máximo 1,5 MB.'); $('photoInput').value = ''; return; } const reader = new FileReader(); reader.onload = () => socket.emit('enviar-mensagem', { conversationId: currentId, text: '', image: reader.result, imageName: file.name }, (result) => { if (!result?.ok) toast(result?.error || 'Não foi possível enviar a foto.'); }); reader.onerror = () => toast('Não foi possível ler a imagem.'); reader.readAsDataURL(file); $('photoInput').value = ''; });
$('search').addEventListener('input', (e) => { const q = e.target.value.toLowerCase(); [...$('conversationList').children].forEach(el => el.style.display = el.textContent.toLowerCase().includes(q) ? 'flex' : 'none'); [...$('peopleList').children].forEach(el => el.style.display = el.textContent.toLowerCase().includes(q) ? 'flex' : 'none'); });
