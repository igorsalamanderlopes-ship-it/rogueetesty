/* Lê o ranking salvo no repositório e monta o link que registra uma run nova. */
(function (root) {
  'use strict';
  function repo() {
    if (root.RANKING_REPO) return root.RANKING_REPO;
    const m = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
    if (!m) return '';
    return m[1] + '/' + (location.pathname.split('/')[1] || m[1] + '.github.io');
  }
  async function get(url, headers) {
    const r = await fetch(url, { headers, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (!Array.isArray(j)) throw new Error('ranking inválido');
    return j;
  }
  /* A API responde na hora; o raw (cache de até 5 minutos) cobre o limite de acessos dela. */
  async function load() {
    const r = repo();
    if (!r) return null;
    try { return await get('https://api.github.com/repos/' + r + '/contents/ranking.json', { Accept: 'application/vnd.github.raw+json' }); }
    catch (e) { return get('https://raw.githubusercontent.com/' + r + '/HEAD/ranking.json'); }
  }
  function submitUrl(run) {
    const body = 'Clique em **Create** (ou **Submit new issue**) para registrar a run. Não altere o texto abaixo.\n\n```run\n' + JSON.stringify(run) + '\n```\n';
    return 'https://github.com/' + repo() + '/issues/new?title=' + encodeURIComponent('[run] ' + run.name) + '&body=' + encodeURIComponent(body);
  }
  root.Ranking = { repo, load, submitUrl };
})(window);
