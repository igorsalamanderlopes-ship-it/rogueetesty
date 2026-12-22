// Lê as issues "[run]" abertas, refaz cada run no motor do jogo, atualiza o top 5
// em ranking.json e responde e fecha as issues. Roda dentro da GitHub Action.
import '../engine.js';

const E = globalThis.Engine;
const TOP = 5;
const FILE = 'ranking.json';

export function parse(body) {
  const m = /```run\s*\n([\s\S]*?)\n\s*```/.exec(body || '');
  if (!m) throw new Error('o texto da run não foi encontrado');
  let d;
  try { d = JSON.parse(m[1]); } catch { throw new Error('o texto da run foi alterado'); }
  if (!d || d.v !== E.VERSION) throw new Error('a run é de outra versão do jogo');
  if (!Number.isInteger(d.seed) || d.seed < 0 || d.seed > 0xffffffff) throw new Error('semente inválida');
  if (typeof d.cls !== 'string' || typeof d.log !== 'string' || d.log.length > 7000) throw new Error('registro inválido');
  const name = String(d.name || '').replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 16) || 'Sem nome';
  return { seed: d.seed, cls: d.cls, log: d.log, name };
}

// A pontuação nunca vem do jogador: é calculada refazendo a run.
export function judge(issue) {
  const d = parse(issue.body), s = E.replay(d.seed, d.cls, d.log);
  return {
    name: d.name, user: issue.user.login, cls: d.cls, score: E.score(s), floor: s.floor, won: s.won,
    turns: s.turn, kills: s.kills, cause: s.cause, date: issue.created_at.slice(0, 10), seed: d.seed, issue: issue.number
  };
}

export function insert(list, run) {
  if (list.some(r => r.seed === run.seed && r.cls === run.cls)) throw new Error('esta run já está no ranking');
  return [...list, run].sort((a, b) => b.score - a.score || a.turns - b.turns || a.issue - b.issue).slice(0, TOP);
}

async function main() {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, ISSUE_NUMBER, GITHUB_API_URL = 'https://api.github.com' } = process.env;
  const api = async (path, method = 'GET', data) => {
    const r = await fetch(GITHUB_API_URL + '/repos/' + GITHUB_REPOSITORY + path, {
      method, body: data && JSON.stringify(data),
      headers: { Authorization: 'Bearer ' + GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
    });
    if (!r.ok) throw new Error(method + ' ' + path + ' respondeu ' + r.status + ': ' + await r.text());
    return r.json();
  };

  const open = new Map();
  for (const i of await api('/issues?state=open&per_page=100&sort=created&direction=asc')) open.set(i.number, i);
  if (ISSUE_NUMBER) { const i = await api('/issues/' + Number(ISSUE_NUMBER)); if (i.state === 'open') open.set(i.number, i); }
  const issues = [...open.values()].filter(i => !i.pull_request && i.title.startsWith('[run]')).sort((a, b) => a.number - b.number);
  if (!issues.length) return console.log('Nenhuma run para conferir.');

  const file = await api('/contents/' + FILE);
  const before = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
  let list = before;
  const results = issues.map(issue => {
    try { const run = judge(issue); list = insert(list, run); return { issue, run }; }
    catch (e) { return { issue, error: e.message }; }
  });

  // Salva primeiro. Se falhar, as issues continuam abertas para a próxima execução.
  const text = JSON.stringify(list, null, 2) + '\n';
  if (JSON.stringify(list) !== JSON.stringify(before)) {
    await api('/contents/' + FILE, 'PUT', { message: 'Atualiza o ranking', content: Buffer.from(text).toString('base64'), sha: file.sha });
  }
  for (const { issue, run, error } of results) {
    const pos = run ? list.findIndex(r => r.issue === issue.number) + 1 : 0;
    const msg = error ? 'Run não registrada: ' + error + '.'
      : pos ? `Run conferida: ${run.score} pontos, ${pos}º lugar no ranking.`
        : `Run conferida: ${run.score} pontos. Não entrou no top ${TOP}.`;
    await api(`/issues/${issue.number}/comments`, 'POST', { body: msg });
    await api(`/issues/${issue.number}`, 'PATCH', { state: 'closed', state_reason: error ? 'not_planned' : 'completed' });
    console.log('#' + issue.number, msg);
  }
}

if (process.env.GITHUB_TOKEN) await main();
