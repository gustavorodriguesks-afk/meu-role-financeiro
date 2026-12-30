// Sincronização entre aparelhos pelo Firebase. 
// (A configuração web do Firebase é pública; quem protege os dados são as regras do Firestore.)
const FIREBASE = {
  apiKey: 'AIzaSyBvzRMT5c-ctuwdOt13OEeoVq6xueqGF6Q',
  authDomain: 'meu-role-financeiro.firebaseapp.com',
  projectId: 'meu-role-financeiro',
  storageBucket: 'meu-role-financeiro.firebasestorage.app',
  messagingSenderId: '1071250494398',
  appId: '1:1071250494398:web:109781a98f683c8bb01fef',
};
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const SYNC = 'meucaixa.sync';
let nuvem = null, usuario = null, situacao = 'Conectando…';

const estado = () => JSON.parse(localStorage.getItem(SYNC) || '{}');
const marcar = dados => localStorage.setItem(SYNC, JSON.stringify({ ...estado(), ...dados }));
const semDados = () => ['lanc', 'contas', 'trabalhos', 'fixos'].every(k => !db[k].length);

/* ---------- Acesso só para quem comprou ---------- */
// A lista fica no Firestore (compradores/<e-mail>) e só é editada pelo console; as regras repetem a trava na nuvem.
// O e-mail já liberado fica guardado no aparelho, para o app abrir na hora e também sem internet.
const ACESSO = 'meucaixa.acesso';
function travar(recado, email = '') {
  let tela = $('#trava');
  if (!tela) document.body.append(tela = Object.assign(document.createElement('div'), { id: 'trava' }));
  tela.innerHTML = `<div class="marca-app"><h1>Meu Rolê Financeiro</h1></div><p>${esc(recado)}</p>${email ? `<p><small>Conta: ${esc(email)}</small></p>` : ''}
    <button class="ok" data-a="${email ? 'sair' : 'entrar'}">${email ? 'Entrar com outra conta' : 'Entrar com Google'}</button>`;
}
const liberar = () => $('#trava')?.remove();
const PEDIDO = 'Entre com a conta Google que você informou na compra.';
if (!localStorage.getItem(ACESSO)) travar(PEDIDO);
acoes.entrar = () => alert('Sem conexão com o Google. Confira a internet e abra o app de novo.');

function cartaoSync() {
  if (!FIREBASE) return '';
  return `<h2>Sincronização</h2><div class="card">${usuario
    ? `Conectado como ${esc(usuario.email)}<small>${esc(situacao)}</small><div class="acoes">${botao('sair', '', 'Sair')}</div>`
    : `Entre com sua conta Google para ver os mesmos dados no celular e no computador.<div class="acoes">${botao('entrar', '', 'Entrar com Google', 'ok')}</div>`}</div>`;
}

/* ---------- Agenda do Google ---------- */
const FILA = 'meucaixa.agenda', CHAVE_AGENDA = 'meucaixa.agenda.chave';
const fila = () => JSON.parse(localStorage.getItem(FILA) || '{}');
const guardarFila = f => localStorage.setItem(FILA, JSON.stringify(f));
let pedirChave = null, enviandoAgenda = false, recadoAgenda = '';

// O identificador do evento sai do identificador do trabalho: assim dá para atualizar e apagar depois, em qualquer aparelho.
const idEvento = id => [...id].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');

// Sessão de 2 horas; sem horário, o dia inteiro. Lembrete 2 horas antes.
function evento(t) {
  const ini = new Date(`${t.data}T${t.hora || '12:00'}`), fim = new Date(ini), d2 = n => String(n).padStart(2, '0');
  if (t.hora) fim.setHours(fim.getHours() + 2); else fim.setDate(fim.getDate() + 1);
  const dia = d => `${d.getFullYear()}-${d2(d.getMonth() + 1)}-${d2(d.getDate())}`;
  const quando = d => t.hora ? { dateTime: `${dia(d)}T${d2(d.getHours())}:${d2(d.getMinutes())}:00`, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } : { date: dia(d) };
  return { status: 'confirmed', summary: 'Atendimento - ' + t.cliente, description: [t.desc, 'Valor combinado: ' + brl(t.total)].filter(Boolean).join('\n'),
    start: quando(ini), end: quando(fim), reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 120 }] } };
}

window.agendar = (id, t) => {
  // Lembrete de conta já vem pronto; atendimento é montado aqui.
  guardarFila({ ...fila(), [id]: t ? t.pronto || evento(t) : null });
  enviarAgenda();
};

window.avisoAgenda = () => {
  const n = Object.keys(fila()).length;
  if (!n && !recadoAgenda) return '';
  return `<div class="card">${esc(recadoAgenda || 'Agenda por atualizar.')}${n ? `<div class="acoes">${botao('agendaPendente', '', `Atualizar agenda (${n})`, 'ok')}</div>` : ''}</div>`;
};
acoes.agendaPendente = () => enviarAgenda();

async function gravarEvento(chave, id, corpo) {
  const base = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
  const pedir = (metodo, url, dados) => fetch(url, { method: metodo, headers: { Authorization: 'Bearer ' + chave, 'Content-Type': 'application/json' }, body: dados && JSON.stringify(dados) });
  const um = `${base}/${idEvento(id)}`;
  let r = await pedir(corpo ? 'PUT' : 'DELETE', um, corpo || undefined);
  if (corpo && r.status === 404) r = await pedir('POST', base, { ...corpo, id: idEvento(id) });
  // Apagar o que já não existe está certo.
  if (!r.ok && !(!corpo && (r.status === 404 || r.status === 410))) {
    if (r.status === 401) sessionStorage.removeItem(CHAVE_AGENDA);
    throw new Error(r.status);
  }
}

async function enviarAgenda() {
  if (enviandoAgenda) return;
  if (!usuario || !pedirChave) { recadoAgenda = 'Entre com o Google em Ajustes para usar a agenda.'; return void desenhar(); }
  enviandoAgenda = true;
  try {
    // A janela do Google precisa abrir logo depois do toque, por isso a chave é pedida antes de qualquer espera.
    const chave = await pedirChave();
    for (let id; (id = Object.keys(fila())[0]);) {
      const corpo = fila()[id];
      await gravarEvento(chave, id, corpo);
      const resto = fila();
      // Se mudou enquanto enviava, fica na fila para ir de novo.
      if (JSON.stringify(resto[id]) === JSON.stringify(corpo)) { delete resto[id]; guardarFila(resto); }
    }
    recadoAgenda = 'Agenda do Google atualizada ✓';
  } catch (e) {
    recadoAgenda = `Não consegui atualizar a agenda (${e.code || e.message}). Toque no botão para tentar de novo.`;
  }
  enviandoAgenda = false;
  desenhar();
}

const dizer = texto => { situacao = texto; desenhar(); };

async function enviar() {
  if (!usuario) return;
  const atualizado = Date.now();
  // A marca é guardada antes: a própria gravação volta pelo aviso da nuvem.
  marcar({ base: atualizado, pendente: false });
  try {
    await nuvem.setDoc(nuvem.ref(usuario.uid), { dados: JSON.stringify(db), atualizado });
    dizer('Tudo sincronizado.');
  } catch {
    marcar({ pendente: true });
    dizer('Não consegui enviar. Tento de novo na próxima mudança.');
  }
}

function receber(snap) {
  if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
  // Com um formulário aberto, espera fechar para não trocar os dados no meio da edição.
  if ($('#modal').open) return void setTimeout(() => receber(snap), 1000);
  if (!snap.exists()) return void enviar();
  const { dados, atualizado } = snap.data(), { base, pendente, uid } = estado();
  const conhecido = uid === usuario.uid ? base : undefined;
  if (atualizado === conhecido) return void (pendente ? enviar() : dizer('Tudo sincronizado.'));
  const local = JSON.stringify(db);
  const usarNuvem = dados === local || semDados() || (conhecido && !pendente)
    || confirm('Este aparelho e a nuvem têm dados diferentes.\n\nOK: usar os da nuvem.\nCancelar: manter os deste aparelho e enviar para a nuvem.');
  marcar({ uid: usuario.uid });
  if (!usarNuvem) return void enviar();
  if (dados !== local) {
    localStorage.setItem('meucaixa.v1.antes-da-nuvem', local);
    db = JSON.parse(dados);
    localStorage.setItem('meucaixa.v1', dados);
  }
  marcar({ base: atualizado, pendente: false });
  dizer('Tudo sincronizado.');
}

async function ligarSync() {
  const [app, auth, fs] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(`${SDK}firebase-${m}.js`)));
  const a = app.initializeApp(FIREBASE), conta = auth.getAuth(a), banco = fs.getFirestore(a);
  nuvem = { ref: uid => fs.doc(banco, 'usuarios', uid), setDoc: fs.setDoc };
  // true ou false quando o servidor responde; null sem internet (vale o que já estava guardado).
  const naLista = u => fs.getDocFromServer(fs.doc(banco, 'compradores', u.email))
    .then(d => d.exists(), e => e.code === 'permission-denied' ? false : null);
  acoes.entrar = () => auth.signInWithPopup(conta, new auth.GoogleAuthProvider())
    .catch(e => alert('Não consegui entrar: ' + e.code));
  acoes.sair = () => { sessionStorage.removeItem(CHAVE_AGENDA); auth.signOut(conta); };
  pedirChave = () => {
    const guardada = JSON.parse(sessionStorage.getItem(CHAVE_AGENDA) || 'null');
    if (guardada?.ate > Date.now()) return Promise.resolve(guardada.chave);
    const google = new auth.GoogleAuthProvider();
    google.addScope('https://www.googleapis.com/auth/calendar.events');
    google.setCustomParameters({ login_hint: usuario.email });
    return auth.reauthenticateWithPopup(usuario, google).then(r => {
      const chave = auth.GoogleAuthProvider.credentialFromResult(r).accessToken;
      // A chave do Google vale 1 hora.
      sessionStorage.setItem(CHAVE_AGENDA, JSON.stringify({ chave, ate: Date.now() + 55 * 60000 }));
      return chave;
    });
  };
  let parar;
  auth.onAuthStateChanged(conta, async u => {
    parar?.();
    parar = undefined;
    usuario = u;
    // Primeiro nome da conta, guardado para a saudação aparecer mesmo sem internet.
    const nome = u?.displayName?.trim().split(/\s+/)[0];
    if (nome) localStorage.setItem('meucaixa.nome', nome); else localStorage.removeItem('meucaixa.nome');
    situacao = 'Conectando…';
    desenhar();
    if (!u) { localStorage.removeItem(ACESSO); return travar(PEDIDO); }
    const pode = await naLista(u);
    if (usuario !== u) return;
    if (pode) localStorage.setItem(ACESSO, u.email);
    else if (pode === false || localStorage.getItem(ACESSO) !== u.email) {
      localStorage.removeItem(ACESSO);
      return travar(pode === false ? 'Este e-mail ainda não tem acesso. Fale com quem te vendeu o app.' : 'Não consegui conferir seu acesso. Confira a internet e abra de novo.', u.email);
    }
    liberar();
    parar = fs.onSnapshot(nuvem.ref(u.uid), { includeMetadataChanges: true }, receber,
      () => dizer('Sem acesso à nuvem. Confira a internet.'));
    desenhar();
  });
  window.aoSalvar = () => { marcar({ pendente: true }); enviar(); };
}

if (FIREBASE) ligarSync().catch(() => { situacao = 'Sem internet: usando os dados deste aparelho.'; });
