'use strict';
/* Funções que entram por cima das telas: olho, instalar, WhatsApp, relatório. */

/* ---------- esconder valores ---------- */
const OCULTO = 'meucaixa.oculto';
const OLHO = fechado => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${fechado ? '<path d="M4 4l16 16"/>' : ''}</svg>`;
document.documentElement.classList.toggle('oculto', localStorage.getItem(OCULTO) === 'sim');
const olho = Object.assign(document.createElement('button'), { title: 'Esconder saldos' });
olho.dataset.a = 'olho';
olho.setAttribute('aria-label', 'Esconder ou mostrar saldos');
olho.innerHTML = OLHO(localStorage.getItem(OCULTO) === 'sim');
$('.topo .mes').prepend(olho);
acoes.olho = () => {
  const fechado = document.documentElement.classList.toggle('oculto');
  localStorage.setItem(OCULTO, fechado ? 'sim' : 'nao');
  olho.innerHTML = OLHO(fechado);
  desenhar();
};

/* ---------- Extrato: conta ou cartão e relatório ---------- */
const trocaExtrato = () => `<div class="filtros troca">${[['lanc', 'Movimentação'], ['cartao', 'Cartão']].map(([k, t]) => `<button data-a="aba" data-v="${k}" class="${aba === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;

const botoesRelatorio = () => `<div class="acoes relatorio">${botao('planilhaMes', '', '📄 Planilha do mês')}${botao('pdfMes', '', '🖨️ Relatório em PDF')}</div>`;
const mesDoRelatorio = () => aba === 'cartao' ? mesFatura : mes;
const linhasDoMes = () => (aba === 'cartao' ? comprasCartao(mesFatura) : doMes(mes).filter(l => l.meio !== 'cartao' && l.meio !== 'fora' && !l.troca))
  .sort((a, b) => a.data.localeCompare(b.data))
  .filter(l => !aEntrar(l)).map(l => [dataBR(l.data), l.desc || l.cat, l.cat, AREAS[l.area] || '', l.tipo === 'entrada' ? 'Entrada' : 'Saída',
    meioDe(l) === 'cartao' || l.tipo === 'fatura' ? cartaoDe(l) : MEIOS[meioDe(l)] || 'Outro', (l.tipo === 'entrada' ? '' : '-') + (l.valor / 100).toFixed(2).replace('.', ',')]);
const CABECALHO = ['Data', 'Descrição', 'Categoria', 'Área', 'Tipo', 'Dinheiro', 'Valor'];
acoes.planilhaMes = () => {
  // Texto que começa como fórmula ganha um apóstrofo, para a planilha não executar.
  const celula = (v, i) => `"${String(i < 6 && /^[=+\-@]/.test(v) ? "'" + v : v).replaceAll('"', '""')}"`;
  const texto = [CABECALHO, ...linhasDoMes()].map(l => l.map(celula).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + texto], { type: 'text/csv;charset=utf-8' }));
  a.download = `meu-role-${mesDoRelatorio()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
acoes.pdfMes = () => {
  let folha = $('#relatorio');
  if (!folha) document.body.append(folha = Object.assign(document.createElement('div'), { id: 'relatorio' }));
  const lista = aba === 'cartao' ? comprasCartao(mesFatura) : doMes(mes).filter(l => l.meio !== 'cartao' && l.meio !== 'fora' && !l.troca);
  const ent = soma(tipoDe(lista, 'entrada')), sai = aba === 'cartao' ? soma(lista) : saidas(lista);
  folha.innerHTML = `<h2>Meu Rolê Financeiro · ${aba === 'cartao' ? 'Fatura de ' : ''}${nomeMes(mesDoRelatorio())}</h2>
    <p>${aba === 'cartao' ? `Total: <b>${brl(sai)}</b>` : `Entradas: <b>${brl(ent)}</b> · Saídas: <b>${brl(sai)}</b> · Resultado: <b>${brl(ent - sai)}</b>`}</p>
    <table><thead><tr>${CABECALHO.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhasDoMes().map(l => `<tr>${l.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  print();
};

const telaExtrato = telas.lanc, telaCartao = telas.cartao;
telas.lanc = () => trocaExtrato() + telaExtrato() + botoesRelatorio();
telas.cartao = () => trocaExtrato() + telaCartao() + botoesRelatorio();

/* ---------- Contas: acerto da conta dividida ---------- */
// Abre o WhatsApp com a mensagem pronta; quem envia escolhe o contato.
// Com número salvo, abre direto a conversa da pessoa (sem DDI, assume o 55 do Brasil).
const numeroZap = (numero = '') => {
  const n = numero.replace(/\D/g, '').replace(/^0+/, '');
  return (n.length === 10 || n.length === 11) && !numero.trim().startsWith('+') ? '55' + n : n;
};
const zap = (texto, numero) => window.open(`https://wa.me/${numeroZap(numero)}?text=` + encodeURIComponent(texto), '_blank', 'noopener');
// No celular dá para escolher o app: no Android pelo pacote, no iPhone pelo endereço de cada um.
const linkZap = (texto, numero, negocio, aparelho = navigator.userAgent) => {
  const n = numeroZap(numero), busca = (n ? `phone=${n}&` : '') + 'text=' + encodeURIComponent(texto);
  if (/android/i.test(aparelho)) return `intent://send?${busca}#Intent;scheme=whatsapp;package=com.whatsapp${negocio ? '.w4b' : ''};end`;
  return `whatsapp${negocio ? '-smb' : ''}://send?${busca}`;
};
acoes.acerto = () => {
  const lista = contasDoMes(mesContas).filter(c => c.outra);
  const valor = c => c.pago ? c.pago.valor : valorConta(achar('contas', c.id), c.venc, hoje());
  zap(`Oi, ${db.config.pessoa || 'tudo bem'}! Suas contas de ${nomeMes(mesContas)}:\n` +
    lista.map(c => `• ${c.nome}: ${brl(valor(c))} (${c.pago ? 'paga' : 'vence ' + dataBR(c.venc).slice(0, 5)})`).join('\n') +
    `\nFalta pagar: ${brl(lista.filter(c => !c.pago).reduce((t, c) => t + valor(c), 0))}`);
};

const telaContas = telas.contas;
telas.contas = () => {
  const todas = contasDoMes(mesContas);
  let html = telaContas().replace('Segure um card e arraste para mudar a ordem.', 'Toque no ✓ para pagar. Arraste para a esquerda para editar. Segure para mudar a ordem.');
  // Entra no fim da lista da outra pessoa, que é a última da tela.
  if (todas.some(c => c.outra)) {
    const fim = html.lastIndexOf('</details>');
    html = html.slice(0, fim) + botao('acerto', '', '📤 Mandar o acerto no WhatsApp', 'zap') + html.slice(fim);
  }
  return html;
};

/* ---------- Clientes: cobrar ---------- */
const MSG_PADRAO = 'Oi, {nome}! Passando para confirmar o nosso combinado de {data}. Obrigado!';
// A mensagem é do usuário; as palavras entre chaves viram os dados de cada cliente.
const textoLembrete = t => {
  const dados = { nome: t.cliente, data: dataBR(t.data), hora: t.hora || '', falta: brl(t.total - recebido(t)) };
  return (db.config.lembrete || MSG_PADRAO).replace(/\{(nome|data|hora|falta)\}/g, (_, k) => dados[k]);
};
acoes.textoZap = () => abrir('Mensagem do lembrete',
  `<label>Mensagem<textarea name="msg" rows="6">${esc(db.config.lembrete || MSG_PADRAO)}</textarea></label><small>Escreva do seu jeito. O app troca {nome}, {data}, {hora} e {falta} (quanto falta pagar) pelos dados de cada cliente. Deixe em branco para voltar à mensagem original.</small>`,
  d => { db.config.lembrete = d.msg.trim(); });
acoes.cobrar = (_, id) => {
  const t = achar('trabalhos', id);
  if (!/android|iphone|ipad/i.test(navigator.userAgent)) return zap(textoLembrete(t), t.whats);
  $('#form').innerHTML = `<h3 tabindex="-1" autofocus>Abrir em qual WhatsApp?</h3><div class="acoes">${botao('zapNegocio', id, 'WhatsApp Business', 'ok')}${botao('zapPessoal', id, 'WhatsApp')}</div><div class="acoes"><button type="button" data-a="fechar">Cancelar</button></div>`;
  $('#form').onsubmit = e => e.preventDefault();
  $('#modal').showModal();
};
const abrirZap = (id, negocio) => {
  const t = achar('trabalhos', id);
  $('#modal').close();
  location.href = linkZap(textoLembrete(t), t.whats, negocio);
};
acoes.zapNegocio = (_, id) => abrirZap(id, true);
acoes.zapPessoal = (_, id) => abrirZap(id, false);
const telaClientes = telas.clientes;
telas.clientes = () => telaClientes().replace(/<button class="ok" data-a="receber" data-id="([^"]*)"><i>✓<\/i>Confirmar<\/button>/g,
  (tudo, id) => tudo + botao('cobrar', id, '<i>💬</i>Lembrar'))
  // Balão da mensagem do lembrete, ao lado do “+ Cliente”.
  .replace(/<button[^>]*data-a="novoTrab"[^>]*>[^<]*<\/button>/, mais => `<span class="par-botoes"><button type="button" data-a="textoZap" title="Mensagem do lembrete" aria-label="Mensagem do lembrete">💬</button>${mais}</span>`);

/* ---------- instalar o app ---------- */
const SEM_CONVITE = 'meucaixa.instalar';
let convite = null;
const noNavegador = () => document.documentElement.classList.contains('navegador');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; desenhar(); });
addEventListener('appinstalled', () => { convite = null; localStorage.setItem(SEM_CONVITE, 'nao'); desenhar(); });
acoes.instalar = async () => {
  if (convite) { convite.prompt(); await convite.userChoice; convite = null; return desenhar(); }
  alert(/iphone|ipad/i.test(navigator.userAgent)
    ? 'No iPhone: abra este site no Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.'
    : 'No Chrome: toque nos três pontinhos e depois em “Instalar app” ou “Adicionar à tela inicial”.\n\nSe o app já aparece na tela do celular, ele já está instalado.');
};
acoes.dispensarInstalar = () => { localStorage.setItem(SEM_CONVITE, 'nao'); desenhar(); };
const cartaoInstalar = fechavel => `<div class="card instalar"><span>Instalar o app<small>Fica com ícone na tela do celular</small></span><div class="acoes">${botao('instalar', '', 'Instalar', 'ok')}${fechavel ? botao('dispensarInstalar', '', '✕') : ''}</div></div>`;
const telaInicio = telas.inicio, telaAjustes = telas.ajustes;
telas.inicio = () => (noNavegador() && localStorage.getItem(SEM_CONVITE) !== 'nao' ? cartaoInstalar(true) : '') + (mes === mesAtivo() && window.conviteSalario ? conviteSalario() : '') + telaInicio();
telas.ajustes = () => (noNavegador() ? cartaoInstalar(false) : '') + telaAjustes();

desenhar();
