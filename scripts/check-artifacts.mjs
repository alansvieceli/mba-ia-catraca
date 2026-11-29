// Confere PRD, pastas de feature, contratos, arquivo de estado e relatórios de avaliação.
// Roda no host (precisa do histórico git) e usa só a biblioteca padrão do Node.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const errors = [];
const check = (ok, message) => ok || errors.push(message);
const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '');
// Corpo da seção "## título", até o próximo "## ".
const section = (text, title) => text.split(/^## /m).find((s) => s.split('\n')[0].trim() === title) ?? '';
// Linhas de tabela (já separadas em células) cuja primeira célula casa com o padrão.
const rows = (text, first) =>
  text.split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()))
    .filter((cells) => first.test(cells[0]));
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);

const prd = read('docs/prd.md');
const features = [...prd.matchAll(/^### (F\d{2}) — /gm)].map((m) => m[1]);
const CRITERION = /^- (F\d{2}\.\d+|XF-\d+) (.*)/;
const criteria = [];
// Linha fora do formato é erro: ignorada, ela escaparia das checagens abaixo.
for (const line of section(prd, 'Critérios de aceite').split('\n').slice(1)) {
  const match = line.match(CRITERION);
  if (match) criteria.push(match);
  else check(!line.trim() || line.startsWith('### '), `docs/prd.md: linha fora do formato de critério: ${line}`);
}
check(features.length > 0, 'docs/prd.md: nenhuma feature "### F0N — Nome"');
for (const feature of features) {
  check(criteria.some(([, id]) => id.startsWith(`${feature}.`)), `docs/prd.md: ${feature} sem critério de aceite`);
}

// 1. Toda regra, de R01 a R13, é citada em algum critério.
for (let n = 1; n <= 13; n++) {
  const rule = `R${String(n).padStart(2, '0')}`;
  check(criteria.some(([line]) => new RegExp(`\\b${rule}\\b`).test(line)), `docs/prd.md: ${rule} fora dos critérios`);
}

// 2. Toda aresta do grafo tem critério cross-feature (XF) da própria aresta.
const crossEdges = new Map(
  criteria.filter(([, id]) => id.startsWith('XF'))
    .map(([, id, text]) => [id, text.match(/^\((F\d{2})→(F\d{2})\)/)?.slice(1) ?? []]),
);
const graph = section(prd, 'Grafo de dependências');
const edges = rows(graph, /^F\d{2}$/);
check(edges.length > 0, 'docs/prd.md: grafo de dependências vazio');
// As duas primeiras linhas da tabela são o cabeçalho e o separador.
for (const line of graph.split('\n').filter((l) => l.includes('|')).slice(2)) {
  check(/^\|\s*F\d{2}\s*\|/.test(line), `docs/prd.md: linha do grafo fora do formato: ${line}`);
}
for (const [from, to, , cell = ''] of edges) {
  const ids = cell.match(/XF-\d+/g) ?? [];
  check(ids.length > 0, `docs/prd.md: aresta ${from}→${to} sem critério XF`);
  for (const id of ids) {
    check(crossEdges.get(id)?.join() === `${from},${to}`, `docs/prd.md: aresta ${from}→${to} cita ${id}, que não é um critério dela`);
  }
}

// 3. Cada pasta de feature tem spec, plano e contrato.
const folders = readdirSync('docs/features', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => `docs/features/${entry.name}`);
for (const folder of folders) {
  for (const file of ['spec.md', 'plano.md', 'contrato.md']) {
    check(read(`${folder}/${file}`).trim(), `${folder}/${file}: ausente ou vazio`);
  }
}

// 4. Cada critério está mapeado a item existente no contrato da feature (XF: de uma das envolvidas).
const mapped = new Map();
for (const feature of features) {
  const own = folders.filter((folder) => folder.startsWith(`docs/features/${feature}-`));
  check(own.length === 1, `${feature}: esperada uma pasta em docs/features, há ${own.length}`);
  const contract = read(`${own[0]}/contrato.md`);
  const items = new Set(rows(section(contract, 'Itens'), /^IT-\d+$/).map(([item]) => item));
  for (const [id, cell = ''] of rows(section(contract, 'Mapeamento'), /^(F\d{2}\.\d+|XF-\d+)$/)) {
    const refs = cell.match(/IT-\d+/g) ?? [];
    const unknown = refs.filter((item) => !items.has(item));
    check(unknown.length === 0, `${own[0]}/contrato.md: ${id} cita item inexistente: ${unknown.join(', ')}`);
    if (refs.length > unknown.length) mapped.set(id, [...(mapped.get(id) ?? []), feature]);
  }
}
for (const [, id] of criteria) {
  const involved = id.startsWith('XF') ? crossEdges.get(id) : [id.split('.')[0]];
  check(
    involved.some((feature) => mapped.get(id)?.includes(feature)),
    `${id}: sem item no mapeamento do contrato de ${involved.join(' ou ') || '(aresta não informada no PRD)'}`,
  );
}

// 5. Relatório commitado aparece em um único commit (alterar, mover ou apagar gera outro).
const REPORT = /^docs\/features\/[^/]+\/avaliacao-(\d+)\.md$/;
const candidates = [
  ...git('log', '--format=', '--name-only', '--', 'docs/features'),
  ...folders.flatMap((folder) => readdirSync(folder).map((name) => `${folder}/${name}`)),
];
const committed = [];
for (const path of new Set(candidates.filter((p) => REPORT.test(p)))) {
  const commits = git('log', '--format=%h', '--', path).length;
  check(commits <= 1, `${path}: ${commits} commits no histórico; relatório commitado não pode mudar`);
  if (commits > 0) committed.push(path);
}
// A mudança ainda sem commit, na cópia de trabalho ou no índice, também reprova.
const uncommitted = [[], ['--cached']].flatMap((mode) =>
  git('diff', ...mode, '--name-only', '--no-renames', 'HEAD', '--', 'docs/features'),
);
for (const path of new Set(uncommitted)) {
  check(!committed.includes(path), `${path}: relatório commitado alterado ou apagado sem commit`);
}

// 6. O estado lista as features do PRD, com caminhos existentes e o relatório de maior número.
let state = [];
try {
  state = JSON.parse(read('docs/estado.json')).features;
  state.map(({ id }) => id); // falha aqui se "features" não for uma lista de objetos
} catch (error) {
  errors.push(`docs/estado.json: inválido (${error.message})`);
  state = [];
}
const listed = state.map(({ id }) => id).sort().join();
check(listed === [...features].sort().join(), `docs/estado.json: features [${listed}] diferentes das do PRD`);
const number = (path) => Number(path.match(REPORT)[1]);
for (const { id, pasta, status, relatorio } of state) {
  const at = `docs/estado.json: ${id}`;
  check(['pendente', 'reprovada', 'concluida'].includes(status), `${at}: status inválido: ${status}`);
  check(folders.includes(pasta) && pasta.startsWith(`docs/features/${id}-`), `${at}: pasta inexistente ou trocada: ${pasta}`);
  if (relatorio === null) {
    check(status === 'pendente', `${at}: status ${status} exige o caminho do relatório`);
  } else if (!(REPORT.test(relatorio) && relatorio.startsWith(`${pasta}/`) && existsSync(relatorio))) {
    errors.push(`${at}: relatório inexistente ou fora da pasta: ${relatorio}`);
  } else {
    // Relatório ainda não commitado não conta como o mais recente.
    const newer = committed.filter((p) => p.startsWith(`${pasta}/`) && number(p) > number(relatorio));
    check(newer.length === 0, `${at}: há relatório mais recente que ${relatorio}: ${newer.join(', ')}`);
    // Concluída exige relatório já commitado (o commit do estado vem depois) que aprove tudo.
    if (status === 'concluida' && !committed.includes(relatorio)) {
      errors.push(`${at}: concluida exige relatório commitado: ${relatorio}`);
    } else if (status === 'concluida') {
      const report = read(relatorio);
      const verdicts = report.match(/^- Veredito geral:.*$/gm) ?? [];
      const results = rows(section(report, 'Itens'), /^IT-\d+$/);
      // Vale o contrato do commit do relatório: item acrescentado depois cabe à avaliação seguinte.
      const commit = git('log', '--format=%h', '--', relatorio).at(-1);
      const contract = git('show', `${commit}:${pasta}/contrato.md`).join('\n');
      const required = rows(section(contract, 'Itens'), /^IT-\d+$/).map(([item]) => item);
      const missing = required.filter((item) => !results.some(([found]) => found === item));
      check(
        verdicts.length > 0 &&
          verdicts.every((line) => line.trim() === '- Veredito geral: APROVADO') &&
          required.length > 0 &&
          missing.length === 0 &&
          results.every(([, verdict]) => verdict === 'APROVADO'),
        `${at}: concluida exige veredito geral e todos os itens do contrato APROVADO: ${relatorio}` +
          (missing.length > 0 ? ` (sem resultado: ${missing.join(', ')})` : ''),
      );
    }
  }
}

if (errors.length > 0) {
  console.error(errors.map((message) => `ERRO ${message}`).join('\n'));
  process.exit(1);
}
console.log(
  `artefatos ok: ${features.length} features, ${criteria.length} critérios, ` +
    `${edges.length} arestas, ${committed.length} relatórios commitados`,
);
