'use strict';
const AREAS = { ciber: 'Cibersegurança', seginfo: 'Segurança da informação', redes: 'Redes' };
const TIPOS = {
  adiada: ['Adiada', 'atencao'], antecipada: ['Antecipada', 'atencao'], suspensa: ['Suspensa', 'atencao'], revogada: ['Cancelada (revogada)', 'ruim'], anulada: ['Cancelada (anulada)', 'ruim'],
  retomada: ['Retomada', 'boa'], editada: ['Editada', 'aviso'], encerrada: ['Prazo encerrado', ''],
};
const TELAS = [
  ['Monitorar', [['panorama', 'Panorama', 'M3 13h4v7H3zM10 4h4v16h-4zM17 9h4v11h-4z'], ['semana', 'Esta semana', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'], ['aderentes', 'Mais aderentes', 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 12l3 3 5-6'], ['mudancas', 'Mudanças', 'M4 8h13l-3-3M20 16H7l3 3']]],
  ['Licitações', [['todas', 'Todas', 'M5 6h14M5 12h14M5 18h14'], ['ciber', AREAS.ciber, 'M12 3l8 3v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6z'], ['seginfo', 'Seg. da informação', 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3'], ['redes', AREAS.redes, 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4']]],
  ['Meu', [['salvas', 'Salvas', 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z'], ['excluidas', 'Excluídas', 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'], ['perfil', 'Meu perfil', 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-4 3.5-6 8-6s8 2 8 6'], ['sobre', 'Como funciona', 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5M12 8v.01']]],
];
const POR_VEZ = 40;
/* Conferido em 26/12/2026, pelo nome do órgão e da unidade na busca do PNCP. */
const ESTATAIS_SIM = 'Banco da Amazônia, Banco do Brasil, Banco do Nordeste, Banestes, Banese, Banpará, BDMG, BRB, Caema, Caerd, Caern, Caesb, Cagece, Casa da Moeda, Casan, CBTU, Cegás, Celesc, Cesan, Ciasc, Codata, Conab, Copergás, Correios, Cosanpa, Dataprev, Deso, EBC, Ebserh, Embasa, Embrapa, Emgepron, Etice, Finep, Fomento Paraná, Hemobrás, Nav Brasil, Novacap, Portos do Paraná, Prodam (AM e SP), Prodeb, Prodepa, Prodesp, Sanepar, Serpro, Telebras, Terracap e Trensurb';
const ESTATAIS_NAO = 'Bahiagás, Banrisul, BNDES, Cagepa, Caixa, Casal, CEB, Cedae, Celepar, Cemig, Codevasf, Compesa, Copasa, CPTM, Eletronuclear, Infraero, Itaipu, Metrô de São Paulo, Metrô do DF, Porto de Santos, PortosRio, Procergs, Prodemge, Saneago e Sanesul';
const $ = (id) => document.getElementById(id);
let dados, exigencias = {}, mostrar = POR_VEZ;
/* Salvas e excluídas são de cada pessoa: ficam só no navegador dela. */
const lerIds = (nome) => { try { return new Set(JSON.parse(localStorage.getItem(nome) || '[]')); } catch { return new Set(); } };
const gravarIds = (nome, ids) => { try { localStorage.setItem(nome, JSON.stringify([...ids])); } catch { /* vale só nesta visita */ } };
const salvas = lerIds('salvas'), excluidas = lerIds('excluidas');
/* O perfil nunca sai do navegador: a conta de aderência é feita aqui. */
let perfil = Aderencia.limparPerfil((() => { try { return JSON.parse(localStorage.getItem('perfil')); } catch { return null; } })()), notas = new Map();
const temPerfil = () => perfil.capacidades.length > 0;
function gravarPerfil(novo) { perfil = Aderencia.limparPerfil(novo); notas = new Map(); try { localStorage.setItem('perfil', JSON.stringify(perfil)); } catch { /* vale só nesta visita */ } }
const nota = (l) => { if (!notas.has(l.id)) notas.set(l.id, Aderencia.pontuar(l, exigencias[l.id], perfil)); return notas.get(l.id); };
const NOMES = Object.fromEntries(Aderencia.CAPACIDADES.map((c) => [c.id, c.nome])); NOMES.outro = 'Outros itens';
const visiveis = () => dados.licitacoes.filter((l) => !excluidas.has(l.id));

/* Todo texto vem de órgãos públicos: entra como texto, nunca como HTML. */
function el(nome, props = {}, ...filhos) {
  const e = document.createElement(nome);
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v);
  e.append(...filhos.flat().filter((f) => f != null && f !== false));
  return e;
}
const icone = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); for (const [k, v] of Object.entries({ width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v); p.setAttribute('d', d); s.append(p); return s; };
const fora = (texto, url, classe = 'botao') => /^https?:\/\//i.test(url || '') && el('a', { class: classe, href: url, target: '_blank', rel: 'noopener noreferrer' }, texto);

const agora = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(' ', 'T');
const dias = (data) => Math.round((Date.parse(data.slice(0, 10)) - Date.parse(agora().slice(0, 10))) / 864e5);
const dia = (d) => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
const diaHora = (d) => d ? `${dia(d)} às ${d.slice(11, 16)}` : 'sem data';
const semanaDe = (d) => new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'UTC' });
const reais = (v) => v ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : 'Valor não informado';
const compacto = (v) => 'R$ ' + v.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const simples = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const plural = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

const situacao = (l) => l.situacao === 'aberta' && l.data && l.data < agora() ? 'encerrada' : l.situacao;
const aberta = (l) => situacao(l) === 'aberta';
const naSemana = (l) => aberta(l) && l.data && dias(l.data) <= 7;
const recente = (l) => -dias(l.publicada) < 2;
const ultimaMudanca = (l) => l.eventos.find((e) => e.tipo !== 'editada' || !l.eventos.some((o) => o.tipo !== 'editada' && o.quando.slice(0, 10) === e.quando.slice(0, 10)));
const local = (l) => [l.cidade, l.uf].filter(Boolean).join('/');
const selo = (texto, classe = '') => el('span', { class: 'selo ' + classe }, texto);

function selos(l) {
  const s = situacao(l), r = [];
  if (s !== 'aberta') r.push(selo(...TIPOS[s]));
  if (naSemana(l)) { const n = dias(l.data); r.push(selo(n === 0 ? 'É hoje' : n === 1 ? 'É amanhã' : `É esta semana, faltam ${n} dias`, 'semana')); }
  const m = ultimaMudanca(l);
  if (m && s === 'aberta' && -dias(m.quando) <= 7) r.push(selo(...TIPOS[m.tipo === 'suspensa' || m.tipo === 'revogada' || m.tipo === 'anulada' ? 'retomada' : m.tipo]));
  if (recente(l)) r.push(selo('Nova', 'boa'));
  r.push(...l.areas.map((a) => selo(AREAS[a])));
  if (l.exclusiva) r.push(perfil.meepp ? selo('Só ME e EPP') : selo('Só ME e EPP, fora para você', 'ruim'));
  if (l.foco === 'mista') r.push(selo('Compra mista'));
  const n = temPerfil() && nota(l);
  if (n) r.unshift(selo(`Aderência ${n.pct}%`, n.impedida ? '' : n.pct >= 70 ? 'boa' : n.pct >= 40 ? 'atencao' : ''));
  return el('div', { class: 'selos' }, r);
}
/* Termo de referência primeiro; sem ele, o edital. */
function documento(l) {
  const a = l.arquivos.find((x) => /termo de refer/i.test(x.tipo + ' ' + x.titulo)), b = l.arquivos.find((x) => /^edital/i.test(x.tipo)) || l.arquivos.find((x) => /^aviso/i.test(x.tipo));
  return { tr: a, edital: b };
}
function excluir(l, sim) {
  sim ? excluidas.add(l.id) : excluidas.delete(l.id);
  gravarIds('excluidas', excluidas);
  const y = scrollY; desenhar(); scrollTo(0, y);
  clearTimeout(excluir.relogio); $('aviso')?.remove();
  document.body.append(el('div', { id: 'aviso', role: 'status' }, sim ? 'Licitação excluída.' : 'Licitação resgatada.', el('button', { type: 'button', class: 'botao', onclick: () => excluir(l, !sim) }, 'Desfazer')));
  excluir.relogio = setTimeout(() => $('aviso')?.remove(), 7000);
}
const botaoExcluir = (l, antes) => { const fora = excluidas.has(l.id); return el('button', { type: 'button', class: fora ? 'botao metal' : 'botao', 'aria-label': `${fora ? 'Resgatar' : 'Excluir'}: ${l.resumo}`, onclick: () => { antes?.(); excluir(l, !fora); } }, fora ? 'Resgatar' : 'Excluir'); };
function cartao(l) {
  const { tr, edital } = documento(l), viva = aberta(l);
  return el('li', { class: 'licitacao' + (viva || situacao(l) === 'suspensa' ? '' : ' morta') },
    el('div', { class: 'quando numero' }, l.data ? [el('b', {}, l.data.slice(8, 10) + '/' + l.data.slice(5, 7)), `${l.data.slice(0, 4)}, ${l.data.slice(11, 16)}`, el('br'), semanaDe(l.data)] : 'Sem data'),
    el('div', {}, selos(l), el('button', { type: 'button', class: 'abre', onclick: () => abrir(l.id) }, l.resumo), el('div', { class: 'fraco' }, `${[l.orgao, l.unidade && !simples(l.orgao).includes(simples(l.unidade)) && l.unidade.length > 6 && l.unidade, local(l)].filter(Boolean).join(', ')}. ${l.modalidade} ${l.numero}`)),
    el('div', { class: 'lado' }, el('span', { class: 'valor numero' }, reais(l.valor)), tr && fora('Abrir TR', tr.url, 'botao metal'), edital && fora(/^aviso/i.test(edital.tipo) ? 'Abrir aviso' : 'Abrir edital', edital.url, tr ? 'botao' : 'botao metal'), !tr && !edital && fora('Ver a licitação', l.pagina, 'botao metal'), botaoExcluir(l)));
}

/* O que o edital pede, comparado com o perfil quando ele existe. */
function secaoAderencia(l) {
  const doc = exigencias[l.id], n = temPerfil() ? nota(l) : null, caps = doc?.caps || {};
  const onde = (id) => caps[id] ? `${caps[id].onde}${caps[id].pagina ? ', pág. ' + caps[id].pagina : ''}: “${caps[id].trecho}”` : 'No objeto ou nos itens';
  const linhas = n ? [...n.itens.map((i) => ({ id: i.id, tipo: `Comprado (${Math.round(100 * i.peso)}%)`, r: i.presa ? `Exige ${i.marcas.join(', ')}` : i.id === 'outro' ? 'Não reconhecido' : i.atende ? 'Atende' : 'Não atende', ok: i.atende })), ...n.citadas.slice(0, 14).map((c) => ({ id: c.id, tipo: `Citado ${c.n} vezes`, r: c.atende ? 'Atende' : 'Não atende', ok: c.atende }))]
    : Object.entries(caps).sort((a, b) => b[1].n - a[1].n).slice(0, 14).map(([id, c]) => ({ id, tipo: `Citado ${c.n} ${c.n === 1 ? 'vez' : 'vezes'}` }));
  const marcas = Object.entries(doc?.marcas || {}).sort((a, b) => b[1] - a[1]).slice(0, 8);
  return el('section', {}, el('h2', {}, n ? `Aderência estimada: ${n.pct}%` : 'O que o edital pede'),
    n?.impedida && el('p', {}, 'Licitação exclusiva para ME e EPP. Pelo seu perfil, sua empresa não pode participar.'),
    el('p', { class: 'fraco' }, doc?.lidos.length ? `Lido: ${[...new Set(doc.lidos)].join(' e ')}.` : doc?.marca ? 'O documento é imagem digitalizada ou está num formato que o robô não lê. Vale só o objeto.' : 'Documento ainda não lido. Vale só o objeto.', n?.vago ? ' O objeto é vago, então a conta usa o que o documento mais cita.' : ''),
    linhas.length > 0 && el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Exigência'), el('th', {}, 'Peso'), n && el('th', {}, 'Seu perfil'))), el('tbody', {}, linhas.map((x) => el('tr', {}, el('td', {}, NOMES[x.id], x.id !== 'outro' && el('div', { class: 'fraco' }, onde(x.id))), el('td', {}, x.tipo), n && el('td', {}, selo(x.r, x.ok ? 'boa' : 'atencao')))))),
    marcas.length > 0 && el('p', {}, 'Marcas citadas: ' + marcas.map(([m, v]) => `${m} (${v})`).join(', ') + '.'),
    doc?.selos.length > 0 && el('p', {}, 'Certificações citadas: ' + doc.selos.join(', ') + '.', n?.faltaSelo.length ? ` Fora do seu perfil: ${n.faltaSelo.join(', ')}.` : ''),
    !n && el('p', {}, el('a', { href: '#perfil', onclick: () => $('gaveta').close() }, temPerfil() ? 'Rever meu perfil' : 'Montar meu perfil para ver a aderência')));
}

/* Gaveta com tudo de uma licitação */
function calendario(l) {
  const f = (d) => d.toISOString().replace(/[-:]|\.\d+/g, ''), ini = new Date(l.data + '-03:00'), t = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, ' ');
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Panthera Pregao//PT-BR', 'BEGIN:VEVENT', `UID:${l.id}@panthera-pregao`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(ini)}`, `DTEND:${f(new Date(+ini + 36e5))}`, `SUMMARY:${t('Licitação: ' + l.resumo.slice(0, 90))}`, `DESCRIPTION:${t(l.orgao + ' - ' + l.pagina)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Licitação', 'TRIGGER:-P7D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  baixar(`licitacao-${l.id}.ics`, linhas.join('\r\n'), 'text/calendar');
}
function baixar(nome, texto, tipo) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo + ';charset=utf-8' })), a = el('a', { href: url, download: nome });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function abrir(id) {
  const l = dados.licitacoes.find((x) => x.id === id), g = $('gaveta');
  if (!l) return;
  const { tr, edital } = documento(l), s = situacao(l);
  const salvar = el('button', { type: 'button', class: 'botao', 'aria-pressed': salvas.has(id), onclick: () => {
    salvas.has(id) ? salvas.delete(id) : salvas.add(id);
    gravarIds('salvas', salvas);
    salvar.textContent = salvas.has(id) ? 'Tirar das salvas' : 'Salvar'; salvar.setAttribute('aria-pressed', salvas.has(id)); menu(); if (rota()[0] === 'salvas') desenhar();
  } }, salvas.has(id) ? 'Tirar das salvas' : 'Salvar');
  const linha = (t, v) => v ? [el('dt', {}, t), el('dd', {}, v)] : [];
  g.replaceChildren(
    el('div', { class: 'gaveta-topo' }, el('h2', { id: 'gaveta-titulo' }, `${l.modalidade} ${l.numero}`), el('button', { type: 'button', class: 'botao', onclick: () => g.close() }, 'Fechar')),
    el('div', { class: 'gaveta-corpo' }, selos(l),
      el('p', { class: 'objeto' }, l.objeto),
      el('div', { class: 'acoes' }, tr && fora('Abrir TR', tr.url, 'botao metal'), edital && fora(/^aviso/i.test(edital.tipo) ? 'Abrir aviso' : 'Abrir edital', edital.url, tr ? 'botao' : 'botao metal'), fora('Página oficial', l.pagina), fora('Portal da disputa', l.disputa), s === 'aberta' && l.data && el('button', { type: 'button', class: 'botao', onclick: () => calendario(l) }, 'Pôr na agenda'), salvar, botaoExcluir(l, () => g.close())),
      el('dl', {}, linha('Data da licitação', diaHora(l.data) + (l.data ? ` (${semanaDe(l.data)})` : '')), linha('Propostas desde', l.abertura && diaHora(l.abertura)), linha('Situação', s === 'aberta' ? 'Recebendo propostas' : TIPOS[s][0]), linha('Valor estimado', reais(l.valor)), linha('Órgão', l.orgao), linha('Unidade', l.unidade), linha('Local', local(l)), linha('Publicada no', dados.fontes.find((f) => f.chave === l.fonte)?.nome), linha('Processo', l.processo), linha('Registro de preços', l.precos ? 'Sim' : 'Não'), linha('Publicada em', diaHora(l.publicada))),
      secaoAderencia(l),
      el('section', {}, el('h2', {}, 'O que mudou'), l.eventos.length ? el('ul', { class: 'tempo' }, l.eventos.map((e) => el('li', {}, selo(...TIPOS[e.tipo]), ' ', el('span', { class: 'fraco' }, diaHora(e.quando)), el('p', {}, e.texto)))) : el('p', { class: 'fraco' }, 'Nenhuma mudança desde a publicação.')),
      l.itens.length > 0 && el('section', {}, el('h2', {}, l.totalItens > l.itens.length ? `Maiores itens (${l.itens.length} de ${l.totalItens})` : 'Itens'), el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Item'), el('th', {}, 'Quantidade'), el('th', {}, 'Valor'))), el('tbody', {}, l.itens.map((i) => el('tr', {}, el('td', {}, i.descricao), el('td', { class: 'numero' }, (i.quantidade ?? '').toLocaleString('pt-BR')), el('td', { class: 'numero' }, i.valor ? reais(i.valor) : '-')))))),
      l.arquivos.length > 0 && el('section', {}, el('h2', {}, 'Arquivos'), l.arquivos.map((a) => el('p', {}, fora(`${a.tipo}${a.titulo && a.titulo !== a.tipo ? ': ' + a.titulo : ''}`, a.url, ''))))));
  if (!g.open) g.showModal();
  g.scrollTop = 0;
}
$('gaveta').addEventListener('click', (e) => { if (e.target === $('gaveta')) $('gaveta').close(); });

/* Endereço: #tela?busca=...&uf=... Assim dá para guardar um filtro nos favoritos. */
const rota = () => { const [t, q] = location.hash.slice(1).split('?'); return [t || 'panorama', new URLSearchParams(q)]; };
const ir = (tela, filtros = {}) => { const q = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v)); return '#' + tela + (q.size ? '?' + q : ''); };

const DAS_TELAS = {
  semana: naSemana, aderentes: (l) => { const n = temPerfil() && nota(l); return !!n && n.pct >= 70 && !n.impedida; }, todas: () => true, salvas: (l) => salvas.has(l.id), excluidas: (l) => excluidas.has(l.id),
  ciber: (l) => l.areas.includes('ciber'), seginfo: (l) => l.areas.includes('seginfo'), redes: (l) => l.areas.includes('redes'),
};
/* Nas telas pessoais aparece tudo o que a pessoa escolheu, sem filtro de situação. */
const DAS_MINHAS = new Set(['salvas', 'excluidas']);
const daTela = (t) => (t === 'excluidas' ? dados.licitacoes : visiveis()).filter(DAS_TELAS[t]);
function menu() {
  const atual = rota()[0], quantas = (t) => DAS_MINHAS.has(t) ? daTela(t).length : visiveis().filter((l) => aberta(l) && l.foco === 'principal' && DAS_TELAS[t](l)).length;
  $('itens-do-menu').replaceChildren(...TELAS.flatMap(([grupo, itens]) => [el('div', { class: 'menu-grupo' }, grupo), ...itens.map(([id, nome, d]) => el('a', { class: 'menu-item', href: '#' + id, 'aria-current': atual === id && 'page' }, icone(d), nome, DAS_TELAS[id] && el('span', { class: 'numero' }, quantas(id))))]));
}
const cabecalho = (titulo, ...lado) => el('div', { class: 'cabecalho' }, el('h1', {}, titulo), el('div', {}, lado));

function telaLista(tela, q) {
  const nome = TELAS.flatMap((g) => g[1]).find((t) => t[0] === tela)[1], ordem = q.get('ordem') || (tela === 'aderentes' ? 'aderencia' : 'data'), sit = q.get('situacao') || (DAS_MINHAS.has(tela) ? 'qualquer' : 'aberta'), mista = q.get('mista') === '1' || DAS_MINHAS.has(tela);
  const mudar = (k, v) => { q.set(k, v); if (!v) q.delete(k); mostrar = POR_VEZ; history.replaceState(null, '', ir(tela, Object.fromEntries(q))); atualizar(); };
  const todas = daTela(tela);
  const escolha = (k, rotulo, opcoes, valor) => el('select', { 'aria-label': rotulo, onchange: (e) => mudar(k, e.target.value) }, opcoes.map(([v, t]) => el('option', { value: v, selected: v === valor }, t)));
  const lista = el('ul', { class: 'lista' }), conta = el('p', { class: 'fraco', role: 'status' }), mais = el('button', { type: 'button', class: 'botao mais', onclick: () => { mostrar += POR_VEZ; atualizar(); } }, 'Mostrar mais');
  let filtradas = [];
  function atualizar() {
    const b = simples(q.get('busca') || '').split(/\s+/).filter(Boolean), uf = q.get('uf'), s = q.get('situacao') || sit, comMista = q.get('mista') === '1' || DAS_MINHAS.has(tela), d = q.get('dia');
    filtradas = todas.filter((l) => (comMista || l.foco === 'principal') && (!uf || l.uf === uf) && (!d || l.data?.startsWith(d)) && (s === 'qualquer' || (s === 'cancelada' ? /revogada|anulada/.test(l.situacao) : situacao(l) === s)) && b.every((p) => simples([l.objeto, l.orgao, l.unidade, l.cidade, l.numero, l.processo, ...l.itens.map((i) => i.descricao)].join(' ')).includes(p)));
    const por = q.get('ordem') || ordem;
    const pontos = (l) => { const n = nota(l); return n ? n.pct - (n.impedida ? 200 : 0) : -300; };
    filtradas.sort(por === 'aderencia' ? (x, y) => pontos(y) - pontos(x) : por === 'valor' ? (x, y) => (y.valor || 0) - (x.valor || 0) : por === 'publicada' ? (x, y) => y.publicada.localeCompare(x.publicada) : (x, y) => (x.data || '9').localeCompare(y.data || '9'));
    conta.textContent = plural(filtradas.length, 'licitação', 'licitações') + (d ? ` em ${dia(d)}` : '');
    lista.replaceChildren(...filtradas.slice(0, mostrar).map(cartao));
    if (!filtradas.length) lista.append(el('li', { class: 'vazio' }, tela === 'salvas' && !todas.length ? 'Nada salvo ainda. Abra uma licitação e use o botão Salvar.' : tela === 'excluidas' && !todas.length ? 'Nada excluído. O que você excluir aparece aqui e pode ser resgatado.' : tela === 'aderentes' && !temPerfil() ? el('span', {}, 'Marque o que a sua empresa oferece para ver o que combina com ela. ', el('a', { href: '#perfil' }, 'Montar meu perfil')) : 'Nenhuma licitação com esses filtros.'));
    mais.hidden = filtradas.length <= mostrar;
  }
  const csv = () => {
    /* Aspas duplicadas, e apóstrofo antes de = + - @ para a planilha não executar fórmula. */
    const c = (v) => { const t = String(v ?? ''); return '"' + (/^[=+\-@\t\r]/.test(t) ? "'" : '') + t.replace(/"/g, '""') + '"'; };
    baixar('licitacoes.csv', '\ufeff' + [['Data', 'Situação', 'Objeto', 'Órgão', 'Cidade', 'UF', 'Modalidade', 'Número', 'Valor', 'Aderência (%)', 'Página'], ...filtradas.map((l) => [l.data ? diaHora(l.data) : '', situacao(l), l.objeto, l.orgao, l.cidade, l.uf, l.modalidade, l.numero, l.valor ? String(l.valor).replace('.', ',') : '', temPerfil() ? nota(l)?.pct ?? '' : '', l.pagina])].map((r) => r.map(c).join(';')).join('\r\n'), 'text/csv');
  };
  const ufs = [...new Set(todas.map((l) => l.uf).filter(Boolean))].sort();
  $('tela').replaceChildren(cabecalho(nome, el('button', { type: 'button', class: 'botao', onclick: csv }, 'Baixar planilha')),
    el('div', { class: 'filtros' }, el('input', { type: 'search', placeholder: 'Buscar por produto, órgão ou cidade', 'aria-label': 'Buscar', value: q.get('busca') || '', oninput: (e) => mudar('busca', e.target.value) }),
      escolha('uf', 'Estado', [['', 'Todos os estados'], ...ufs.map((u) => [u, u])], q.get('uf') || ''),
      tela !== 'semana' && escolha('situacao', 'Situação', [['aberta', 'Abertas'], ['suspensa', 'Suspensas'], ['cancelada', 'Canceladas'], ['encerrada', 'Encerradas'], ['qualquer', 'Qualquer situação']], sit),
      escolha('ordem', 'Ordem', [['data', 'Data mais próxima'], ['publicada', 'Publicadas por último'], ['valor', 'Maior valor'], ...(temPerfil() ? [['aderencia', 'Maior aderência']] : [])], ordem),
      !DAS_MINHAS.has(tela) && el('label', {}, el('input', { type: 'checkbox', checked: mista, onchange: (e) => mudar('mista', e.target.checked ? '1' : '') }), 'Incluir compras mistas')),
    el('div', { style: 'margin-bottom:10px' }, conta), lista, mais);
  atualizar();
}

const linhaDeMudanca = ({ l, e }) => el('button', { type: 'button', class: 'linha', onclick: () => abrir(l.id) }, el('span', { class: 'selos' }, selo(...TIPOS[e.tipo]), el('span', { class: 'fraco' }, diaHora(e.quando))), el('strong', {}, l.resumo), el('span', { class: 'fraco' }, `${l.orgao}. ${e.texto.length > 220 ? e.texto.slice(0, 220) + '…' : e.texto}`));
const mudancas = () => visiveis().filter((l) => l.foco === 'principal').flatMap((l) => l.eventos.map((e) => ({ l, e }))).sort((a, b) => b.e.quando.localeCompare(a.e.quando));

function telaMudancas(q) {
  const tipo = q.get('tipo') || '', grupos = { cancelada: ['revogada', 'anulada'], suspensa: ['suspensa'], adiada: ['adiada', 'antecipada'], editada: ['editada'], retomada: ['retomada'] };
  const lista = mudancas().filter(({ e }) => !tipo || grupos[tipo]?.includes(e.tipo));
  $('tela').replaceChildren(cabecalho('Mudanças', el('select', { 'aria-label': 'Tipo de mudança', onchange: (e) => { mostrar = POR_VEZ; location.hash = ir('mudancas', { tipo: e.target.value }); } }, [['', 'Todas'], ['cancelada', 'Canceladas'], ['suspensa', 'Suspensas'], ['adiada', 'Data alterada'], ['editada', 'Editadas'], ['retomada', 'Retomadas']].map(([v, t]) => el('option', { value: v, selected: v === tipo }, t)))),
    el('div', { class: 'painel' }, lista.length ? lista.slice(0, mostrar).map(linhaDeMudanca) : el('p', { class: 'vazio' }, 'Nenhuma mudança desse tipo.')),
    lista.length > mostrar ? el('button', { type: 'button', class: 'botao mais', onclick: () => { mostrar += POR_VEZ; telaMudancas(q); } }, 'Mostrar mais') : '');
}

function telaPanorama() {
  const abertas = visiveis().filter((l) => aberta(l) && l.foco === 'principal'), semana = abertas.filter(naSemana), novas = abertas.filter((l) => -dias(l.publicada) < 2), mud = mudancas(), ultimos7 = mud.filter((m) => -dias(m.e.quando) <= 7);
  const numero = (rotulo, valor, detalhe, href) => el('a', { class: 'cartao', href }, el('span', { class: 'fraco' }, rotulo), el('b', { class: 'numero' }, valor), el('span', { class: 'fraco' }, detalhe));
  const hoje = agora().slice(0, 10), serie = Array.from({ length: 30 }, (_, i) => { const d = new Date(Date.parse(hoje) + i * 864e5).toISOString().slice(0, 10); return { d, n: abertas.filter((l) => l.data?.startsWith(d)).length }; }), maior = Math.max(1, ...serie.map((x) => x.n));
  const dica = (e, x) => { $('dica')?.remove(); const r = e.currentTarget.getBoundingClientRect(); document.body.append(el('div', { id: 'dica', style: `left:${Math.max(80, Math.min(innerWidth - 80, r.left + r.width / 2))}px;top:${r.bottom - r.height * x.n / maior}px` }, `${dia(x.d)}: ${plural(x.n, 'licitação', 'licitações')}`)); }, some = () => $('dica')?.remove();
  const barras = el('div', { class: 'barras' }, serie.map((x) => { const rotulo = `${dia(x.d)}: ${plural(x.n, 'licitação', 'licitações')}`; return el('button', { type: 'button', class: x.d === hoje ? 'hoje' : '', 'aria-label': rotulo, onmouseenter: (e) => dica(e, x), onfocus: (e) => dica(e, x), onmouseleave: some, onblur: some, onclick: () => { some(); location.hash = ir('todas', { dia: x.d }); } }, el('i', { style: `height:${100 * x.n / maior}%` })); }));
  const contar = (f) => Object.entries(abertas.reduce((m, l) => { for (const k of [f(l)].flat()) if (k) m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const ranking = (itens, href, nome = (k) => k) => itens.map(([k, n]) => el('a', { class: 'barra-linha', href: href(k) }, el('span', {}, nome(k)), el('span', { class: 'numero' }, n), el('span', { class: 'barra-trilho' }, el('i', { style: `width:${Math.max(2, 100 * n / itens[0][1])}%` }))));
  $('tela').replaceChildren(cabecalho('Panorama'),
    el('div', { class: 'cartoes' }, numero('Abertas agora', abertas.length, 'recebendo propostas', '#todas'), numero('Esta semana', semana.length, 'nos próximos 7 dias', '#semana'), numero('Publicadas há pouco', novas.length, 'hoje e ontem', ir('todas', { ordem: 'publicada' })), numero('Mudanças', ultimos7.length, 'nos últimos 7 dias', '#mudancas'), numero('Valor estimado', compacto(abertas.reduce((s, l) => s + (l.valor || 0), 0)), 'soma das abertas', ir('todas', { ordem: 'valor' }))),
    el('div', { class: 'grade' },
      el('div', {}, el('section', { class: 'painel' }, el('h2', {}, 'Licitações por dia, próximos 30 dias'), barras, el('div', { class: 'eixo numero' }, [0, 10, 20, 29].map((i) => el('span', {}, i ? serie[i].d.slice(8) + '/' + serie[i].d.slice(5, 7) : 'Hoje')))),
        el('section', {}, el('div', { class: 'cabecalho' }, el('h2', {}, 'As próximas'), el('a', { href: '#semana' }, 'Ver a semana')), el('ul', { class: 'lista' }, abertas.slice(0, 6).map(cartao)))),
      el('div', {}, el('section', { class: 'painel' }, el('h2', {}, 'Por área'), ranking(contar((l) => l.areas), (k) => '#' + k, (k) => AREAS[k])),
        el('section', { class: 'painel' }, el('h2', {}, 'Últimas mudanças'), mud.length ? mud.slice(0, 5).map(linhaDeMudanca) : el('p', { class: 'fraco' }, 'Nenhuma mudança ainda.')),
        el('section', { class: 'painel' }, el('h2', {}, 'Por estado'), ranking(contar((l) => l.uf).slice(0, 8), (k) => ir('todas', { uf: k }))))));
}

function telaPerfil() {
  const caixa = (campo, valor, texto) => el('label', {}, el('input', { type: 'checkbox', checked: perfil[campo].includes(valor), onchange: (e) => { gravarPerfil({ ...perfil, [campo]: e.target.checked ? [...perfil[campo], valor] : perfil[campo].filter((v) => v !== valor) }); menu(); } }), texto);
  const bloco = (titulo, itens) => el('fieldset', { class: 'painel' }, el('legend', {}, titulo), el('div', { class: 'opcoes' }, itens));
  const arquivo = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
    const recado = $('recado');
    try { const novo = Aderencia.limparPerfil(JSON.parse(await e.target.files[0].text())); if (!novo.capacidades.length) throw new Error('vazio'); gravarPerfil(novo); menu(); telaPerfil(); $('recado').textContent = 'Perfil carregado.'; } catch { recado.textContent = 'Esse arquivo não é um perfil válido.'; }
  } });
  const grupos = [...new Set(Aderencia.CAPACIDADES.map((c) => c.grupo))];
  $('tela').replaceChildren(cabecalho('Meu perfil', el('button', { type: 'button', class: 'botao metal', onclick: () => arquivo.click() }, 'Carregar arquivo'), ' ', el('button', { type: 'button', class: 'botao', onclick: () => baixar('perfil.json', JSON.stringify(perfil, null, 2), 'application/json') }, 'Baixar arquivo'), ' ', el('button', { type: 'button', class: 'botao', onclick: () => { if (confirm('Limpar todo o perfil deste navegador?')) { gravarPerfil(null); menu(); telaPerfil(); } } }, 'Limpar'), arquivo),
    el('p', {}, 'Marque o que a sua empresa oferece. O perfil fica só neste navegador e não é enviado a lugar nenhum.'), el('p', { id: 'recado', role: 'status', class: 'fraco' }),
    ...grupos.map((g) => bloco(g, Aderencia.CAPACIDADES.filter((c) => c.grupo === g).map((c) => caixa('capacidades', c.id, c.nome)))),
    bloco('Marcas com que trabalha', Aderencia.MARCAS.map((m) => caixa('marcas', m.nome, m.nome))),
    bloco('Certificações da empresa', Aderencia.SELOS.map((s) => caixa('selos', s.nome, s.nome))),
    bloco('Porte', el('label', {}, el('input', { type: 'checkbox', checked: perfil.meepp, onchange: (e) => { gravarPerfil({ ...perfil, meepp: e.target.checked }); menu(); } }), 'É ME ou EPP')));
}

function telaSobre() {
  const p = (...t) => el('p', {}, t);
  $('tela').replaceChildren(cabecalho('Como funciona'), el('div', { class: 'painel texto' },
    el('h2', {}, 'De onde vem'), p('Um robô lê quatro portais oficiais de manhã e à noite.'),
    el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Portal'), el('th', {}, 'Licitações'), el('th', {}, 'Última leitura'))), el('tbody', {}, dados.fontes.map((f) => el('tr', {}, el('td', {}, f.nome), el('td', { class: 'numero' }, dados.licitacoes.filter((l) => l.fonte === f.chave).length), el('td', { class: 'numero' }, (f.ok ? '' : 'Falhou. ') + (f.lida ? diaHora(f.lida) : 'nunca')))))),
    p('O PNCP reúne União, estados, municípios e muitas estatais. A Sanepar também publica nele: o site dela entra para pegar o que faltar. Pregão repetido em dois portais aparece uma vez só.'),
    el('h2', {}, 'Estatais'), p('Achei publicações destas no PNCP, então elas entram na leitura: ' + ESTATAIS_SIM + '.'), p('Destas não achei publicação no PNCP e o robô ainda não lê o portal próprio. Consulte direto: ' + ESTATAIS_NAO + '.'), p('Licitações-e, BLL, BNC, UNGM (ONU) e parte do Sistema S barram robôs ou pedem captcha, e por isso ficam de fora. O que for publicado também no PNCP aparece aqui.'),
    el('h2', {}, 'Como é a triagem'), p('O robô busca palavras de cibersegurança, segurança da informação e redes, e depois confere o objeto e os itens. Compra mista é a que tem algum item da área no meio de outros produtos, como um switch numa compra de computadores. Ela fica escondida até você marcar a opção.'),
    el('h2', {}, 'Qual é a data'), p('É o fim do prazo para enviar proposta, no horário de Brasília. Na maioria dos pregões, a sessão começa logo em seguida. Confirme no edital.'),
    el('h2', {}, 'O que conta como mudança'), p('Data, situação, objeto, valor e arquivos são comparados a cada leitura. As retificações e as justificativas vêm do histórico do PNCP. Na Petrobras, uma oportunidade cancelada some da lista sem aviso, e a página não tem como saber.'),
    el('h2', {}, 'Como é a aderência'), p('O robô lê o termo de referência e o edital, e anota o que cada um pede. O percentual compara isso com o seu perfil: conta quanto do que está sendo comprado você oferece, pelo valor dos itens, e desconta até 30% pelo que o documento cita e você não oferece. Se a compra exige uma marca fora do seu perfil, aquela parte conta como zero.'), p('É uma estimativa para ordenar a leitura. Ela não confere requisito por requisito, atestados nem preço. Um documento pode exigir uma função específica que o produto não tem.'),
    el('h2', {}, 'Salvas e excluídas'), p('Ficam guardadas só neste navegador. Em outro aparelho, ou se você limpar os dados do navegador, a lista começa vazia. O boletim por e-mail não sabe o que você excluiu.'),
    el('h2', {}, 'Limites'), p('A triagem é automática e pode errar. O resumo é um trecho do objeto publicado. Antes de participar, leia o edital.'),
    ));
}

function desenhar() {
  const [tela, q] = rota();
  menu(); $('dica')?.remove();
  if (tela === 'mudancas') telaMudancas(q); else if (tela === 'sobre') telaSobre(); else if (tela === 'perfil') telaPerfil(); else if (DAS_TELAS[tela]) telaLista(tela, q); else telaPanorama();
}
const fecharMenu = () => { $('menu').classList.remove('aberto'); $('abrir-menu').setAttribute('aria-expanded', 'false'); };
$('abrir-menu').onclick = () => $('abrir-menu').setAttribute('aria-expanded', $('menu').classList.toggle('aberto'));
$('itens-do-menu').addEventListener('click', fecharMenu);
$('tela').addEventListener('click', fecharMenu);
addEventListener('hashchange', () => { mostrar = POR_VEZ; desenhar(); scrollTo(0, 0); });

fetch('dados/licitacoes.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(async (d) => {
  exigencias = await fetch('dados/exigencias.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  dados = d;
  const horas = (Date.parse(agora()) - Date.parse(d.atualizado)) / 36e5;
  $('atualizado').textContent = (innerWidth < 760 ? '' : 'Atualizado em ') + `${d.atualizado.slice(8, 10)}/${d.atualizado.slice(5, 7)} às ${d.atualizado.slice(11, 16)}` + (horas > 30 ? ' (atrasado)' : '');
  desenhar();
}).catch(() => $('tela').replaceChildren(el('p', { class: 'vazio' }, 'Não consegui carregar as licitações. Recarregue a página em alguns minutos.')));
