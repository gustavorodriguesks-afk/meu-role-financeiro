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

function cartaoSync() {
  if (!FIREBASE) return '';
  return `<h2>Sincronização</h2><div class="card">${usuario
    ? `Conectado como ${esc(usuario.email)}<small>${esc(situacao)}</small><div class="acoes">${botao('sair', '', 'Sair')}</div>`
    : `Entre com sua conta Google para ver os mesmos dados no celular e no computador.<div class="acoes">${botao('entrar', '', 'Entrar com Google', 'ok')}</div>`}</div>`;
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
  acoes.entrar = () => auth.signInWithPopup(conta, new auth.GoogleAuthProvider())
    .catch(e => alert('Não consegui entrar: ' + e.code));
  acoes.sair = () => auth.signOut(conta);
  let parar;
  auth.onAuthStateChanged(conta, u => {
    parar?.();
    usuario = u;
    // Primeiro nome da conta, guardado para a saudação aparecer mesmo sem internet.
    const nome = u?.displayName?.trim().split(/\s+/)[0];
    if (nome) localStorage.setItem('meucaixa.nome', nome); else localStorage.removeItem('meucaixa.nome');
    situacao = 'Conectando…';
    if (u) parar = fs.onSnapshot(nuvem.ref(u.uid), { includeMetadataChanges: true }, receber,
      () => dizer('Sem acesso à nuvem. Confira a internet.'));
    desenhar();
  });
  window.aoSalvar = () => { marcar({ pendente: true }); enviar(); };
}

if (FIREBASE) ligarSync().catch(() => { situacao = 'Sem internet: usando os dados deste aparelho.'; });
