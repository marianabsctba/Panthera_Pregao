'use strict';
/* Transforma o que mudou em eventos com nome de gente: adiada, suspensa, revogada... */

const SITUACOES = { 1: 'aberta', 2: 'revogada', 3: 'anulada', 4: 'suspensa' };
const DIA = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}${d.slice(11, 16) ? ' às ' + d.slice(11, 16) : ''}` : 'sem data');

/* Compara a leitura anterior com a de agora. */
function comparar(antes, agora, quando) {
  const e = [], junta = (tipo, texto) => e.push({ quando, tipo, texto });
  if (antes.situacao !== agora.situacao) {
    if (agora.situacao === 'aberta') junta('retomada', `Voltou a valer. Data: ${DIA(agora.data)}.`);
    else junta(agora.situacao, `A licitação foi ${agora.situacao} pelo órgão.`);
  }
  if ((antes.data || '') !== (agora.data || '')) {
    const tipo = antes.data && agora.data && agora.data < antes.data ? 'antecipada' : 'adiada';
    junta(tipo, `A data passou de ${DIA(antes.data)} para ${DIA(agora.data)}.`);
  }
  const partes = [];
  if (antes.objeto !== agora.objeto) partes.push('o texto do objeto');
  if ((antes.valor || 0) !== (agora.valor || 0)) partes.push('o valor estimado');
  const velhos = new Set((antes.arquivos || []).map((a) => a.url)), novos = (agora.arquivos || []).filter((a) => !velhos.has(a.url));
  if (novos.length) partes.push(novos.length === 1 ? `um arquivo novo (${novos[0].tipo})` : `${novos.length} arquivos novos`);
  if (partes.length) junta('editada', `Mudou: ${partes.join(', ')}.`);
  return e;
}

/* O histórico oficial traz a retificação e, às vezes, a justificativa do órgão. */
function doHistorico(historico) {
  const e = [];
  for (const h of historico || []) {
    if (h.categoriaLogManutencao !== 1 || h.tipoLogManutencao === 0) continue;
    const motivo = String(h.justificativa || '').replace(/\s+/g, ' ').trim(), quando = h.logManutencaoDataInclusao;
    const m = motivo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const tipo = /revog/.test(m) ? 'revogada' : /anula(d|c)/.test(m) ? 'anulada' : /suspen/.test(m) ? 'suspensa' : /prorrog|adiad|adiament|nova data|remarc|reagend|reabert/.test(m) ? 'adiada' : 'editada';
    const anterior = e.at(-1);
    if (anterior && anterior.texto === (motivo || anterior.texto) && anterior.quando.slice(0, 10) === quando.slice(0, 10)) continue;
    e.push({ quando, tipo, texto: motivo || 'O órgão retificou a publicação, sem informar o motivo.', oficial: true });
  }
  return e;
}

/* Suspensa ou cancelada sem justificativa: o evento usa a data da última retificação oficial. */
function daSituacao(l, eventos) {
  if (l.situacao === 'aberta' || eventos.some((e) => e.tipo === l.situacao)) return [];
  const ultima = eventos.filter((e) => e.oficial).map((e) => e.quando).sort().at(-1) || l.publicada;
  return ultima ? [{ quando: ultima, tipo: l.situacao, texto: `Consta como ${l.situacao} no portal, sem motivo informado.`, oficial: true }] : [];
}

/* Junta tudo sem repetir, do mais novo para o mais antigo. */
function juntar(...listas) {
  const vistos = new Set();
  return listas.flat().filter((x) => { const c = `${x.quando}|${x.tipo}|${x.texto}`; return !vistos.has(c) && vistos.add(c); }).sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, 20);
}

module.exports = { daSituacao, SITUACOES, comparar, doHistorico, juntar, DIA };
