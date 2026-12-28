'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { triar } = require('../robo/triagem.js');
const { comparar, doHistorico, daSituacao } = require('../robo/mudancas.js');
const { limpar, legivel, resumir } = require('../robo/texto.js');
const { semRepetir } = require('../robo/atualizar.js');
const sanepar = require('../robo/fontes/sanepar.js');
const { montar, mensagem } = require('../robo/email.js');

test('triagem aceita o que é da área', () => {
  const casos = [
    ['Prestação de serviços de SOC (Security Operations Center) e SIEM', 'ciber'], ['Aquisição de solução tipo firewall (NGFW)', 'ciber'], ['Testes de Intrusão (Pentest)', 'ciber'], ['LICENCA DE USO DE SOFTWARE antivirus', 'ciber'],
    ['Registro de Preços para a contratação de serviço de segurança da informação', 'seginfo'], ['Certificado digital e-CPF A3', 'seginfo'], ['CONTRATAÇÃO DE LINK DE INTERNET.', 'redes'], ['Materiais para instalações de REDE LOGICA', 'redes'], ['Expansão da infraestrutura de rede de dados', 'redes'],
  ];
  for (const [t, a] of casos) { const r = triar(t); assert.ok(r?.areas.includes(a) && r.foco === 'principal', t); }
});
test('triagem recusa o que só cita a palavra', () => {
  for (const t of ['Serviços de transporte escolar de alunos da rede municipal de ensino', 'Material para manutenção da rede elétrica', 'Aquisição de livros', 'Manutenção da rede de distribuição de água', 'Contratação de shows'])
    assert.equal(triar(t, [{ descricao: 'Item qualquer com wi-fi', valor: 10 }]), null, t);
});
test('triagem separa compra mista', () => {
  assert.equal(triar('Aquisição de equipamentos de informática', [{ descricao: 'Notebook', valor: 900 }, { descricao: 'Switch 24 portas', valor: 100 }]).foco, 'mista');
  assert.equal(triar('Aquisição de equipamentos', [{ descricao: 'Firewall', valor: 900 }]).foco, 'principal');
  assert.equal(triar('Locação de sistema web integrado de gestão pública municipal, com armazenamento e segurança da informação').foco, 'mista');
});
test('assunto que só aparece no fim do objeto é compra mista', () => {
  assert.equal(triar('Locação de veículos elétricos e carregadores, com acesso à internet').foco, 'mista');
  assert.equal(triar('Prestação de serviços gerais ' + 'de apoio administrativo '.repeat(12) + 'e acesso à internet').foco, 'mista');
});
test('o mesmo pregão em dois portais aparece uma vez', () => {
  const l = (fonte, id, mais) => ({ fonte, id, uf: 'PR', cidade: 'Curitiba', numero: '165426/2026', situacao: 'aberta', data: '2027-01-11T09:00:00', objeto: 'x' + id, arquivos: [], ...mais });
  assert.deepEqual(semRepetir([l('sanepar', 's'), l('pncp', 'p')]).map((x) => x.id), ['p']);
  assert.equal(semRepetir([l('pncp', 'a'), l('pncp', 'b')]).length, 2);
});
test('lê a lista e o detalhe da Sanepar', () => {
  const [l] = sanepar.lerLista('<tr><td><a href="/licitacao/detalhe/1654/26">1654/26</a></td><td>SERV. REDE</td><td>Pregão</td><td>19/11/2026</td><td>11/01/2027 às 09h00</td></tr>', 'aberta');
  assert.equal(l.data, '2027-01-11T09:00:00'); assert.equal(l.numero, '165426/2026');
  sanepar.lerDetalhe('<span class="sli-info-label"> Objeto </span> <span class="sli-info-value">MANUTEN&Ccedil;AO</span><a href="/licitacao/arquivo/9" x> ANEXOIITR165426 </a>'.replace('&Ccedil;', '&#199;'), l);
  assert.equal(l.objeto, 'MANUTENÇAO'); assert.equal(l.arquivos[0].tipo, 'Termo de Referência');
});
test('compara duas leituras', () => {
  const a = { situacao: 'aberta', data: '2027-01-10T09:00:00', objeto: 'x', valor: 1, arquivos: [] }, tipos = (b) => comparar(a, { ...a, ...b }, 'q').map((e) => e.tipo);
  assert.deepEqual(tipos({}), []);
  assert.deepEqual(tipos({ data: '2027-01-20T09:00:00' }), ['adiada']);
  assert.deepEqual(tipos({ data: '2027-01-05T09:00:00' }), ['antecipada']);
  assert.deepEqual(tipos({ situacao: 'revogada' }), ['revogada']);
  assert.deepEqual(tipos({ situacao: 'suspensa', valor: 2 }), ['suspensa', 'editada']);
  assert.deepEqual(comparar({ ...a, situacao: 'suspensa' }, a, 'q').map((e) => e.tipo), ['retomada']);
});
test('lê a justificativa do histórico', () => {
  const h = (justificativa, tipoLogManutencao = 1) => ({ justificativa, tipoLogManutencao, categoriaLogManutencao: 1, logManutencaoDataInclusao: '2026-12-01T08:00:00' });
  assert.deepEqual(doHistorico([h(null, 0), h('Suspende-se o certame'), h('Prorrogação do prazo'), h('Ajuste no edital')]).map((e) => e.tipo), ['suspensa', 'adiada', 'editada']);
});
test('suspensa sem justificativa vira evento', () => {
  const e = [{ quando: '2026-12-01T08:00:00', tipo: 'editada', texto: 'x', oficial: true }];
  assert.equal(daSituacao({ situacao: 'suspensa' }, e)[0].quando, e[0].quando);
  assert.deepEqual(daSituacao({ situacao: 'aberta' }, e), []);
  assert.deepEqual(daSituacao({ situacao: 'suspensa' }, [{ tipo: 'suspensa', quando: 'a' }]), []);
});
test('limpa e resume o objeto', () => {
  assert.equal(limpar('[Portal de Compras Públicas] -  Aquisição  de switch'), 'Aquisição de switch');
  assert.equal(legivel('CONTRATAÇÃO DE LINK DE INTERNET PARA TI'), 'Contratação de link de internet para TI');
  assert.ok(resumir('Contratação de empresa especializada para ' + 'fornecimento de firewall '.repeat(30)).length <= 232);
});
test('boletim escapa HTML e a mensagem não quebra cabeçalho', () => {
  const l = { id: 'a', foco: 'principal', situacao: 'aberta', data: '2027-01-02T09:00:00', resumo: '<script>x</script>', orgao: 'O', cidade: 'C', uf: 'PR', areas: ['redes'], valor: 1, arquivos: [], pagina: 'https://pncp.gov.br/' };
  const b = montar({ licitacoes: [l], rodada: { novas: ['a'], mudancas: [] }, atualizado: '2026-12-30T08:00:00' }, '2026-12-30T08:00:00');
  assert.ok(!b.html.includes('<script>') && b.html.includes('É esta semana'));
  assert.equal(mensagem(b, 'a@b.c', 'a@b.c').split('\r\n\r\n')[0].split('\r\n').length, 7);
});
test('nenhum e-mail pessoal nos arquivos públicos', () => {
  const raiz = path.join(__dirname, '..'), ok = /@(users\.noreply\.github\.com|b\.c)$|^(checkout|setup-node)@v\d|@panthera-pregao/;
  for (const a of ['index.html', 'README.md', 'js/app.js', 'robo/email.js', 'robo/atualizar.js', '.github/workflows/atualizar.yml'])
    for (const [e] of fs.readFileSync(path.join(raiz, a), 'utf8').matchAll(/[\w.+-]+(\[bot\])?@[\w-]+(\.[\w-]+)*/g)) assert.ok(ok.test(e), `${a}: ${e}`);
});
test('dados gravados estão inteiros', () => {
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, '../dados/licitacoes.json'), 'utf8'));
  assert.ok(d.licitacoes.length > 20);
  assert.equal(new Set(d.licitacoes.map((l) => l.id)).size, d.licitacoes.length);
  for (const l of d.licitacoes) { assert.ok(l.resumo && l.orgao && l.areas.length, l.id); for (const u of [l.pagina, ...l.arquivos.map((a) => a.url)]) assert.match(u, /^https?:\/\//); }
});

test('arruma nome de órgão em maiúsculas', () => {
  const { nomeProprio } = require('../robo/texto.js');
  assert.equal(nomeProprio('COORDENAçãO GERAL DE LOGISTICA'), 'Coordenação Geral de Logistica');
  assert.equal(nomeProprio('Banco do Estado de Sergipe'), 'Banco do Estado de Sergipe');
});

const A = require('../js/aderencia.js'), { paginas } = require('../robo/documento.js');
const PERFIL = A.limparPerfil({ capacidades: ['soc', 'siem', 'endpoint', 'firewall', 'inventada'], marcas: ['Sophos'], selos: ['ISO 27001'], meepp: false });
test('perfil só aceita o que existe no catálogo', () => assert.equal(PERFIL.capacidades.length, 4));
test('aderência: atende, não atende, marca exigida e exclusiva', () => {
  const nota = (objeto, itens = [], doc, extra) => A.pontuar({ objeto, itens, ...extra }, doc, PERFIL);
  assert.equal(nota('Contratação de SOC e SIEM').pct, 100);
  assert.equal(nota('Link de internet dedicado').pct, 0);
  assert.equal(nota('Renovação de licenças Kaspersky, antivírus').pct, 0);
  assert.equal(nota('Antivírus Kaspersky ou similar').pct, 100);
  assert.equal(nota('Licenças de antivírus para 75 computadores', [{ descricao: 'Licença de software de segurança para até 75 computadores', valor: 10 }]).pct, 100);
  assert.equal(nota('Firewall', [], { lidos: ['Edital'], selos: ['ISO 9001'], caps: { link: { n: 10 } } }).pct, 70);
  assert.deepEqual(nota('Firewall', [], { lidos: [], selos: ['ISO 9001', 'ISO 27001'], caps: {} }).faltaSelo, ['ISO 9001']);
  assert.equal(nota('Firewall', [], null, { exclusiva: true }).impedida, true);
  assert.equal(nota('Serviços diversos', [], { lidos: ['Edital'], selos: [], caps: { siem: { n: 5 }, link: { n: 5 } } }).pct, 50);
  assert.equal(A.pontuar({ objeto: 'Firewall' }, null, A.limparPerfil(null)), null);
});
test('lê o texto com página e esconde dado pessoal', () => {
  const r = A.lerTexto(['capa', 'Contato fulano@orgao.gov.br CPF 123.456.789-09 sobre solução de SIEM. A empresa deve ter ISO 27001.']);
  assert.equal(r.caps.siem.pagina, 2); assert.deepEqual(r.selos, ['ISO 27001']); assert.doesNotMatch(r.caps.siem.trecho, /fulano@|123\.456/);
});
test('abre DOCX e recusa o que não conhece', async () => {
  const zlib = require('node:zlib'), nome = Buffer.from('word/document.xml'), xml = Buffer.from('<w:p><w:t>Firewall &amp; SIEM</w:t></w:p>'), z = zlib.deflateRawSync(xml);
  const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50); l.writeUInt16LE(8, 8); l.writeUInt16LE(nome.length, 26);
  const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(xml.length, 24); c.writeUInt16LE(nome.length, 28);
  const f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50); f.writeUInt16LE(1, 10); f.writeUInt32LE(30 + nome.length + z.length, 16);
  assert.match((await paginas(Buffer.concat([l, nome, z, c, nome, f])))[0], /Firewall & SIEM/);
  assert.deepEqual(await paginas(Buffer.from('Rar!....')), []);
});

test('cada turno é lido uma vez, mesmo com atraso do GitHub', () => {
  const { falta } = require('../robo/turno.js');
  assert.equal(falta('2026-12-27T23:11:27', '2026-12-28T04:07:00'), true);
  assert.equal(falta('2026-12-28T04:08:00', '2026-12-28T13:17:00'), false);
  assert.equal(falta('2026-12-28T13:17:00', '2026-12-28T18:07:00'), true);
  assert.equal(falta('2026-12-28T18:08:00', '2026-12-29T00:40:00'), false);
  assert.equal(falta('2026-12-28T13:17:00', '2026-12-29T00:40:00'), true);
  assert.equal(falta(null, '2026-12-28T04:07:00'), true);
});

test('prazo de impugnação conta 3 dias úteis e pula feriados', () => {
  const { prazoDeImpugnacao, diasUteisAntes } = require('../js/regras.js'), l = { data: '2027-01-21T09:00:00', fonte: 'pncp', modalidade: 'Pregão - Eletrônico' };
  assert.equal(prazoDeImpugnacao(l), '2027-01-18');
  assert.equal(diasUteisAntes('2027-01-18T09:00', 3), '2027-01-13');
  assert.equal(diasUteisAntes('2027-01-05T09:00', 3), '2026-12-29');
  assert.equal(diasUteisAntes('2027-02-11T09:00', 3), '2027-02-04');
  assert.equal(diasUteisAntes('2027-03-29T09:00', 1), '2027-03-25');
  assert.equal(prazoDeImpugnacao({ ...l, modalidade: 'Dispensa' }), null);
  assert.equal(prazoDeImpugnacao({ ...l, fonte: 'petrobras' }), null);
  assert.equal(prazoDeImpugnacao({ ...l, data: null }), null);
});

test('novidade é o que ainda não foi visto ou mudou depois', () => {
  const { novidade, marca } = require('../js/regras.js'), l = { id: 'a', eventos: [] }, mudou = { id: 'a', eventos: [{ quando: '2026-12-28T10:00:00', tipo: 'adiada' }] };
  assert.equal(novidade(l, {}), 'nova');
  assert.equal(novidade(l, { a: marca(l) }), null);
  assert.equal(novidade(mudou, { a: marca(l) }), 'mudou');
  assert.equal(novidade(mudou, { a: marca(mudou) }), null);
});

test('cópia de segurança só aceita o que tem a forma certa', () => {
  const { limparAcompanhadas, limparIds } = require('../js/regras.js'), real = JSON.parse(fs.readFileSync(path.join(__dirname, '../dados/licitacoes.json'), 'utf8')).licitacoes;
  for (const l of real) assert.ok(limparAcompanhadas({ [l.id]: { etapa: 'participar', copia: l } })[l.id]?.copia, l.id);
  const x = limparAcompanhadas({ 'a-1': { etapa: 'inventada', anotacao: 5, copia: { id: 'a-1' } }, '<b>': {}, 'b-2': null });
  assert.deepEqual(x, { 'a-1': { etapa: 'analisando', anotacao: '', copia: null } });
  assert.deepEqual(limparAcompanhadas([1]), {});
  assert.deepEqual(limparIds(['a-1', 'a-1', 3, '<b>']), ['a-1']);
  assert.deepEqual(limparIds('x'), []);
});

test('conserta acento codificado duas vezes e não mexe no que está certo', () => {
  assert.equal(limpar('AQUISI\u00c3\u0087\u00c3\u0083O PARA C\u00c3\u0082MARA, N\u00c2\u00ba 5'), 'AQUISIÇÃO PARA CÂMARA, Nº 5');
  for (const certo of ['AQUISIÇÃO DE SOLUÇÃO Nº 5, 12ª GERAÇÃO', 'IRMÃ ÂNGELA “São João”']) assert.equal(limpar(certo), certo);
});
