'use strict';
/* O GitHub atrasa ou pula agendamentos. Por isso há vários por turno, e só o primeiro que chegar faz a leitura.
   Turno da manhã: das 4h às 17h. Turno da noite: das 17h às 4h. Horário de Brasília. */
const fs = require('node:fs'), path = require('node:path');
const { brasilia } = require('./texto.js');

function inicioDoTurno(agora) {
  const dia = agora.slice(0, 10), hora = +agora.slice(11, 13);
  if (hora >= 17) return `${dia}T17:00:00`;
  if (hora >= 4) return `${dia}T04:00:00`;
  return `${new Date(Date.parse(dia) - 864e5).toISOString().slice(0, 10)}T17:00:00`;
}
const falta = (atualizado, agora) => !atualizado || atualizado < inicioDoTurno(agora);

if (require.main === module) {
  let atualizado = null;
  try { atualizado = JSON.parse(fs.readFileSync(path.join(__dirname, '../dados/licitacoes.json'), 'utf8')).atualizado; } catch { /* sem dados: precisa ler */ }
  const ler = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' || falta(atualizado, brasilia());
  console.log(ler ? 'Este turno ainda não foi lido.' : `Turno já lido em ${atualizado}. Nada a fazer.`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `ler=${ler}\n`);
}
module.exports = { inicioDoTurno, falta };
