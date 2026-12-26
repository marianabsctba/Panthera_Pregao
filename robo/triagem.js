'use strict';
/* Decide se uma licitação interessa e em quais áreas entra.
   A busca do PNCP acha a palavra em qualquer canto do processo, então ela só traz candidatas. */

const AREAS = { ciber: 'Cibersegurança', seginfo: 'Segurança da informação', redes: 'Redes' };

/* O que se pergunta ao PNCP. */
const TERMOS = [
  '"segurança da informação"', '"segurança cibernética"', 'cibersegurança', 'cibernética', 'firewall', 'NGFW', 'antivírus', 'EDR', 'XDR', 'SIEM',
  '"centro de operações de segurança"', 'pentest', '"teste de intrusão"', '"testes de invasão"', '"gestão de vulnerabilidades"', '"segurança de rede"', '"segurança de redes"',
  '"segurança de perímetro"', '"proteção de endpoint"', 'antispam', 'WAF', 'DDoS', '"cofre de senhas"', '"acesso privilegiado"', '"autenticação multifator"',
  '"certificado digital"', '"certificados digitais"', '"certificação digital"', '"proteção de dados pessoais"', '"adequação à LGPD"', '"encarregado de dados"', '"solução de backup"', '"backup em nuvem"', '"continuidade de negócios"',
  '"rede lógica"', '"cabeamento estruturado"', '"infraestrutura de rede"', '"rede de dados"', '"rede sem fio"', '"access point"', '"ponto de acesso"', '"switch gerenciável"', 'switches', 'roteador',
  '"link de internet"', '"link dedicado"', '"internet dedicada"', '"acesso à internet"', '"comunicação de dados"', '"fibra óptica"', 'SD-WAN', 'MPLS',
];

const FORTES = {
  ciber: /ciberseguranc|cyber|cibernetic|\bfirewalls?\b|\bngfw\b|\bsiem\b|anti-?virus|anti-?malware|anti-?spam|balanceamento de carga|\b[emx]dr\b|\bsoc\b|security operations|centro de operacoes de seguranca|pentest|testes? de (intrusao|invasao|penetracao)|vulnerabilidades? (tecnic|de (rede|sistema|software|seguranca))|(gestao|analise|varredura|gerenciamento) de vulnerabilidades|seguranca (de|da|das|em|para) (rede|redes|perimetro|borda|endpoints?|nuvem|e-?mail)\b(?! (de|eletric))|protecao de (endpoints?|estacoes)|\bwaf\b|\bddos\b|\bdlp\b|cofre de senhas|(acesso|acessos|contas) privilegiad|multifator|phishing|intrusao de rede|\b[fF]ortigate\b|\bfortinet\b|\bsophos\b|palo alto networks|\bkaspersky\b/,
  seginfo: /seguranca da informacao|(certificad|certificac)(o|os|ao|oes) digita(l|is)|\bicp-?brasil\b|\blgpd\b|protecao de dados( pessoais)?|encarregado (de|pelo tratamento de) dados|privacidade de dados|\b27001\b|(solucao|software|licencas?|sistema|servicos?|appliances?|ferramenta) (de|para) (backup|copia de seguranca)|backup (em nuvem|corporativo|gerenciado)|continuidade de negocio/,
  redes: /rede logica|redes logicas|cabeamento( de rede)?( estruturado)|infraestrutura (fisica )?de redes?\b(?! (de|eletric))|redes? de (dados|computadores)|rede (sem fio|wi-?fi|wireless|local|corporativa)|access points?|pontos? de acesso (sem fio|wi-?fi|wireless|a internet)|\bswitch(es)?\b(?! (hdmi|de luz|kvm))|\brote?adores?\b|\b(link|links|circuitos?) (de |dedicado|de acesso)[a-z ]{0,25}(internet|dados|dedicado)?|internet (banda larga|dedicada|fibra|via|corporativa|por|em|de|ip)|(acesso|conexao|conectividade|servicos?|provimento|provedor|fornecimento|sinal) (a |de |com a )?internet|comunicacao de dados|\bsd-?wan\b|\bmpls\b|backbone|\bw?lan\b|telecomunicac|equipamentos? de (rede|conectividade)\b(?! (de|eletric))|ativos de rede/,
};

/* Itens têm texto solto ("TV com wi-fi", "computador com rede"): só vale o que é o próprio produto. */
const ITEM = {
  ciber: /^(.{0,60}\b)?(firewall|ngfw|antivirus|anti-virus|siem|edr|xdr|pentest|waf|antispam|teste de intrusao|seguranca cibernetica)\b/,
  seginfo: /^(.{0,40}\b)?(certificad[oa]s? digita(l|is)|certificacao digital|software de backup|seguranca da informacao)\b/,
  redes: /^(.{0,30}\b)?(switch(es)?\b(?! (hdmi|kvm))|access point|ponto de acesso|patch panel|roteador|cabeamento estruturado|link de internet|acesso a internet|rack (de|para) rede)/,
};

/* Sistemas de gestão, eventos e obras citam segurança ou internet de passagem. */
const PASSAGEM = /gestao (publica|escolar|hospitalar|de saude|da saude|tributaria|municipal|documental|de pessoas|educacional|legislativa)|software de gestao|sistemas? (integrado|informatizado|web)|vale alimentacao|extintor|transporte escolar|consignac|videomonitoramento|\bcftv\b|circuito fechado|cidade inteligente|parceria publico|genero.? alimenticio|merenda|combustive|medicament|limpeza urbana|iluminacao publica|manutencao predial|producao .{0,20}eventos|shows?\b|veiculos? (automotor|eletric)|placas veiculares|hotelaria|hospedagem, no municipio|balanco|\bsiafic\b|digitalizacao (e|de) |cartuchos?|garrafas? de tinta|\btoner|servicos eletricos|carimbos|material (esportivo|grafico|de limpeza)|laborator/;
/* "Rede" e "roteador" de outra natureza. */
const FALSOS = /rede (eletrica|de agua|de esgoto|coletora|de drenagem|de distribuicao|hidraulica|de gas|municipal de ensino|de ensino|de proteção social|de saude)/g;

const CEDO = 220;
const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[‑–—]/g, '-').replace(/\s+/g, ' ').trim();

const areasDe = (texto, regras) => Object.keys(regras).filter((a) => regras[a].test(texto));

/* Devolve null (fora), ou { areas, foco }. foco "principal" = é o assunto; "mista" = há itens da área numa compra maior. */
function triar(objeto, itens = []) {
  const t = normalizar(objeto).replace(/^(\[[^\]]+\] ?-? ?)+/, '').replace(FALSOS, ' ');
  const doObjeto = areasDe(t, FORTES);
  const comArea = itens.map((i) => ({ i, areas: areasDe(normalizar(i.descricao), ITEM) })).filter((x) => x.areas.length);
  const areas = Object.keys(AREAS).filter((a) => doObjeto.includes(a) || comArea.some((x) => x.areas.includes(a)));
  if (!areas.length) return null;
  const valor = (l) => l.reduce((s, x) => s + (Number(x.valor) || 0), 0);
  const total = valor(itens), parte = total > 0 ? valor(comArea.map((x) => x.i)) / total : itens.length ? comArea.length / itens.length : 0;
  if (doObjeto.length) {
    const passagem = PASSAGEM.exec(t), primeira = Math.min(...doObjeto.map((a) => t.search(FORTES[a])));
    /* Assunto de verdade aparece cedo no objeto ou pesa no valor dos itens. */
    const principal = parte >= 0.4 || (primeira <= CEDO && (!passagem || primeira < passagem.index));
    return { areas: principal ? doObjeto : areas, foco: principal ? 'principal' : 'mista' };
  }
  return { areas, foco: parte >= 0.4 ? 'principal' : 'mista' };
}

module.exports = { AREAS, TERMOS, triar, normalizar };
