'use strict';
/* Portal de Compras Públicas: usado por prefeituras, câmaras, autarquias e estatais. */
const { buscarJson, emFila } = require('../rede.js');
const { limpar, http } = require('../texto.js');

const API = 'https://compras.api.portaldecompraspublicas.com.br/v2/licitacao';
const PALAVRAS = ['segurança da informação', 'cibern', 'cibersegurança', 'firewall', 'antivírus', 'pentest', 'vulnerabilidade', 'SIEM', 'endpoint', 'certificado digital', 'certificados digitais', 'LGPD', 'proteção de dados', 'backup', 'internet', 'fibra óptica', 'rede lógica', 'cabeamento', 'rede de dados', 'infraestrutura de rede', 'switch', 'wi-fi', 'wireless', 'SD-WAN', 'link dedicado', 'comunicação de dados'];
const SITUACOES = { 1: 'aberta', 14: 'aberta', 13: 'aberta', 15: 'suspensa', 11: 'revogada' };

function ler(x) {
  const u = x.unidadeCompradora || {}, situacao = SITUACOES[x.status?.codigo] || (/suspens/i.test(x.status?.descricao) ? 'suspensa' : /revog|cancel/i.test(x.status?.descricao) ? 'revogada' : /anulad/i.test(x.status?.descricao) ? 'anulada' : 'aberta');
  return {
    id: `pcp-${x.codigoLicitacao}`, objeto: limpar(x.resumo), orgao: limpar(x.razaoSocial), unidade: '', cidade: u.cidade || '', uf: u.uf || '', numero: x.numero || '', modalidade: x.tipoLicitacao?.tipoLicitacao || x.tipoLicitacao?.modalidadeLicitacao || '',
    precos: /registro de pre/i.test(x.resumo || ''), valor: null, abertura: x.dataHoraInicioPropostas, data: x.dataHoraFinalPropostas, publicada: x.dataHoraPublicacao, situacao,
    pagina: 'https://www.portaldecompraspublicas.com.br/processos' + x.urlReferencia, disputa: null, versao: `${x.status?.codigo}|${x.dataHoraFinalPropostas}`,
  };
}
async function procurar(agora) {
  const achadas = new Map(); let falhas = 0;
  await emFila(PALAVRAS, 4, async (p) => {
    try {
      const r = await buscarJson(`${API}/processos?objeto=${encodeURIComponent(p)}&pagina=1&limitePagina=50`);
      for (const x of r?.result || []) { const l = ler(x); if (l.data > agora && l.publicada) achadas.set(l.id, l); }
    } catch (e) { falhas++; console.error(`Compras Públicas ${p}: ${e.message}`); }
  });
  if (falhas > PALAVRAS.length / 3) throw new Error(`${falhas} de ${PALAVRAS.length} buscas falharam`);
  return [...achadas.values()];
}
async function lerItens(l) {
  const r = await buscarJson(`${API}/${l.id.slice(4)}/itens?pagina=1`);
  const lista = r?.isLote ? (r.lotes?.result || []).flatMap((x) => x.itens || []) : r?.itens?.result || [];
  const itens = lista.map((i) => ({ descricao: limpar(i.descricao), quantidade: i.quantidade, valor: (i.valorReferencia || 0) * (i.quantidade || 0), beneficio: /exclusiv/i.test(i.participacao?.descricao || '') ? 1 : 0 }));
  return itens;
}
async function completar(l) {
  const grupos = await buscarJson(`${API}/${l.id.slice(4)}/documentos`);
  l.arquivos = (Array.isArray(grupos) ? grupos : []).flatMap((g) => (g.documentos || []).filter((d) => http(d.url)).map((d) => ({ tipo: g.tipo || 'Arquivo', titulo: limpar(d.nome).slice(0, 120), url: d.url })));
  l.oficiais = [];
}
async function reler(antiga) {
  const r = await buscarJson(`${API}/processos?processo=${encodeURIComponent(antiga.numero)}&pagina=1&limitePagina=50`);
  const x = (r?.result || []).find((y) => `pcp-${y.codigoLicitacao}` === antiga.id);
  return x ? { ...antiga, ...ler(x), valor: antiga.valor } : null;
}
module.exports = { nome: 'Portal de Compras Públicas', procurar, lerItens, completar, reler };
