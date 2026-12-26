'use strict';
/* Portal Nacional de Contratações Públicas: União, estados, municípios e boa parte das estatais. */
const { buscarJson, emFila } = require('../rede.js');
const { TERMOS } = require('../triagem.js');
const { SITUACOES, doHistorico } = require('../mudancas.js');
const { limpar, http } = require('../texto.js');

const SIMULTANEAS = 8;
const partes = (id) => { const [cnpj, ano, seq] = id.split('-'); return { cnpj, ano, seq }; };
const base = (id, api) => { const p = partes(id); return `https://pncp.gov.br/api/${api}/v1/orgaos/${p.cnpj}/compras/${p.ano}/${p.seq}`; };
const segundos = (d) => (d ? (d.length === 16 ? d + ':00' : d.slice(0, 19)) : null);

/* A própria busca já traz data, situação e valor. */
function daBusca(x) {
  const [, cnpj, ano, seq] = /(\d{14})\/(\d{4})\/(\d+)$/.exec(x.item_url) || [];
  return cnpj && {
    id: `${cnpj}-${ano}-${seq}`, objeto: limpar(x.description), orgao: limpar(x.orgao_nome), unidade: limpar(x.unidade_nome), cidade: x.municipio_nome || '', uf: x.uf || '',
    numero: String(x.numero || seq).includes('/') ? x.numero : `${x.numero || seq}/${x.ano}`, modalidade: x.modalidade_licitacao_nome || '', precos: !!x.srp, valor: x.valor_total_estimado || null,
    abertura: segundos(x.data_inicio_vigencia), data: segundos(x.data_fim_vigencia), publicada: segundos(x.data_publicacao_pncp), situacao: SITUACOES[x.situacao_id] || 'aberta',
    pagina: `https://pncp.gov.br/app/editais/${cnpj}/${ano}/${seq}`, disputa: http(x.link_sistema_origem), versao: x.data_atualizacao_pncp || '',
  };
}

async function procurar() {
  const achadas = new Map(), falhas = [];
  await emFila(TERMOS, SIMULTANEAS, async (termo) => {
    try {
      for (let pagina = 1; pagina <= 4; pagina++) {
        const r = await buscarJson(`https://pncp.gov.br/api/search/?q=${encodeURIComponent(termo)}&tipos_documento=edital&ordenacao=-data&pagina=${pagina}&tam_pagina=500&status=recebendo_proposta`);
        for (const x of r?.items || []) { const l = daBusca(x); if (l) achadas.set(l.id, l); }
        if (!r || pagina * 500 >= r.total) break;
      }
    } catch (e) { falhas.push(termo); console.error(`PNCP ${termo}: ${e.message}`); }
  });
  if (falhas.length > TERMOS.length / 3) throw new Error(`${falhas.length} de ${TERMOS.length} buscas falharam`);
  return [...achadas.values()];
}

const lerItens = async (l) => ((await buscarJson(base(l.id, 'pncp') + '/itens?pagina=1&tamanhoPagina=500')) || []).map((i) => ({ descricao: limpar(i.descricao), quantidade: i.quantidade, valor: i.valorTotal, beneficio: i.tipoBeneficio }));

async function completar(l, antiga) {
  const [arquivos, historico] = await Promise.all([buscarJson(base(l.id, 'pncp') + '/arquivos'), buscarJson(base(l.id, 'pncp') + '/historico?pagina=1&tamanhoPagina=500').catch(() => null)]);
  l.arquivos = (arquivos || []).filter((a) => a.statusAtivo !== false && http(a.url)).map((a) => ({ tipo: a.tipoDocumentoNome || 'Arquivo', titulo: limpar(a.titulo).slice(0, 120), url: a.url }));
  l.registros = historico?.length ?? antiga?.registros ?? 0;
  l.oficiais = historico ? doHistorico(historico) : (antiga?.eventos || []).filter((e) => e.oficial);
}

/* Saiu da busca: ou o prazo acabou, ou foi cancelada. O histórico diz se vale gastar uma consulta. */
async function reler(antiga) {
  const historico = await buscarJson(base(antiga.id, 'pncp') + '/historico?pagina=1&tamanhoPagina=500');
  if (!historico || historico.length === antiga.registros) return null;
  const d = await buscarJson(base(antiga.id, 'consulta'));
  if (!d) return null;
  return { ...antiga, objeto: limpar(d.objetoCompra), valor: d.valorTotalEstimado || null, abertura: d.dataAberturaProposta, data: d.dataEncerramentoProposta, situacao: SITUACOES[d.situacaoCompraId] || 'aberta' };
}
module.exports = { nome: 'PNCP', procurar, lerItens, completar, reler };
