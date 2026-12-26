'use strict';
/* Catálogo do que os editais costumam pedir e a conta de aderência.
   Usado pelo robô (leitura dos documentos) e pela página (cálculo). O perfil de quem usa fica só no navegador. */
(function (raiz) {
  const VERSAO = 2;
  /* id, nome, grupo, padrão no texto sem acento e em minúsculas */
  const CAPACIDADES = [
    ['soc', 'SOC, monitoramento de segurança', 'Operação', /\bsoc\b(?! ?[12]\b)|centro de operac(ao|oes) de seguranca|security operations center|monitoramento (continuo )?de (eventos de )?seguranca (da informacao|cibernetica)|cyber fusion|servicos gerenciados de seguranca|managed security/],
    ['mdr', 'MDR, detecção e resposta gerenciadas', 'Operação', /\bmdr\b|managed detection|deteccao e resposta gerenciad|caca a ameacas|threat hunting/],
    ['siem', 'SIEM, correlação de eventos', 'Operação', /\bsiem\b|correlacao de (eventos|logs)|(gestao|gerenciamento|centralizacao|retencao) de logs/],
    ['soar', 'SOAR, automação de resposta', 'Operação', /\bsoar\b|orquestracao,? (e )?automacao .{0,20}(resposta|seguranca)/],
    ['incidentes', 'Resposta a incidentes e forense', 'Operação', /resposta (a|aos) incidentes|\bcsirt\b|\betir\b|forense (digital|computacional)|tratamento de incidentes de seguranca/],
    ['ndr', 'NDR, IDS e IPS', 'Operação', /\bndr\b|\bids\b|\bips\b|(deteccao|prevencao) de intrus/],
    ['endpoint', 'Antivírus, EDR e XDR', 'Proteção', /anti-?virus|anti-?malware|\b[ex]dr\b|protecao de (endpoints?|estacoes)|endpoint (protection|security)/],
    ['firewall', 'Firewall NGFW e UTM', 'Proteção', /\bngfw\b|\bfirewalls?\b(?! (de|para) aplicac)|\butm\b|seguranca de perimetro/],
    ['waf', 'WAF, proteção de aplicações web', 'Proteção', /\bwaa?[fp]\b|web application firewall|firewalls? (de|para) aplicac/],
    ['ddos', 'Proteção contra DDoS', 'Proteção', /\bddos\b|negacao de servico/],
    ['email', 'Segurança de e-mail e antispam', 'Proteção', /anti-?spam|seguranca (de|do|para|em) (e-?mail|correio)|protecao (de|do|para) (e-?mail|correio)|\bdmarc\b/],
    ['sase', 'SASE, ZTNA, CASB e filtro web', 'Proteção', /\bztna\b|zero trust|\bsase\b|\bcasb\b|secure web gateway|\bswg\b|filtro de conteudo web/],
    ['micro', 'Microssegmentação', 'Proteção', /micros?-?segmentac/],
    ['mensageria', 'Proteção de mensageria corporativa', 'Proteção', /(\bdlp\b|arquivamento|captura|monitoramento|auditoria).{0,40}(whatsapp|mensageria instantanea|aplicativos de mensagem)/],
    ['mobile', 'Proteção de aplicativo móvel (RASP)', 'Proteção', /\brasp\b|ofuscacao de codigo|blindagem de aplicativo/],
    ['fraude', 'Antifraude e verificação de identidade', 'Proteção', /anti-?fraude|prova de vida|onboarding digital|\bkyc\b/],
    ['bots', 'Proteção contra bots', 'Proteção', /(protecao|gestao|gerenciamento|mitigacao|deteccao).{0,20}\bbots\b|\bbot management|credential stuffing/],
    ['ot', 'Segurança de OT e IoT', 'Proteção', /\bscada\b|redes? industria(l|is)|sistemas de controle industrial|seguranca (de|em) (ot|iot)\b/],
    ['nuvem', 'Segurança em nuvem (CNAPP, CSPM)', 'Proteção', /\bcnapp\b|\bcspm\b|\bcwpp\b|\bciem\b|(seguranca|protecao) (em|de|da|para) (ambientes? (de|em) )?nuvem/],
    ['ia', 'Segurança de IA', 'Proteção', /seguranca (de|para|em) (ia|inteligencia artificial)\b|prompt injection|governanca de (ia|inteligencia artificial)/],
    ['iam', 'Gestão de identidades e SSO', 'Identidade', /\biam\b|gestao de identidades?|single sign-?on|\bsso\b|\bitdr\b/],
    ['mfa', 'Autenticação multifator', 'Identidade', /multi-?fator|\bmfa\b|\b2fa\b|(duplo|dois|segundo) fator/],
    ['pam', 'Cofre de senhas e acesso privilegiado', 'Identidade', /cofre de senhas?|(acessos?|contas|credenciais|usuarios) privilegiad|\bpam\b/],
    ['pki', 'Gestão de certificados e HSM', 'Identidade', /\bhsm\b|hardware security module|(gestao|gerenciamento|inventario) de certificados( digitais)?|infraestrutura de chaves publicas (propria|interna)/],
    ['certdigital', 'Emissão de certificado digital', 'Identidade', /certificad(o|os) digita(l|is)|certificacao digital|\be-?c(np|p)[jf]\b/],
    ['dlp', 'DLP, prevenção de vazamento', 'Dados', /\bdlp\b|data loss prevention|prevencao (de|contra|a) (perda|vazamento)|\bdspm\b/],
    ['backup', 'Backup e recuperação', 'Dados', /(solucao|software|licencas?|sistema|servicos?|appliances?|ferramenta|gestao|infraestrutura|politica|rotinas?) (de|para|em) (backup|copias? de seguranca)|backup (em nuvem|corporativo|gerenciado|as a service)|imutabilidade/],
    ['lgpd', 'LGPD e encarregado de dados', 'Dados', /adequacao (a|ao) lgpd|encarregado (de|pelo tratamento de) dados|\bdpo\b|programa de privacidade|relatorio de impacto a protecao|mapeamento de dados pessoais/],
    ['vuln', 'Gestão de vulnerabilidades', 'Exposição', /(gestao|gerenciamento|analise|varredura|scanner|avaliacao) (continua )?(de|das) vulnerabilidades|gestao de exposicao/],
    ['pentest', 'Pentest', 'Exposição', /pentest|penetration test|testes? de (intrusao|invasao|penetracao)|red team/],
    ['bas', 'Simulação de ataques (BAS)', 'Exposição', /breach and attack|simulac(ao|oes) de (ataques?|violac)|validacao de controles de seguranca/],
    ['cti', 'Inteligência de ameaças (CTI)', 'Exposição', /threat intelligence|inteligencia (de|sobre|contra) ameacas|inteligencia cibernetica/],
    ['drp', 'Risco digital, dark web e takedown', 'Exposição', /dark ?web|deep ?web|take-?down|riscos? digita(l|is)|digital risk|protecao de marca|credenciais vazadas|pegada digital/],
    ['easm', 'Superfície de ataque externa', 'Exposição', /superficie de ataque|attack surface/],
    ['appsec', 'Segurança de aplicações (SAST, DAST)', 'Exposição', /\bsast\b|\bdast\b|analise (estatica|dinamica) de codigo|desenvolvimento seguro|seguranca (de|em) aplicac/],
    ['api', 'Segurança de APIs', 'Exposição', /(seguranca|protecao) (de|para|das) apis?\b|api security/],
    ['ativos', 'Inventário de ativos', 'Gestão', /(inventario|descoberta|gestao) de ativos( de (ti|tic|hardware|software|rede))?\b|\bcmdb\b/],
    ['patch', 'Gestão de patches', 'Gestão', /(gestao|gerenciamento|aplicacao|distribuicao) de (patches|atualizacoes de seguranca)|patch management/],
    ['mdm', 'Gestão de dispositivos móveis', 'Gestão', /\bmdm\b|\buem\b|(gestao|gerenciamento) de dispositivos moveis/],
    ['conscientizacao', 'Conscientização e phishing simulado', 'Gestão', /conscientizacao (em|de|sobre|dos).{0,30}(seguranca|usuarios)|(simulac(ao|oes)|campanhas?) de phishing|security awareness/],
    ['grc', 'Consultoria, riscos e conformidade', 'Gestão', /gestao de riscos (de seguranca|ciberneticos|de ti)|consultoria.{0,40}(ciberseguranca|seguranca (da informacao|cibernetica))|politica de seguranca da informacao|avaliacao de maturidade|plano diretor de seguranca/],
    ['continuidade', 'Continuidade e recuperação de desastres', 'Gestão', /continuidade de negocios?|recuperacao de desastres|disaster recovery/],
    ['switch', 'Switches', 'Redes', /\bswitch(es)?\b(?! (hdmi|de luz|kvm))/],
    ['wifi', 'Wi-Fi e access points', 'Redes', /access points?|pontos? de acesso (sem fio|wi-?fi|wireless)|rede sem fio|\bwi-?fi\b|\bwlan\b/],
    ['roteador', 'Roteadores', 'Redes', /\brote?adores?\b/],
    ['sdwan', 'SD-WAN', 'Redes', /\bsd-?wan\b/],
    ['link', 'Link de internet e MPLS', 'Redes', /(link|links|circuitos?) (de |dedicado|de acesso)[a-z ]{0,25}(internet|dados|dedicado)|internet (banda larga|dedicada|fibra|via|corporativa)|(acesso|conexao|conectividade|provimento|provedor|fornecimento) (a |de |com a )?internet|\bmpls\b|comunicacao de dados/],
    ['cabos', 'Cabeamento, fibra e rede lógica', 'Redes', /cabeamento|rede logica|fibra optica|patch panel|\bcat ?6|lancamento de cabos/],
    ['balanceador', 'Balanceador de carga', 'Redes', /balanceamento de carga|balanceador|\badc\b/],
    ['telefonia', 'Telefonia e VoIP', 'Redes', /\bvoip\b|telefonia|\bpabx\b/],
    ['noc', 'Monitoramento de rede (NOC)', 'Redes', /\bnoc\b|monitoramento (de|da|dos) (redes?|ativos|links?)|network operations/],
    ['servidores', 'Servidores e armazenamento', 'Infraestrutura', /\bstorages?\b|servidores? (de rede|fisicos?|rack|em rack|torre|hiperconvergent)|hiperconverg/],
    ['nuvemhosp', 'Hospedagem e serviços de nuvem', 'Infraestrutura', /computacao em nuvem|\biaas\b|servicos? (de|em) nuvem|hospedagem (de|em) (site|servidor|sistema|nuvem)|data ?center/],
    ['suporte', 'Suporte de TI e service desk', 'Infraestrutura', /service desk|help ?desk|suporte (tecnico )?(aos|a) usuarios|sustentacao (de|da) (infraestrutura|ti)|outsourcing de ti/],
    ['micros', 'Computadores e periféricos', 'Infraestrutura', /\bnotebooks?\b|(micro)?computador(es)?\b|\bdesktops?\b|impressoras?|\bmonitor(es)? (de|led)|nobreaks?|\btablets?\b/],
    ['office', 'Licenças Microsoft e colaboração', 'Infraestrutura', /microsoft 365|office 365|windows server|licencas? (da )?microsoft|google workspace/],
    ['cftv', 'CFTV e controle de acesso físico', 'Infraestrutura', /\bcftv\b|videomonitoramento|cameras? (ip|de seguranca|de vigilancia)|catracas?|controle de acesso fisico/],
  ].map(([id, nome, grupo, padrao]) => ({ id, nome, grupo, padrao }));

  const MARCAS = Object.entries({
    Acronis: /\bacronis\b/, Akamai: /\bakamai\b/, Aruba: /\baruba\b/, Axur: /\baxur\b/, BeyondTrust: /\bbeyondtrust\b/, Bitdefender: /\bbitdefender\b/, Blockbit: /\bblockbit\b/, 'Check Point': /\bcheck ?point (software|quantum|harmony|firewall|ngfw)|\bcheckpoint\b/, Checkmarx: /\bcheckmarx\b/,
    Cisco: /\bcisco\b|\bmeraki\b/, Cloudflare: /\bcloudflare\b/, Cohesity: /\bcohesity\b|\bnetbackup\b|\bveritas\b/, Commvault: /\bcommvault\b/, CrowdStrike: /\bcrowdstrike\b/, CyberArk: /\bcyberark\b/, Dell: /\bdell\b/, Delinea: /\bdelinea\b/, Elastic: /\belastic ?(search|stack|security)\b/, ESET: /\beset\b/,
    F5: /\bf5 (networks|big)|\bbig-?ip\b/, Forcepoint: /\bforcepoint\b/, Fortinet: /\bforti(net|gate|analyzer|manager|edr|client|web|mail|ap|switch)\b/, Hillstone: /\bhillstone\b/, HPE: /\bhpe\b|hewlett packard/, Huawei: /\bhuawei\b/, Imperva: /\bimperva\b/, Juniper: /\bjuniper\b/,
    Kaspersky: /\bkaspersky\b/, ManageEngine: /\bmanageengine\b/, Microsoft: /\bmicrosoft\b/, MikroTik: /\bmikro ?tik\b/, Netskope: /\bnetskope\b/, 'Palo Alto': /\bpalo ?alto\b/, Proofpoint: /\bproofpoint\b/, QRadar: /\bqradar\b/, Qualys: /\bqualys\b/, Rapid7: /\brapid7\b/, Rubrik: /\brubrik\b/,
    Segura: /\bsenhasegura\b/, SentinelOne: /\bsentinel ?one\b/, Snyk: /\bsnyk\b/, SonicWall: /\bsonicwall\b/, Sophos: /\bsophos\b/, Splunk: /\bsplunk\b/, Symantec: /\bsymantec\b/, Tenable: /\btenable\b|\bnessus\b/, 'Trend Micro': /\btrend ?(micro|ai)\b|\bvision one\b/, Trellix: /\btrellix\b|\bmcafee\b/, Ubiquiti: /\bubiquiti\b|\bunifi\b/,
    Veeam: /\bveeam\b/, Veracode: /\bveracode\b/, WatchGuard: /\bwatchguard\b/, Wazuh: /\bwazuh\b/, Zabbix: /\bzabbix\b/, Zscaler: /\bzscaler\b/,
  }).map(([nome, padrao]) => ({ nome, padrao }));

  /* Certificações da empresa citadas em habilitação ou pontuação técnica. */
  const SELOS = Object.entries({
    'ISO 27001': /\b27001\b/, 'ISO 27701': /\b27701\b/, 'ISO 27017': /\b27017\b/, 'ISO 27018': /\b27018\b/, 'ISO 22301': /\b22301\b/, 'ISO 20000-1': /\b20000(-1)?\b(?=.{0,40}(servicos|iso|gest|:))|iso(\/iec)? 20000/, 'ISO 9001': /\biso ?9001\b|\bnbr iso 9001\b/, 'ISO 37001': /\b37001\b/, 'ISO 37301': /\b37301\b/, 'SOC 2': /\bsoc ?2\b/, 'PCI DSS': /\bpci[ -]?dss\b/,
  }).map(([nome, padrao]) => ({ nome, padrao }));

  const normal = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[‑–—]/g, '-');
  const LIVRE = /similar|equivalente|superior|referencia|compativel|ou melhor/;
  /* Serviço acessório não muda o que está sendo comprado. */
  const ACESSORIO = /^.{0,30}(instalac|implantac|treinamento|capacitac|repasse|garantia|suporte tecnico|migrac|configurac|horas? tecnica|operacao assistida|servicos? tecnic)/;
  const achar = (texto, lista) => lista.map((c) => ({ c, em: texto.search(c.padrao) })).filter((x) => x.em >= 0).sort((a, b) => a.em - b.em);

  /* "Antivírus para 75 computadores" não é compra de computador: estes só valem no começo do texto. */
  const SO_NO_COMECO = new Set(['micros', 'certdigital', 'office']);
  const compradas = (t) => achar(t, CAPACIDADES).filter((x) => !SO_NO_COMECO.has(x.c.id) || (x.em < 45 && !/\b(para|em|ate|dos|das|nos|nas|por|cada)\b(?!.*(aquisic|fornec|compra|locac|contratac))[^,;.]{0,25}$/.test(t.slice(0, x.em))));

  /* O que está sendo comprado: objeto e itens. Os pesos somam 1. */
  function nucleo(l) {
    const partes = new Map(), por = (texto, peso, sem) => {
      const t = normal(texto), caps = compradas(t).slice(0, sem ? 6 : 2);
      if (!caps.length) return false;
      const marca = LIVRE.test(t) ? [] : achar(t, MARCAS).map((x) => x.c.nome);
      for (const { c } of caps) { const p = partes.get(c.id) || { id: c.id, peso: 0, marcas: new Set() }; p.peso += peso / caps.length; marca.forEach((m) => p.marcas.add(m)); partes.set(c.id, p); }
      return true;
    };
    const itens = (l.itens || []).filter((i) => { const t = normal(i.descricao); return !ACESSORIO.test(t) && (compradas(t).length || !achar(t, CAPACIDADES).length); }), com = itens.map((i) => compradas(normal(i.descricao)).length > 0), total = itens.reduce((s, i) => s + (i.valor || 0), 0);
    const temItens = com.some(Boolean), temObjeto = compradas(normal(l.objeto)).length > 0, metade = temItens && temObjeto ? 0.5 : 1;
    if (temObjeto) por(l.objeto, metade, true);
    if (temItens) itens.forEach((i, n) => { const peso = metade * (total ? (i.valor || 0) / total : 1 / itens.length); if (!por(i.descricao, peso)) { const p = partes.get('outro') || { id: 'outro', peso: 0, marcas: new Set() }; p.peso += peso; partes.set('outro', p); } });
    return [...partes.values()].filter((p) => p.peso > 0.005).map((p) => ({ ...p, marcas: [...p.marcas] })).sort((a, b) => b.peso - a.peso);
  }

  /* Leitura de um documento já em páginas de texto. */
  function lerTexto(paginas) {
    const caps = {}, marcas = {}, selos = new Set();
    paginas.forEach((pagina, n) => {
      const original = pagina.normalize('NFC').replace(/\s+/g, ' '), t = normal(original);
      for (const c of CAPACIDADES) {
        const vezes = t.match(new RegExp(c.padrao.source, 'g'))?.length || 0;
        if (!vezes) continue;
        if (!caps[c.id]) { const em = t.search(c.padrao); caps[c.id] = { n: 0, pagina: paginas.length > 1 ? n + 1 : null, trecho: original.slice(Math.max(0, em - 45), em + 85).replace(/\S+@\S+/g, '[e-mail]').replace(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF]').replace(/^\S*\s|\s\S*$/g, '').trim() }; }
        caps[c.id].n += vezes;
      }
      for (const m of MARCAS) { const v = t.match(new RegExp(m.padrao.source, 'g'))?.length || 0; if (v) marcas[m.nome] = (marcas[m.nome] || 0) + v; }
      for (const s of SELOS) if (s.padrao.test(t)) selos.add(s.nome);
    });
    return { caps, marcas, selos: [...selos] };
  }

  /* Percentual: quanto do que está sendo comprado o perfil cobre (núcleo), ajustado pelo que o documento cita além disso.
     Os citados tiram no máximo 30%. Menção única não conta: costuma ser de passagem. */
  function pontuar(l, documento, perfil) {
    const tem = new Set(perfil.capacidades), minhas = new Set(perfil.marcas || []);
    let base = nucleo(l);
    /* Objeto vago: vale o que o documento mais cita. */
    const vago = !base.length;
    if (vago) { const mais = Object.entries(documento?.caps || {}).filter(([, c]) => c.n >= 2).sort((a, b) => b[1].n - a[1].n).slice(0, 6), soma = mais.reduce((s, [, c]) => s + Math.min(c.n, 10), 0); const t = normal(l.objeto), marcas = LIVRE.test(t) ? [] : achar(t, MARCAS).map((x) => x.c.nome); base = mais.map(([id, c]) => ({ id, peso: Math.min(c.n, 10) / soma, marcas })); }
    const itens = base.map((p) => { const presa = p.marcas.length && minhas.size && !p.marcas.some((m) => minhas.has(m)); return { ...p, atende: tem.has(p.id) && !presa, presa: tem.has(p.id) && !!presa }; });
    if (!base.length || !tem.size) return null;
    const total = base.reduce((s, p) => s + p.peso, 0), principal = itens.filter((p) => p.atende).reduce((s, p) => s + p.peso, 0) / total;
    const noNucleo = new Set(base.map((p) => p.id)), citadas = Object.entries(documento?.caps || {}).filter(([id, c]) => !noNucleo.has(id) && c.n >= 2).map(([id, c]) => ({ id, ...c, atende: tem.has(id) })).sort((a, b) => b.n - a.n);
    const peso = (c) => Math.min(c.n, 10), soma = citadas.reduce((s, c) => s + peso(c), 0), extra = soma ? citadas.filter((c) => c.atende).reduce((s, c) => s + peso(c), 0) / soma : 1;
    const faltaSelo = (documento?.selos || []).filter((s) => !(perfil.selos || []).includes(s));
    return { vago, pct: Math.round(100 * principal * (0.7 + 0.3 * extra)), principal: Math.round(100 * principal), itens, citadas, faltaSelo, lido: !!documento?.lidos?.length, impedida: !!l.exclusiva && perfil.meepp === false };
  }
  /* Arquivo de perfil vindo do computador da pessoa: só entra o que o catálogo conhece. */
  function limparPerfil(x) {
    const so = (v, lista) => (Array.isArray(v) ? [...new Set(v)].filter((i) => lista.includes(i)) : []);
    return { capacidades: so(x?.capacidades, CAPACIDADES.map((c) => c.id)), marcas: so(x?.marcas, MARCAS.map((m) => m.nome)), selos: so(x?.selos, SELOS.map((s) => s.nome)), meepp: x?.meepp !== false };
  }
  const api = { VERSAO, CAPACIDADES, MARCAS, SELOS, nucleo, lerTexto, pontuar, limparPerfil };
  if (typeof module === 'object' && module.exports) module.exports = api; else raiz.Aderencia = api;
})(typeof window === 'object' ? window : globalThis);
