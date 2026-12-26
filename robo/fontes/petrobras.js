'use strict';
/* Petrobras, Transpetro e controladas: lista pública do Petronect, com tudo em um arquivo só. */
const { buscarJson } = require('../rede.js');
const { limpar } = require('../texto.js');

const API = 'https://www.petronect.com.br/sap/opu/odata/SAP/';
const PAGINA = 'https://www.petronect.com.br/irj/go/km/docs/pccshrcontent/Site%20Content%20(Legacy)/Portal2018/pt/lista_licitacoes_publicadas_ft.html';
const EMPRESAS = { 'Petróleo Brasileiro S. A.': 'Petrobras' };

async function procurar() {
  const r = await buscarJson(API + "YPCON_GET_XML_SRV/getXMLSet('01')?$format=json", { prazo: 60000 }), lista = JSON.parse(r?.d?.EvXml || '{}').TAB;
  if (!Array.isArray(lista) || !lista.length) throw new Error('lista vazia');
  return lista.map((x) => {
    const regioes = [...new Set((x.REGIONS || []).map((y) => y.REGION))];
    return {
      id: `petro-${x.OPPORT_NUM}`, objeto: limpar(x.DESC_OBJ_CONTRAT || x.OPPORT_DESCR), orgao: EMPRESAS[x.COMPANY_DESC] || limpar(x.COMPANY_DESC), unidade: '', cidade: '', uf: regioes.length === 1 ? regioes[0] : '', numero: x.OPPORT_NUM, modalidade: 'Oportunidade', precos: false, valor: null,
      abertura: x.START_DATE ? `${x.START_DATE}T${x.START_HOUR}` : null, data: x.END_DATE ? `${x.END_DATE}T${x.END_HOUR}` : null, publicada: `${x.POSTING_DATE || x.START_DATE}T00:00:00`, situacao: /suspens/i.test(x.SUB_STATUS) ? 'suspensa' : /cancel|revog/i.test(x.SUB_STATUS) ? 'revogada' : 'aberta',
      pagina: PAGINA, disputa: null, versao: `${x.END_DATE}${x.END_HOUR}${x.SUB_STATUS}${(x.ANEXOS || []).length}`,
      arquivos: (x.ANEXOS || []).filter((a) => /^\w+$/.test(a.PHIO_OBJID || '')).map((a) => ({ tipo: /^edital/i.test(a.DESCRIPTION) ? 'Edital' : 'Anexo', titulo: limpar(a.DESCRIPTION).slice(0, 120), url: `${API}YPCON_PUB_ATTACHMENT_DOWNLOAD_SRV/attachmentSet('${a.PHIO_OBJID}')/$value` })),
      itensLidos: (x.ITEMS || []).map((i) => ({ descricao: limpar(i.ITEM_DESC), quantidade: null, valor: null })),
    };
  });
}
const lerItens = async (l) => l.itensLidos || [];
async function completar(l) { l.oficiais = []; }
/* Quem sai da lista antes do prazo não diz o motivo: fica o último estado conhecido. */
const reler = async () => null;
module.exports = { nome: 'Petronect (Petrobras)', procurar, lerItens, completar, reler };
