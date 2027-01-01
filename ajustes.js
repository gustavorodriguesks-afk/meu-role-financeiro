// Aba Ajustes: aparência, foto de fundo, sons, categorias, suporte e zerar o app.
const SUPORTE = 'meurolefinanceiro@gmail.com';
const FOTO = 'meucaixa.foto';
// Cores de cada tema. O primeiro é o visual original.
const TEMAS = {
  esmeralda: { nome: 'Esmeralda', topo: '#0f4a3c', bg: '#0a2b25', fundo: '#06150f', card: '#06150f', linha: '#2b6353', txt: '#effaf5', fraco: '#9cc3b5', cor: '#e2c275' },
  meianoite: { nome: 'Meia-noite', topo: '#163a63', bg: '#0d2240', fundo: '#060f1e', card: '#08152a', linha: '#2c4f7c', txt: '#eef4ff', fraco: '#9fb6d6', cor: '#7cc4ff' },
  roxo: { nome: 'Roxo', topo: '#3b2163', bg: '#25143f', fundo: '#12091f', card: '#170c29', linha: '#513481', txt: '#f6f0ff', fraco: '#bfacdc', cor: '#c9a2ff' },
  rosa: { nome: 'Rosa', topo: '#6b1f45', bg: '#3f122a', fundo: '#1d0813', card: '#260b19', linha: '#83345c', txt: '#fff0f6', fraco: '#dcaac2', cor: '#ff9fc4' },
  grafite: { nome: 'Grafite', topo: '#2b2f33', bg: '#1b1e21', fundo: '#0e0f11', card: '#121416', linha: '#43494f', txt: '#f2f3f4', fraco: '#a9b0b7', cor: '#ffb454' },
  claro: { nome: 'Claro', topo: '#0f4a3c', bg: '#eef4f1', fundo: '#dde9e3', card: '#ffffff', linha: '#c3d8ce', txt: '#10241e', fraco: '#56756a', cor: '#8a6414' }
};
const CORES = { txt: 'Letras', card: 'Cards', cor: 'Destaque' };
const temaAtual = () => TEMAS[db.ajustes?.tema] ? db.ajustes.tema : 'esmeralda';
const corAtual = k => db.ajustes?.[k] || TEMAS[temaAtual()][k];
const hex = v => /^#[0-9a-f]{6}$/i.test(v);

function aplicarTema() {
  const tema = temaAtual(), raiz = document.documentElement;
  const cores = { ...TEMAS[tema] };
  for (const k in CORES) if (hex(db.ajustes?.[k])) cores[k] = db.ajustes[k];
  if (hex(db.ajustes?.txt)) cores.fraco = `color-mix(in srgb, ${cores.txt} 68%, ${cores.card})`;
  for (const [k, v] of Object.entries(cores)) if (k !== 'nome') raiz.style.setProperty('--' + k, v);
  // Texto em cima da cor de destaque: escuro ou claro, conforme a cor escolhida.
  const [r, g, b] = [1, 3, 5].map(i => parseInt(cores.cor.slice(i, i + 2), 16));
  raiz.style.setProperty('--sobre', r * 299 + g * 587 + b * 114 > 135000 ? '#1a1205' : '#ffffff');
  raiz.classList.toggle('claro', tema === 'claro');
  // Cada aba pode ter a sua foto; sem ela, vale a foto de todas. O Cartão segue o Extrato.
  const foto = localStorage.getItem(FOTO + '.' + (aba === 'cartao' ? 'lanc' : aba)) || localStorage.getItem(FOTO);
  raiz.classList.toggle('com-foto', !!foto);
  if (foto) raiz.style.setProperty('--foto', `url("${foto}")`); else raiz.style.removeProperty('--foto');
  document.querySelector('meta[name="theme-color"]').content = cores.topo;
}

// A foto fica só neste aparelho e é reduzida para caber no armazenamento.
function escolherFoto(chaveFoto) {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
  i.onchange = async () => {
    try {
      const img = await createImageBitmap(i.files[0]);
      const k = Math.min(1, 1080 / Math.max(img.width, img.height));
      const tela = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
      localStorage.setItem(chaveFoto, tela.toDataURL('image/jpeg', .7));
    } catch { return alert('Não consegui guardar essa foto. Tente outra ou remova alguma foto de fundo.'); }
    desenhar();
  };
  i.click();
}
const chavesFoto = () => [FOTO, ...Object.keys(ABAS).map(k => FOTO + '.' + k)];

const TIPOS = { saida: 'Saída', entrada: 'Entrada' };
const minhasCategorias = () => Object.entries(db.categorias || {}).flatMap(([t, areas]) => Object.entries(areas).flatMap(([a, l]) => l.map(c => ({ t, a, c }))));

ABAS.ajustes = 'Ajustes';
ICONES.ajustes = '⚙️';

/* ---------- tela em lista, com subpáginas ---------- */
const TRACOS = {
  tema: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/>',
  cores: '<path d="M12 3s6 6.4 6 10.5a6 6 0 0 1-12 0C6 9.4 12 3 12 3z"/>',
  foto: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
  som: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
  categoria: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
  personalizar: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  conta: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-6 8-6s7 1.5 8 6"/>',
  baixar: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  subir: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
  tutorial: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5z"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 7 9-7"/>',
  copiar: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>',
  lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  letra: '<path d="M4 19l6-14 6 14M6.5 14h7M17 19v-6h4v6M17 16h4"/>',
  sino: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
  cadeado: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
};
const desenho = nome => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRACOS[nome]}</svg>`;
const linha = (icone, titulo, acao, { sub = '', fim = '›', v = '', cls = '' } = {}) =>
  `<button type="button" class="item-aj ${cls}" data-a="${acao}" data-v="${esc(v)}">${desenho(icone)}<span>${titulo}${sub ? `<small>${esc(sub)}</small>` : ''}</span><em>${fim}</em></button>`;
const chave = on => `<b class="chave ${on ? 'on' : ''}" role="switch" aria-checked="${!!on}"></b>`;
const grupo = (titulo, itens) => `<h2>${titulo}</h2><div class="grupo">${itens}</div>`;
let pagina = '', alvo = 'cor';

// Paleta completa: cinzas e 11 matizes, do mais claro ao mais escuro.
function hsl(h, s, l) {
  const f = n => {
    const k = (n + h / 30) % 12, c = l / 100 - s / 100 * Math.min(l, 100 - l) / 100 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return '#' + f(0) + f(8) + f(4);
}
const CINZAS = [100, 90, 74, 56, 38, 22, 8];
const MATIZES = [0, 24, 42, 54, 90, 145, 178, 205, 232, 272, 328];
const PALETA = [92, 82, 70, 56, 42, 28, 14].flatMap((l, i) => [hsl(0, 0, CINZAS[i]), ...MATIZES.map(h => hsl(h, 78, l))]);

// Temas salvos pela pessoa: ficam junto dos dados, então vão para a nuvem e para o backup.
const meusTemas = () => (db.meusTemas || []).filter(m => TEMAS[m.ajustes?.tema]);
const coresDe = a => Object.keys(CORES).map(k => (a?.[k] || TEMAS[TEMAS[a?.tema] ? a.tema : 'esmeralda'][k]).toLowerCase()).join();
const igual = a => a.tema === temaAtual() && coresDe(a) === coresDe(db.ajustes);
const cartaoTema = (acao, v, t, nome, on) =>
  `<button type="button" data-a="${acao}" data-v="${v}" class="${on ? 'on' : ''}" style="background:linear-gradient(160deg,${esc(t.topo)},${esc(t.bg)});color:${t.bg === '#eef4f1' ? '#10241e' : '#fff'}"><i style="background:${esc(t.card)}"></i><i style="background:${esc(t.txt)}"></i><i style="background:${esc(t.cor)}"></i><span>${nome}</span></button>`;
const previa = () => `<div class="previa" aria-hidden="true"><small>Meu saldo</small><b>R$ 1.250,00</b><div><span>Aluguel</span><em>R$ 800,00</em></div><u></u></div>`;
// A entrada animada só acontece ao abrir a aba ou uma subpágina, não a cada toque.
let entrando = true;

const voltar = titulo => `<div class="voltar"><button type="button" data-a="pagina" data-v="">‹ Ajustes</button><b>${titulo}</b></div>`;
const PAGINAS = {
  tema: () => voltar('Tema') + previa() +
    `<h2>Prontos</h2><div class="temas">${Object.entries(TEMAS).map(([k, t]) => cartaoTema('tema', k, t, t.nome, igual({ tema: k }))).join('')}</div>
    <h2>Meus temas</h2>${meusTemas().length ? `<div class="temas">${meusTemas().map(m => `<div class="meu">${cartaoTema('usarTema', m.id, { ...TEMAS[m.ajustes.tema], ...m.ajustes }, esc(m.nome), igual(m.ajustes))}<button type="button" class="tirar" data-a="apagarTema" data-v="${m.id}" aria-label="Apagar tema">✕</button></div>`).join('')}</div>` : '<p class="fraco">Monte suas cores em “Cores” e guarde aqui com o nome que quiser.</p>'}
    <button type="button" class="ok salvar-tema" data-a="salvarTema">＋ Salvar as cores de agora como meu tema</button>`,
  cores: () => voltar('Cores') + `<div class="alvos">${Object.entries(CORES).map(([k, t]) =>
      `<button data-a="alvo" data-v="${k}" class="${k === alvo ? 'on' : ''}"><i style="background:${esc(corAtual(k))}"></i>${t}</button>`).join('')}</div>
    <div class="paleta">${PALETA.map(c => `<button data-a="cor" data-v="${c}" class="${c === corAtual(alvo).toLowerCase() ? 'on' : ''}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}</div>
    <div class="grupo"><label class="item-aj">${desenho('cores')}<span>Outra cor<small>Escolha qualquer tom</small></span><input type="color" data-cor="${alvo}" value="${esc(corAtual(alvo))}"></label>
      ${linha('subir', 'Voltar às cores do tema', 'coresPadrao', { fim: '' })}</div>`,
  fundo: () => voltar('Fundo das telas') + [['', 'Todas as abas'], ...Object.entries(ABAS).filter(([k]) => k !== 'cartao')].map(([k, nome]) => {
    const chaveFoto = k ? FOTO + '.' + k : FOTO, tem = localStorage.getItem(chaveFoto);
    return `<div class="grupo">${linha('foto', nome, 'porFoto', { v: chaveFoto, sub: tem ? 'Toque para trocar' : k ? 'Usa a de todas as abas' : 'Vale para as abas sem foto própria' })}${tem ? linha('lixo', 'Remover foto', 'tirarFoto', { v: chaveFoto, fim: '' }) : ''}</div>`;
  }).join('') + '<p class="fraco">As fotos ficam só neste aparelho.</p>',
  categorias: () => voltar('Categorias') + `<div class="grupo">${minhasCategorias().map(({ t, a, c }) =>
      `<div class="item-aj">${desenho('categoria')}<span>${esc(c)}<small>${TIPOS[t]} · ${esc(AREAS[a])}</small></span><button type="button" class="apagar" data-a="tirarCategoria" data-v="${t}|${a}" data-id="${esc(c)}" aria-label="Apagar categoria">${desenho('lixo')}</button></div>`).join('')
      || '<p class="nenhuma">Você ainda não criou categorias. As do app continuam disponíveis.</p>'}</div>
    <div class="grupo">${linha('categoria', 'Nova categoria', 'novaCategoria', { fim: '+' })}</div>`
};

const sec = (tipo, titulo, itens) => `<h2>${titulo}</h2><div class="grupo ${tipo}">${itens}</div>`;
// Avisos resolvidos na própria tela, sem abrir janela.
const cartaoAvisos = () => {
  const dias = diasAviso(), fora = avisosDesligados();
  return `<div class="item-aj">${desenho('sino')}<span>Avisar antes de vencer<small>${dias} ${dias > 1 ? 'dias' : 'dia'} antes</small></span>
    <div class="passos"><button type="button" data-a="mudarDias" data-v="-1" aria-label="Um dia a menos" ${dias <= 1 ? 'disabled' : ''}>−</button><b>${dias}</b><button type="button" data-a="mudarDias" data-v="1" aria-label="Um dia a mais" ${dias >= 15 ? 'disabled' : ''}>＋</button></div></div>
  <div class="fichas"><small>Toque para ligar ou desligar os avisos do sino</small>${TIPOS_AVISO.filter(([k]) => k !== 'clientes' || agendaPaga()).map(([k, nome]) =>
    `<button type="button" data-a="ligarAviso" data-v="${k}" class="${fora.includes(k) ? '' : 'on'}" aria-pressed="${!fora.includes(k)}">${ICONE_AVISO[k]} ${nome}</button>`).join('')}</div>`;
};
const ultimoBackup = () => {
  const quando = Number(localStorage.getItem('meucaixa.backup'));
  if (!quando) return 'Você ainda não fez nenhum';
  const dias = Math.floor((Date.now() - quando) / 864e5);
  return dias < 1 ? 'Último: hoje' : `Último: há ${dias} ${dias > 1 ? 'dias' : 'dia'}`;
};

telas.ajustes = () => {
  const classe = entrando ? 'aj entra' : 'aj';
  entrando = false;
  if (PAGINAS[pagina]) return `<div class="${classe}">${PAGINAS[pagina]()}</div>`;
  const quem = localStorage.getItem('meucaixa.apelido') || localStorage.getItem('meucaixa.nome') || '';
  const som = localStorage.getItem('meucaixa.som') !== 'nao';
  const temSync = typeof usuario !== 'undefined';
  return `<div class="${classe}"><div class="vitrine"><div class="quem"><i>${esc((quem[0] || '$').toUpperCase())}</i><div><b>${quem ? esc(quem) : 'Seu app'}</b><small>Deixe com a sua cara</small></div></div>
    <div class="trocar">${Object.entries(TEMAS).map(([k, t]) => `<button type="button" data-a="tema" data-v="${k}" class="${k === temaAtual() ? 'on' : ''}" style="background:linear-gradient(135deg,${t.topo} 50%,${t.cor} 50%)" aria-label="Tema ${t.nome}"></button>`).join('')}</div></div>` +
    sec('cara', 'Aparência',
      linha('tema', 'Tema', 'pagina', { v: 'tema', fim: TEMAS[temaAtual()].nome + ' ›' }) +
      linha('cores', 'Cores', 'pagina', { v: 'cores', fim: Object.keys(CORES).map(k => `<i style="background:${esc(corAtual(k))}"></i>`).join('') + ' ›' }) +
      linha('foto', 'Fundo das telas', 'pagina', { v: 'fundo', sub: 'Uma foto para todas ou uma por aba' })) +
    sec('avisos', 'Avisos', cartaoAvisos()) +
    sec('uso', 'Do seu jeito',
      linha('conta', 'Como quer ser chamado', 'apelido', { fim: esc(quem) + ' ›' }) +
      linha('letra', 'Letra grande', 'letra', { sub: 'Texto maior em todo o app', fim: chave(localStorage.getItem('meucaixa.letra')) }) +
      linha('som', 'Sons', 'som', { sub: 'Ao abrir e ao tocar', fim: chave(som) }) +
      linha('cadeado', 'Bloquear o app', 'bloqueio', { sub: 'Senha ou digital, só neste aparelho', fim: chave(localStorage.getItem('meucaixa.senha')) })) +
    sec('uso', 'Organização',
      linha('categoria', 'Categorias', 'pagina', { v: 'categorias', sub: minhasCategorias().length ? `${minhasCategorias().length} criadas por você` : 'Crie as suas' }) +
      linha('personalizar', 'Cartões e trabalho', 'personalizar', { sub: [db.config.cartao1, db.config.cartao2, db.config.trabalho].filter(Boolean).join(' · ') })) +
    sec('dados', 'Conta e dados',
      (temSync ? (usuario
        ? linha('conta', 'Sair da conta', 'sair', { sub: usuario.email + ' · ' + situacao, fim: '<u class="ponto"></u>' })
        : linha('conta', 'Entrar com Google', 'entrar', { sub: 'Os mesmos dados no celular e no computador' })) : '') +
      `<div class="numeros">${[[db.lanc.length, 'lançamentos'], [db.contas.length, 'contas'], ...(agendaPaga() ? [[db.trabalhos.length, 'clientes']] : [])].map(([n, t]) => `<div><b>${n}</b><small>${t}</small></div>`).join('')}</div>` +
      linha('baixar', 'Baixar backup', 'exportar', { sub: ultimoBackup(), fim: '' }) +
      linha('subir', 'Restaurar backup', 'importar', { sub: 'Traz de volta um arquivo salvo', fim: '' })) +
    `<h2>Ajuda</h2><div class="atalhos">${[['tutorial', 'Tutorial', 'tutorial'], ['categoria', 'Guia completo', 'guia'], ['subir', 'Indicar o app', 'indicar'], ['email', 'Suporte', 'suporte'], ['copiar', 'Copiar e-mail', 'copiarSuporte']]
      .map(([ic, t, a]) => `<button type="button" data-a="${a}">${desenho(ic)}<span>${t}</span></button>`).join('')}</div>` +
    `<div class="grupo">${linha('lixo', 'Zerar o app', 'zerar', { sub: 'Apaga tudo e deixa como novo', fim: '', cls: 'perigo' })}</div></div>`;
};

/* ---------- preferências deste aparelho ---------- */
const ler = k => localStorage.getItem('meucaixa.' + k);
const guardar = (k, v) => v ? localStorage.setItem('meucaixa.' + k, v) : localStorage.removeItem('meucaixa.' + k);
const INDICACAO = 'Uso o Meu Rolê Financeiro para ver quanto sobra no mês antes de gastar. Dá uma olhada: https://meurolefinanceiro.web.app';
const letra = () => document.documentElement.classList.toggle('letra-grande', ler('letra') === 'grande');
letra();
// Lembrete de cópia: conta 30 dias desde o último backup, ou desde que o lembrete chegou ao aparelho.
if (!ler('backup')) guardar('backup', String(Date.now()));
const inicioSemLembrete = telas.inicio;
telas.inicio = () => (temDados() && Date.now() - Number(ler('backup')) > 30 * 864e5
  ? `<div class="card linha lembra-backup"><div><b>💾 Guarde uma cópia</b><small>Faz mais de um mês sem backup.</small></div><div class="botoes-mini">${botao('backupDepois', '', 'Depois')}${botao('exportar', '', 'Baixar', 'ok')}</div></div>` : '') + inicioSemLembrete();
const exportarSemData = acoes.exportar;
acoes.exportar = () => { exportarSemData(); guardar('backup', String(Date.now())); desenhar(); };

/* ---------- bloqueio por senha ou digital ---------- */
const aleatorio = n => crypto.getRandomValues(new Uint8Array(n));
const emTexto = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const resumoSenha = async (senha, sal) => emTexto(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sal + senha)));
const temDigital = async () => !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
async function cadastrarDigital() {
  try {
    const c = await navigator.credentials.create({ publicKey: {
      challenge: aleatorio(32), rp: { name: 'Meu Rolê Financeiro' }, user: { id: aleatorio(16), name: 'meu-role', displayName: 'Meu Rolê' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
    guardar('digital', emTexto(c.rawId));
  } catch { guardar('digital', ''); } // recusou: fica só a senha
}
const abrirCadeado = () => $('#cadeado')?.remove();
async function usarDigital() {
  try {
    await navigator.credentials.get({ publicKey: { challenge: aleatorio(32), userVerification: 'required', timeout: 60000,
      allowCredentials: [{ type: 'public-key', id: Uint8Array.from(atob(ler('digital')), c => c.charCodeAt(0)) }] } });
    abrirCadeado();
  } catch { /* cancelou: segue pela senha */ }
}
function trancar() {
  if (!ler('senha') || $('#cadeado')) return;
  if ($('#modal').open) $('#modal').close();
  const tela = Object.assign(document.createElement('div'), { id: 'cadeado' });
  tela.innerHTML = `<div class="marca-app"><h1>Meu Rolê Financeiro</h1></div><p>Digite sua senha de 4 números</p>
    <input id="senha" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="Senha">
    <p class="erro"></p>${ler('digital') ? '<button class="ok" data-a="digital">👆 Usar digital</button>' : ''}<button data-a="esqueci">Esqueci a senha</button>`;
  document.body.append(tela);
  tela.querySelector('input').oninput = async e => {
    if (e.target.value.length < 4) return;
    const [sal, certo] = ler('senha').split(':');
    if (await resumoSenha(e.target.value, sal) === certo) return abrirCadeado();
    e.target.value = '';
    tela.querySelector('.erro').textContent = 'Senha errada.';
  };
  if (ler('digital')) usarDigital();
}
let saiuEm = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saiuEm = Date.now();
  else if (saiuEm && Date.now() - saiuEm > 60000) trancar();
});
trancar();

Object.assign(acoes, {
  letra: () => { guardar('letra', ler('letra') ? '' : 'grande'); letra(); desenhar(); },
  apelido: () => abrir('Como quer ser chamado', campo('nome', 'Nome ou apelido', ler('apelido') || ler('nome') || '', 'maxlength="20"'), d => { guardar('apelido', d.nome.trim()); }),
  diasAviso: () => { guardar('aviso', String({ 1: 3, 3: 5, 5: 7, 7: 1 }[diasAviso()])); desenhar(); },
  bloqueio: () => {
    if (ler('senha')) { guardar('senha', ''); guardar('digital', ''); return desenhar(); }
    const numeros = (nome, rotulo) => campo(nome, rotulo, '', 'type="password" inputmode="numeric" maxlength="4" autocomplete="off" required');
    abrir('Bloquear o app', numeros('a', 'Crie uma senha de 4 números') + numeros('b', 'Repita a senha'), d => {
      if (!/^\d{4}$/.test(d.a)) return 'A senha precisa ter 4 números.';
      if (d.a !== d.b) return 'As duas senhas não são iguais.';
      const sal = emTexto(aleatorio(12));
      resumoSenha(d.a, sal).then(async r => {
        guardar('senha', sal + ':' + r);
        if (await temDigital()) await cadastrarDigital();
        desenhar();
      });
    });
  },
  digital: () => usarDigital(),
  esqueci: () => {
    if (!confirm('Para tirar o bloqueio, você vai sair da conta e entrar de novo com o Google. Continuar?')) return;
    guardar('senha', ''); guardar('digital', '');
    localStorage.removeItem('meucaixa.acesso');
    abrirCadeado();
    acoes.sair?.();
    location.reload();
  },
  backupDepois: () => { guardar('backup', String(Date.now() - 23 * 864e5)); desenhar(); },
  indicar: () => window.open('https://wa.me/?text=' + encodeURIComponent(INDICACAO), '_blank'),
});

/* ---------- tutorial do primeiro acesso ---------- */
const VISTO = 'meucaixa.tutorial';
// Exemplos de tela desenhados com valores inventados.
const ex = (...linhas) => `<div class="exemplo" aria-hidden="true"><em>Exemplo</em>${linhas.join('')}</div>`;
const reg = (nome, sub, valor, cls = '') => `<div class="reg"><span>${nome}${sub ? `<small>${sub}</small>` : ''}</span><b class="${cls}">${valor}</b></div>`;
const PASSOS = [
  { titulo: 'Bem-vindo ao Meu Rolê', icone: "💰", area: "Comece aqui",
    para: "Anotar tudo num lugar só mostra quanto você tem de verdade, o que ainda vai pagar e quanto pode gastar sem aperto.", resumo: 'Seu dinheiro, suas contas e seus clientes em um só lugar. Veja como cada parte funciona.',
    exemplo: `<div class="mapa">${[['🏠', 'Início'], ['📋', 'Extrato'], ['🧾', 'Contas'], ['🧰', 'Ferramentas'], ['⚙️', 'Ajustes']].map(([e, t]) => `<div><span class="emoji">${e}</span>${t}</div>`).join('')}</div>`,
    itens: [['conta', 'É só seu', 'Cada pessoa entra com a própria conta Google e vê apenas os próprios dados.'],
      ['subir', 'Em qualquer aparelho', 'O que você lança no celular aparece no computador.']],
    dica: 'As abas ficam no rodapé da tela.' },
  // Início em três passos. Os textos seguem os cálculos de telas.inicio, em app.js: mudou lá, mude aqui.
  { titulo: 'Início: seu dinheiro', icone: "👛", area: "Início · 1 de 3",
    para: "Responde à primeira pergunta do dia: quanto vai sobrar e quanto dinheiro eu tenho agora?",
    como: ["Toque no ✏️ do dinheiro digital e informe o saldo do banco.", "Faça o mesmo no dinheiro físico, contando o que tem em mãos.", "Daí em diante o app soma e desconta sozinho o que você lançar."], resumo: 'O topo mostra quanto sobra, e logo abaixo as próximas contas.',
    exemplo: ex('<small>Meu saldo</small><div class="alto">R$ 1.850,00</div>', '<div class="medidor"><i style="width:40%"></i></div>',
      reg('📲 Dinheiro digital', '', 'R$ 1.600,00'), reg('💵 Dinheiro físico', '', 'R$ 250,00')),
    itens: [['conta', 'Meu saldo', 'É o dinheiro digital somado ao físico. Compra no cartão só sai daqui quando você paga a fatura.'],
      ['foto', 'Dinheiro digital', 'O que está no banco ou na conta: Pix, transferência e débito.'],
      ['categoria', 'Dinheiro físico', 'As notas e moedas que você tem em mãos.'],
      ['subir', 'Saque e depósito', 'O botão 🔁 entre os dois passa o dinheiro de um para o outro sem contar como gasto. Dá para sacar ou depositar tudo num toque.'],
      ['subir', 'Barrinha', 'Mostra a porcentagem do dinheiro do mês que já saiu.'],
      ['personalizar', 'Lápis ✏️', 'Corrige quanto você tem hoje, no digital ou no físico.'],
      ['copiar', 'Próximas contas', 'As 3 que vencem primeiro. “Ver todas” abre a aba Contas.'],
      ['tema', 'Olho', 'No topo, esconde os seus saldos de quem estiver olhando. As contas continuam à mostra.']],
    dica: 'Ao olhar um mês que já passou, o saldo mostra como o dinheiro ficou no fim dele.' },
  { titulo: 'Início: quanto sobra', icone: "🧮", area: "Início · 2 de 3",
    para: "Mostra se o dinheiro dá para pagar o mês. Na prática: com R$ 1.850 e R$ 1.050 para pagar, sobram R$ 800.",
    como: ["Olhe o sino 🔔 no alto: ele mostra o que está atrasado.", "Em “Você deve”, veja o total que ainda falta pagar no mês.", "Logo abaixo, veja quanto sobra depois de pagar."], resumo: 'O que você deve e o que sobra, num card só.',
    exemplo: ex(reg('Você deve em dezembro', 'Cartões R$ 350,00 · Contas R$ 700,00', 'R$ 1.050,00'), reg('<b>Depois de pagar tudo do mês</b>', '', 'R$ 800,00', 'pos')),
    itens: [['conta', 'Meu saldo', 'O dinheiro que você tem, o número grande do topo.'],
      ['tutorial', 'Quanto sobra', 'O número grande do card “Você deve”: é o saldo menos o que falta pagar. Se não der, ele fica vermelho.'],
      ['som', 'Você deve', 'Faturas dos cartões em aberto mais as suas contas ainda não pagas, inclusive as atrasadas de meses anteriores. As de quem divide com você não entram.'],
      ['copiar', 'Avisos', 'A próxima fatura a vencer aparece acima das próximas contas. Os atrasos ficam no sino.'],
      ['tutorial', 'Calendário', 'Em Ferramentas. Toque num dia para ver as contas a pagar (dourado) e os clientes marcados (azul).'],
      ['subir', 'Meu salário', 'Em Ferramentas, informe o valor e o dia. Ele aparece na previsão e só entra no saldo quando você toca em “Recebi”. Outras rendas: no Extrato, marque “Entrada fixa”.'],
      ['baixar', 'Sobrou do mês anterior', 'Depois que você finaliza um mês, o mês seguinte mostra quanto veio dele, pequeno embaixo do Meu saldo. Já está no saldo.'],
      ['tutorial', 'Sino de avisos 🔔', 'No alto da tela: contas, faturas, salário e clientes que pedem atenção. Em Ajustes, “O que avisar” escolhe o que aparece.']],
    dica: 'Ao olhar um mês que ainda vai chegar, o card vira uma previsão dele.' },
  { titulo: 'Início: o resto da tela', icone: "📊", area: "Início · 3 de 3",
    para: "Mostra para onde o dinheiro foi e se você está melhor que no mês passado.",
    como: ["Veja as porcentagens: verde é mudança boa, vermelho pede atenção.", "Em Gastos por categoria, a primeira é onde você mais gasta.", "No fim do mês, toque em Finalizar mês."], resumo: 'Role para baixo para ver o que vem depois.',
    exemplo: ex(reg('A receber', '', 'R$ 200,00', 'pos'), reg('Entradas', '▲ 8% vs nov', 'R$ 2.100,00', 'pos'), reg('Saídas', '▼ 5% vs nov', 'R$ 1.200,00', 'neg'), reg('Balanço do mês', '', '+R$ 900,00', 'pos')),
    itens: [['conta', 'A receber', 'Tudo o que seus clientes ainda devem.'],
      ['baixar', 'Finalizar mês', 'Guarda o resultado e passa para o mês seguinte. O que você lançar ou pagar depois entra no mês aberto. Dá para reabrir.'],
      ['subir', 'Entradas e saídas', 'O que entrou e o que saiu de verdade no mês, comparado com o anterior.'],
      ['tema', 'Balanço do mês', 'Entradas menos saídas.'],
      ['foto', 'Últimos 6 meses', 'Compara entradas e saídas, destaca o mês da tela e mostra a média do que sobra. O k significa mil reais.'],
      ['cores', 'Gastos por categoria', 'Gráfico de rosca, valor e porcentagem de cada uma, com as compras no cartão pelo dia da compra. Toque numa categoria para ver os gastos dela. Parcelas de financiamento ficam de fora.']],
    dica: 'A conta do mês, os avisos e o A receber aparecem no mês atual.' },
  { titulo: 'Ferramentas', icone: '🧰', area: 'Aba Ferramentas',
    para: 'Atalhos para lançar mais rápido e decidir melhor. Ficam na aba Ferramentas, no rodapé.',
    como: ['Toque em “Falar” e diga, por exemplo, “gastei 30 reais de gasolina”.', 'Confira a tela preenchida e toque em salvar.', 'Antes de uma compra, use “Simular compra”.'],
    resumo: 'Voz, comprovante, previsões e resumos.',
    exemplo: ex(reg('🎤 Falar', 'abre o lançamento preenchido', ''), reg('🛒 Mercado', 'soma produto, quantidade e valor', ''), reg('🤔 Simular compra', 'parcela, cartões e contas fixas', ''), reg('🐷 Guardado', 'não entra no Quanto sobra', '')),
    itens: [['som', 'Falar e Comprovante', 'A voz e o print do Pix preenchem o lançamento. Podem errar: confira.'],
      ['tema', 'Próximos meses', 'O que já está comprometido e o que termina em cada mês.'],
      ['conta', 'Guardado e Assinaturas', 'Separe uma reserva e veja quanto as assinaturas custam por ano.'],
      ['copiar', 'Buscar e Resumo', 'Ache um gasto de qualquer mês e veja para onde o dinheiro foi.'],
      ['subir', 'Saques', 'O histórico de saques e depósitos, com a data de cada um. Dá para excluir um que foi lançado errado.'],
      ['tutorial', 'Gasto fora do costume', 'O Início avisa quando uma categoria passa do costume.']],
    dica: 'No Android, segure o ícone do app instalado para lançar um gasto direto.' },
  { titulo: 'Extrato', icone: "📋", area: "Dia a dia",
    para: "É o caderno do seu dinheiro: tudo o que entrou e saiu, com data e categoria.",
    como: ["Toque em “+ Lançamento”.", "Escolha saída ou entrada, digital ou físico.", "Digite o valor, escolha a categoria e salve."], resumo: 'Todas as entradas e saídas do seu dinheiro, linha por linha.',
    exemplo: ex(reg('Serviço - Ana', '05/12 · Digital', '+ R$ 300,00', 'pos'), reg('Mercado', '04/12 · Físico', 'R$ 86,40'), reg('Gasolina', '02/12 · Digital', 'R$ 50,00')),
    itens: [['categoria', 'Lançar', 'Toque em “+ Lançamento”, escolha saída ou entrada, o valor e a categoria.'],
      ['personalizar', 'Editar ou apagar', 'Toque na linha do lançamento.'],
      ['tema', 'Resumo e filtros', 'Veja entradas, saídas e resultado, e escolha Tudo, Entradas ou Saídas.'],
      ['foto', 'Buscar', 'Digite um nome ou categoria para achar um lançamento.'],
      ['subir', 'Mudar de mês', 'Use as setas no topo. O botão redondo acende quando você não está no mês atual e volta para ele.'],
      ['cores', 'Movimentação ou Cartão', 'Os botões no alto trocam entre o seu dinheiro e a fatura.'],
      ['baixar', 'Relatório', 'No fim da tela, baixe a planilha do mês ou salve em PDF.']],
    dica: 'Separe o que é pessoal do que é do trabalho em cada lançamento.' },
  { titulo: 'Cartão', icone: "💳", area: "Extrato · Cartão",
    para: "Compra no cartão não sai do saldo na hora. Aqui você vê a fatura crescendo antes de ela chegar.",
    como: ["Em Extrato, toque em “Cartão” e depois em “+ Gasto no cartão” ou “Foto da nota”.", "Se for parcelado, informe as parcelas.", "Quando pagar, toque em “Fatura paga”."], resumo: 'Acompanhe a fatura antes de ela chegar.',
    exemplo: ex('<small>Fatura que vence em 17/12</small><div class="alto">R$ 642,90</div>', reg('Tênis', 'Parcela 2 de 3', 'R$ 99,90'), reg('Streaming', 'Todo mês', 'R$ 39,90')),
    itens: [['categoria', 'Compra parcelada', 'Em parcelas, digite 3, ou 2/3 se já está na segunda.'],
      ['subir', 'Gasto fixo', 'Marque “Gasto fixo” e a compra se repete todo mês.'],
      ['foto', 'Foto da nota', 'Fotografe a nota fiscal. A leitura pode errar um pouco: confira e ajuste antes de salvar.'],
      ['conta', 'Fatura paga', 'Um toque marca como paga e desconta do seu dinheiro digital.'],
      ['tema', 'Situação da fatura', 'Mostra se está aberta, fechada, atrasada ou paga, e quantos dias faltam.'],
      ['tutorial', 'Vai para as Contas', 'No dia do fechamento, a fatura aparece na aba Contas com o ✓ para pagar.']],
    dica: 'Antes de tudo, informe o dia em que sua fatura fecha e vence.' },
  { titulo: 'Contas', icone: "🧾", area: "Vencimentos",
    para: "Guarda os vencimentos para você não pagar juros por esquecimento.",
    como: ["Toque em “+ Conta” e informe valor e dia do vencimento.", "Deixe marcado todo mês para as contas fixas.", "Pagou? Toque no ✓."], resumo: 'Os vencimentos do mês, para nada passar do prazo.',
    exemplo: ex(reg('🌐 Internet', 'Vence em 3 dias', 'R$ 99,90'), reg('🏍️ Moto', 'Parcela 8 de 36', 'R$ 410,00'), reg('📄 Aluguel', 'Paga', 'R$ 700,00', 'pos')),
    itens: [['categoria', 'Cadastrar', 'Em “+ Conta”: todo mês ou só uma vez, com última parcela se tiver.'],
      ['conta', 'Pagar', 'Toque no ✓ e o valor sai do seu saldo.'],
      ['foto', 'Código de barras', 'Aponte a câmera para o boleto, ou cole os números. Confira antes de salvar.'],
      ['personalizar', 'Editar ou apagar', 'Arraste o card para a esquerda. Apagou sem querer? Toque em “Desfazer”.'],
      ['cores', 'Ícone', 'Sai sozinho pelo nome. Na edição da conta dá para escolher outro.'],
      ['baixar', 'Desconto', 'Informe o desconto para quem paga antes do vencimento.'],
      ['subir', 'Organizar', 'Segure um card e arraste para mudar a ordem.'],
      ['tutorial', 'Lembrete e calendário', 'Marque o lembrete na conta para ir à sua Agenda do Google. O calendário do mês fica em Ferramentas.'],
      ['email', 'Conta dividida', 'Mande o acerto do mês pelo WhatsApp.'],
      ['tema', 'Cores dos cards', 'Vermelho: atrasada. Dourado: perto de vencer (você escolhe os dias em Ajustes). Verde: paga. O topo mostra total, pago e o que falta.']],
    dica: 'Divide contas com alguém? Ao criar a conta, toque em "＋ Conta dividida" e escreva o nome. Para trocar o nome depois, toque no lápis.' },
  { titulo: 'Clientes', icone: "🤝", area: "Trabalho",
    para: "Mostra quem já deu sinal, quem falta pagar e quando é cada atendimento.",
    como: ["Precisa da versão com a Agenda (R$ 15,00).", "Abra Ferramentas e toque em “👥 Clientes”.", "Toque em “+ Cliente” e informe o nome, o WhatsApp e o valor combinado.", "Anote o sinal, a data e o horário.", "Quando receber o restante, toque em “Confirmar”."], resumo: 'Para quem trabalha por conta própria: sinais, horários e o que falta receber.',
    exemplo: ex(reg('Ana', '20/12 às 14:00', 'Falta R$ 200,00'), '<small>Recebido R$ 100,00 de R$ 300,00</small><div class="medidor"><i style="width:33%"></i></div>'),
    itens: [['conta', 'Novo cliente', 'WhatsApp, valor combinado, data, horário e o sinal recebido.'],
      ['baixar', 'Confirmar', 'O pagamento entra sozinho no Extrato.'],
      ['email', 'Lembrar', 'No celular, escolha WhatsApp ou WhatsApp Business. Abre no número do cliente, com a mensagem pronta. Troque o texto no 💬 ao lado de “+ Cliente”.'],
      ['tutorial', 'Agenda do Google', 'O horário vai para a sua agenda, com lembrete 2 horas antes.'],
      ['tema', 'Prazos', 'Cada card mostra a situação e quanto já foi pago. No topo, o total a receber e os filtros; a 🔎 busca um cliente.'],
      ['tutorial', 'Mais opções', 'Toque no card para ver Agenda, Editar e Cancelar.'],
      ['baixar', 'Calendário à parte', 'Também da versão com a Agenda. Em Ferramentas, “Baixar a Agenda” cria um ícone com as abas Calendário e Clientes. Troque o mês nas setas dele.']],
    dica: 'O que falta receber também aparece no Início, em “A receber”.' },
  { titulo: 'Ajustes', icone: "⚙️", area: "Do seu jeito",
    para: "Aqui você muda a aparência, organiza o app e protege seus dados.",
    como: ["Abra a aba Ajustes, no rodapé.", "Escolha um tema ou monte suas cores e salve como seu tema.", "Baixe um backup de vez em quando."], resumo: 'Deixe o app com a sua cara e cuide dos seus dados.',
    exemplo: `<div class="bolinhas" aria-hidden="true">${Object.values(TEMAS).map(t => `<i style="background:linear-gradient(135deg,${t.topo} 50%,${t.cor} 50%)"></i>`).join('')}</div>`,
    itens: [['cores', 'Aparência', 'Temas, cores à escolha e foto de fundo, uma para todas as abas ou uma por aba.'],
      ['categoria', 'Categorias', 'Crie as suas.'],
      ['som', 'Sons', 'Ligue ou desligue.'],
      ['conta', 'Bloquear o app', 'Senha de 4 números ou digital, neste aparelho.'],
      ['tema', 'Letra, nome e aviso', 'Letra grande, como quer ser chamado e quantos dias antes avisar.'],
      ['subir', 'Indicar o app', 'Mande o link para um amigo pelo WhatsApp.'],
      ['baixar', 'Backup', 'Baixe uma cópia e restaure quando quiser.'],
      ['email', 'Suporte', 'Fale com a gente por e-mail.']],
    dica: 'Reveja o tour em Ajustes → Ver o tutorial, e este texto em Guia completo.' },
  { titulo: 'Instale no celular', icone: '📲', area: 'Instalação', resumo: 'Use como um aplicativo de verdade, direto pelo Chrome.',
    para: 'Instalado, o app ganha ícone próprio e abre em tela cheia, sem a barra do navegador. É o jeito recomendado, melhor que um atalho.',
    como: ['Abra o app no Chrome e toque em “Instalar”, no Início. Se não funcionar, siga os passos abaixo.', 'Toque nos três pontinhos ⋮, no canto de cima.', 'Toque em “Instalar app”. Se só aparecer “Adicionar à tela inicial”, toque nele e escolha “Instalar”.', 'Confirme em “Instalar” e abra pelo novo ícone.'],
    exemplo: ex('<div class="reg"><span>⋮ Menu do Chrome</span></div>', reg('📲 Instalar app', 'Recomendado', '✓', 'pos'), reg('🔗 Adicionar à tela inicial', 'Cria o atalho', '')),
    tituloItens: 'Outras formas',
    itens: [['subir', 'Só o atalho', 'No Chrome, toque em ⋮, depois em “Adicionar à tela inicial” e escolha “Criar atalho”. O ícone abre o app pelo navegador.'],
      ['conta', 'iPhone', 'Toque no botão de compartilhar e depois em “Adicionar à Tela de Início”.'],
      ['baixar', 'Computador', 'No Chrome, clique no ícone de instalar, no fim da barra de endereço.']],
    dica: 'Os nomes no menu podem mudar um pouco conforme a versão do Chrome.' },
  { titulo: 'Seus primeiros passos', icone: "🚀", area: "Tudo pronto",
    para: "Quatro passos, poucos minutos, e o app já mostra números de verdade.", resumo: 'Faça nesta ordem e o app já começa certo.', numerado: true,
    itens: [['', 'Cartões e trabalho', 'Em Ajustes, coloque o nome dos cartões e os dias da fatura.'],
      ['', 'Seu saldo', 'No Início, toque no ✏️ do digital e do físico.'],
      ['', 'Suas contas', 'Na aba Contas, cadastre o que vence todo mês.'],
      ['', 'O dia a dia', 'Lance cada gasto na hora: leva poucos segundos.']],
    dica: 'Se ainda não instalou o app, volte um passo e veja como.' }
];
let passo = 0;
function mostrarTutorial() {
  let tela = $('#tutorial');
  // Uma camada comum, abaixo da tela de acesso: quem ainda não entrou vê o login primeiro.
  if (!tela) document.body.append(tela = Object.assign(document.createElement('div'), { id: 'tutorial' }));
  const p = PASSOS[passo], fim = passo === PASSOS.length - 1;
  const secao = (titulo, corpo) => `<section><h4>${titulo}</h4>${corpo}</section>`;
  tela.innerHTML = `<div class="passo" role="dialog" aria-label="Tutorial">
    <div class="passo-topo"><small>${passo + 1} de ${PASSOS.length}</small><button data-a="tutFechar">${fim ? 'Fechar' : 'Pular'}</button></div>
    <div class="progresso">${PASSOS.map((_, i) => `<i class="${i <= passo ? 'on' : ''}"></i>`).join('')}</div>
    <div class="passo-meio">
      <div class="capa"><span aria-hidden="true">${p.icone}</span><em>${p.area}</em><h3>${p.titulo}</h3><p>${p.resumo}</p></div>
      ${p.exemplo || ''}
      ${secao('Para que serve', `<p class="para">${p.para}</p>`)}
      ${p.como ? secao('Como usar', `<ol class="como">${p.como.map(c => `<li>${c}</li>`).join('')}</ol>`) : ''}
      ${secao(p.tituloItens || (p.numerado ? 'Faça nesta ordem' : 'O que você encontra'), `<ul class="${p.numerado ? 'numerado' : ''}">${p.itens.map(([icone, t, texto], i) => `<li><span class="selo">${p.numerado ? i + 1 : desenho(icone)}</span><div><b>${t}</b><small>${texto}</small></div></li>`).join('')}</ul>`)}
      <div class="dica"><b>💡 Dica</b>${p.dica}</div></div>
    <div class="botoes-passo">${passo ? botao('tutVoltar', '', 'Voltar') : ''}${botao(fim ? 'tutFechar' : 'tutAvancar', '', fim ? 'Começar a usar' : 'Próximo', 'ok')}</div></div>`;
}

/* ---------- tour guiado: cards flutuando sobre as próprias abas ---------- */
// [aba, o que destacar, ícone, título, texto]. Sem destaque, o card fica no meio da tela.
const TOUR = [
  ['inicio', '', '👋', 'Vamos dar uma volta?', 'Vou passar pelas abas e mostrar o que cada coisa faz. Leva uns 2 minutos, e dá para pular quando quiser.'],
  ['inicio', '#tela .topo-inicio', '🧮', 'Meu saldo', 'Em destaque, o seu saldo. O que você deve e o que sobra ficam no card logo abaixo do dinheiro.'],
  ['inicio', '.topo .sino', '🔔', 'Avisos', 'Contas e faturas perto de vencer, salário, clientes e o que mais pedir sua atenção.'],
  ['inicio', '#tela .duo', '✏️', 'Seu dinheiro', 'Toque no lápis e diga quanto tem no banco e em mãos. Depois o app soma e desconta sozinho.'],
  ['inicio', '[data-a="olho"]', '👁️', 'Esconder saldos', 'Um toque esconde os seus saldos de quem estiver olhando.'],
  ['inicio', 'header .mes', '🗓️', 'Mudar de mês', 'As setas levam para meses passados ou futuros. O botão redondo volta para o mês atual.'],
  ['inicio', '#tela .card.devo', '📊', 'Você deve', 'O que falta pagar no mês e quanto sobra depois. Mais abaixo vêm os gráficos.'],
  ['inicio', '#tela .finalizar', '✅', 'Finalizar o mês', 'Guarda o resultado e começa o próximo. Dá para reabrir.'],
  ['lanc', '#tela [data-a="novoLanc"]', '➕', 'Lançar um gasto', 'Toque aqui, escolha saída ou entrada, o valor e a categoria.'],
  ['lanc', '#tela .filtros', '💳', 'Movimentação ou Cartão', 'Troque entre o seu dinheiro e a fatura do cartão.'],
  ['cartao', '#tela .fatura', '🧾', 'Sua fatura', 'Anote compras ou fotografe a nota. No fechamento, a fatura vai para as Contas.'],
  ['contas', '#tela [data-a="novaConta"]', '📅', 'Contas a vencer', 'Cadastre aluguel, luz, parcelas. Pagou? Toque no ✓. Para editar, arraste o card para a esquerda.'],
  ['contas', '#tela [data-a="boleto"]', '📷', 'Código de barras', 'Aponte a câmera para o boleto, confira os dados e salve.'],
  ['clientes', '#tela [data-a="novoTrab"]', '🤝', 'Clientes', 'Só na versão com a Agenda, em Ferramentas. Para quem trabalha por conta: valor combinado, sinal, horário e quanto falta receber.'],
  ['ferramentas', '#tela .ferramentas >> 0', '🎤', 'Lançar mais rápido', 'Falar o gasto, ler comprovante do Pix ou um boleto.'],
  ['ferramentas', '#tela .ferramentas >> 1', '🤔', 'Decidir melhor', 'Simular compra, próximos meses e o dinheiro guardado.'],
  ['ferramentas', '#tela .ferramentas >> 2', '🔎', 'Acompanhar', 'Assinaturas, busca em todos os meses e o resumo do mês.'],
  ['ajustes', '#tela .grupo', '🎨', 'Do seu jeito', 'Tema, cores e fundo de cada aba.'],
  ['ajustes', '#tela .grupo >> 1', '🔒', 'Do seu jeito de usar', 'Bloqueio por senha ou digital, letra grande, seu nome e quando avisar o vencimento.'],
  ['ajustes', '#tela .grupo >> 2', '💾', 'Guarde uma cópia', 'Baixe um backup de vez em quando.'],
  ['ajustes', '#tela .instalar', '📲', 'Instale no celular', 'No Chrome, toque em “Instalar” (ou ⋮ e “Instalar app”). No iPhone, Compartilhar e “Adicionar à Tela de Início”.'],
  ['inicio', '', '🚀', 'Agora é com você', '1. Em Ajustes, nome dos cartões e dias da fatura.<br>2. No Início, seu saldo.<br>3. Em Contas, o que vence todo mês.<br>4. Anote cada gasto na hora.'],
];
let parada = 0;
function mostrarTour() {
  let tela = $('#tour');
  if (!tela) {
    document.body.append(tela = Object.assign(document.createElement('div'), { id: 'tour' }));
    tela.innerHTML = '<div class="foco"></div><div class="na-aba"></div><div class="balao" role="dialog" aria-label="Tutorial"></div>';
  }
  const [nova, , icone, titulo, texto] = TOUR[parada], fim = parada === TOUR.length - 1;
  aba = nova;
  pagina = '';
  desenhar();
  tela.querySelector('.balao').innerHTML = `<div class="balao-meio">
      <div class="passo-topo"><small>${parada + 1} de ${TOUR.length} · ${ABAS[nova === 'cartao' ? 'lanc' : nova]}</small><button data-a="tourFechar">${fim ? 'Fechar' : 'Pular'}</button></div>
      <div class="progresso"><i style="width:${(parada + 1) / TOUR.length * 100}%"></i></div>
      <h3><span aria-hidden="true">${icone}</span>${titulo}</h3><p>${texto}</p>
      ${fim ? '<button class="guia" data-a="tourGuia">Ver o guia completo</button>' : ''}
      <div class="botoes-passo">${parada ? botao('tourVoltar', '', 'Voltar') : ''}${botao(fim ? 'tourFechar' : 'tourAvancar', '', fim ? 'Começar a usar' : parada ? 'Próximo' : 'Vamos lá', 'ok')}</div></div>`;
  posicionarTour();
}
// Põe o destaque sobre o elemento e o card onde sobrar espaço.
function posicionarTour() {
  const tela = $('#tour');
  if (!tela) return;
  const [seletor, n = 0] = TOUR[parada][1].split(' >> ');
  const alvo = seletor ? document.querySelectorAll(seletor)[n] : null;
  const foco = tela.querySelector('.foco'), balao = tela.querySelector('.balao'), naAba = tela.querySelector('.na-aba');
  const cabecalho = $('header').getBoundingClientRect(), topo = cabecalho.width < innerWidth ? 0 : cabecalho.height;
  scrollTo(0, 0);
  if (alvo?.closest('#tela')) scrollBy({ top: alvo.getBoundingClientRect().top - topo - 12, behavior: 'instant' });
  const r = alvo?.getBoundingClientRect(), altura = balao.offsetHeight, largura = balao.offsetWidth;
  const prender = (v, max) => Math.max(12, Math.min(v, max - 12));
  if (r && r.height) {
    let cima = altura + 26, alto = Math.min(r.height, innerHeight * .45), y;
    if (r.top + alto + cima <= innerHeight) y = r.top + alto + 14;
    else if (r.top >= cima) y = r.top - altura - 14;
    else { y = innerHeight - altura - 12; alto = Math.max(40, y - r.top - 14); }
    Object.assign(foco.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: alto + 12 + 'px' });
    Object.assign(balao.style, { left: prender(r.left + r.width / 2 - largura / 2, innerWidth - largura) + 'px', top: prender(y, innerHeight - altura) + 'px' });
  } else {
    Object.assign(foco.style, { left: '50%', top: '50%', width: '0px', height: '0px' });
    Object.assign(balao.style, { left: (innerWidth - largura) / 2 + 'px', top: (innerHeight - altura) / 2 + 'px' });
  }
  // Anel na aba do rodapé, para a pessoa saber onde está.
  const botaoAba = $('#abas button.on')?.getBoundingClientRect();
  const coberto = botaoAba && parseFloat(balao.style.top) + altura > botaoAba.top;
  naAba.hidden = !botaoAba || !r || coberto;
  if (!naAba.hidden) Object.assign(naAba.style, { left: botaoAba.left + 'px', top: botaoAba.top + 'px', width: botaoAba.width + 'px', height: botaoAba.height + 'px' });
}
function fecharTour() {
  localStorage.setItem(VISTO, 'sim');
  $('#tour')?.remove();
  aba = 'inicio';
  desenhar();
  scrollTo(0, 0);
}
addEventListener('resize', posicionarTour);

// No celular, arrastar para o lado troca de passo.
let toque = null;
document.addEventListener('touchstart', e => { toque = e.target.closest('#tutorial, #tour') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!toque) return;
  const x = e.changedTouches[0].clientX - toque[0], y = e.changedTouches[0].clientY - toque[1];
  toque = null;
  if (Math.abs(x) < 60 || Math.abs(x) < Math.abs(y) * 1.5) return;
  const d = x < 0 ? 1 : -1;
  if ($('#tutorial')) {
    if (passo + d >= 0 && passo + d < PASSOS.length) { passo += d; mostrarTutorial(); }
  } else if ($('#tour') && parada + d >= 0 && parada + d < TOUR.length) { parada += d; mostrarTour(); }
});

Object.assign(acoes, {
  pagina: nome => { pagina = nome; entrando = true; desenhar(); scrollTo(0, 0); },
  mudarDias: v => { localStorage.setItem('meucaixa.aviso', String(Math.max(1, Math.min(15, diasAviso() + Number(v))))); desenhar(); },
  ligarAviso: k => {
    const fora = new Set(avisosDesligados().filter(Boolean));
    fora.has(k) ? fora.delete(k) : fora.add(k);
    localStorage.setItem('meucaixa.semAvisos', [...fora].join(','));
    desenhar();
  },
  usarTema: id => { const m = meusTemas().find(x => x.id === id); if (m) { db.ajustes = { ...m.ajustes }; salvar(); } },
  salvarTema: () => abrir('Salvar meu tema', campo('nome', 'Nome do tema', `Meu tema ${meusTemas().length + 1}`, 'required maxlength="18"'), d => {
    const nome = d.nome.trim();
    if (!nome) return 'Escreva um nome para o tema.';
    const ajustes = { ...db.ajustes, tema: temaAtual() };
    // Mesmo nome substitui o tema antigo.
    db.meusTemas = [...meusTemas().filter(m => m.nome.toLowerCase() !== nome.toLowerCase()), { id: uid(), nome, ajustes }];
  }),
  apagarTema: id => {
    const m = meusTemas().find(x => x.id === id);
    if (!m || !confirm(`Apagar o tema ${m.nome}? As cores em uso continuam como estão.`)) return;
    db.meusTemas = meusTemas().filter(x => x.id !== id);
    salvar();
  },
  alvo: nome => { alvo = nome; desenhar(); },
  cor: c => { db.ajustes = { ...db.ajustes, tema: temaAtual(), [alvo]: c }; salvar(); },
  tutorial: () => { parada = 0; mostrarTour(); },
  guia: () => { passo = 0; mostrarTutorial(); },
  tourAvancar: () => { parada++; mostrarTour(); },
  tourVoltar: () => { parada--; mostrarTour(); },
  tourFechar: () => fecharTour(),
  tourGuia: () => { fecharTour(); passo = 0; mostrarTutorial(); },
  tutAvancar: () => { passo++; mostrarTutorial(); },
  tutVoltar: () => { passo--; mostrarTutorial(); },
  tutFechar: () => { localStorage.setItem(VISTO, 'sim'); $('#tutorial')?.remove(); },
  tema: nome => { db.ajustes = { tema: nome }; salvar(); },
  coresPadrao: () => { db.ajustes = { tema: temaAtual() }; salvar(); },
  porFoto: v => escolherFoto(v),
  tirarFoto: v => { localStorage.removeItem(v); desenhar(); },
  som: () => { localStorage.setItem('meucaixa.som', localStorage.getItem('meucaixa.som') === 'nao' ? 'sim' : 'nao'); desenhar(); },
  novaCategoria: () => abrir('Nova categoria',
    lista('tipo', 'É de', Object.entries(TIPOS), 'saida') + listaArea() + campo('nome', 'Nome da categoria', '', 'required maxlength="30"'), d => {
      const nome = d.nome.trim();
      if (!nome) return 'Escreva o nome da categoria.';
      if (CATS[d.tipo][d.area].some(c => c.toLowerCase() === nome.toLowerCase())) return 'Essa categoria já existe.';
      (((db.categorias ||= {})[d.tipo] ||= {})[d.area] ||= []).push(nome);
      aplicarConfig();
    }),
  tirarCategoria: (onde, nome) => {
    if (!confirm(`Apagar a categoria ${nome}? O que já foi lançado nela continua como está.`)) return;
    const [t, a] = onde.split('|');
    db.categorias[t][a] = db.categorias[t][a].filter(c => c !== nome);
    salvar();
  },
  suporte: () => location.href = `mailto:${SUPORTE}?subject=${encodeURIComponent('Suporte - Meu Rolê Financeiro')}`,
  copiarSuporte: () => navigator.clipboard.writeText(SUPORTE).then(() => alert('E-mail copiado.'), () => alert(SUPORTE)),
  zerar: () => abrir('Zerar o app',
    `<p>Isso apaga lançamentos, contas, clientes, categorias e cores, neste aparelho e na sua conta. Baixe um backup antes se quiser guardar.</p>` +
    campo('certeza', 'Para confirmar, escreva ZERAR', '', 'autocomplete="off" required'), d => {
      if (d.certeza.trim().toUpperCase() !== 'ZERAR') return 'Escreva ZERAR para confirmar.';
      // A marca dos saldos iniciais fica, para eles não voltarem sozinhos.
      db = { ...vazio(), saldosAplicados: db.saldosAplicados };
      chavesFoto().forEach(k => localStorage.removeItem(k));
      aba = 'inicio';
    })
});

// Ao arrastar o seletor, a cor muda na hora; ao soltar, fica salva.
for (const tipo of ['input', 'change']) document.addEventListener(tipo, e => {
  const k = e.target.dataset?.cor;
  if (!k) return;
  db.ajustes = { ...db.ajustes, tema: temaAtual(), [k]: e.target.value };
  if (tipo === 'change') salvar(); else aplicarTema();
});

const irPara = acoes.aba;
acoes.aba = v => { pagina = ''; entrando = true; irPara(v); };

window.aplicarTema = aplicarTema;
desenhar();
if (!window.SO_CALENDARIO && !localStorage.getItem(VISTO) && !temDados()) mostrarTour();
