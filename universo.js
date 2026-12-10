import { themes, classify, normalize, projectNames, satellites } from './temas.js';

const $ = (id) => document.getElementById(id);
const pageSize = 8;
const catalogSize = 24;
let all = [];
let theme = null;
let repo = null;
let page = 0;
let visible = catalogSize;
let view = null;
const displayName = (entry) => projectNames[entry.name] || entry.name;

function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function row({name, caption, color, run, url}) {
  const control = node(url ? 'a' : 'button', '', 'dest');
  if (url) {
    control.href = url;
    control.target = '_blank';
    control.rel = 'noopener';
  } else {
    control.type = 'button';
    control.addEventListener('click', run);
  }
  const dot = node('span', '', 'dot');
  dot.style.setProperty('--glow', color);
  dot.setAttribute('aria-hidden', 'true');
  const words = node('span');
  words.append(node('strong', name), node('small', caption));
  control.append(dot, words);
  return control;
}

function openTheme(next) {
  theme = next;
  repo = null;
  page = 0;
  render(true);
}

function openPlanet(entry, fromCatalog = false) {
  theme = entry.theme;
  if (fromCatalog) {
    page = Math.floor(planetList().indexOf(entry) / pageSize);
    $('universo').scrollIntoView();
  }
  repo = entry;
  render(true);
}

function planetList() {
  const priority = new Map(theme.picks.map((name, index) => [name, index]));
  return all.filter((entry) => entry.theme === theme).sort((a, b) =>
    (priority.get(a.name) ?? Infinity) - (priority.get(b.name) ?? Infinity)
    || a.name.localeCompare(b.name, 'pt-BR'));
}

function render(focus = false) {
  const container = $('destinations');
  const title = $('nav-title');
  const summary = $('nav-summary');
  $('back').hidden = !theme;
  $('back').textContent = repo ? '← Galáxia' : '← Mapa';
  $('location').textContent = repo ? 'Órbita do planeta' : theme ? `Galáxia · ${theme.name}` : 'Mapa do universo';
  container.replaceChildren();

  if (!theme) {
    title.textContent = 'Galáxias';
    summary.textContent = 'Escolha um tema para entrar.';
    const objects = themes.map((item) => ({
      name:item.name, color:item.color, caption:`${all.filter((entry) => entry.theme === item).length} planetas · ${item.description}`,
      run:() => openTheme(item),
    }));
    container.append(...objects.map(row));
    view?.show('galaxy', objects);
  } else if (!repo) {
    const planets = planetList();
    page = Math.max(0, Math.min(page, Math.ceil(planets.length / pageSize) - 1));
    title.textContent = theme.name;
    summary.textContent = `${planets.length} planetas · ${theme.description}`;
    const objects = planets.slice(page * pageSize, (page + 1) * pageSize).map((entry) => ({
      name:displayName(entry), color:theme.color, caption:entry.language || 'Repositório', run:() => openPlanet(entry),
    }));
    container.append(...objects.map(row));
    if (planets.length > pageSize) {
      const pager = node('div', '', 'pager');
      const pages = Math.ceil(planets.length / pageSize);
      for (const [offset, label] of [[-1, 'Anterior'], [0, `${page + 1} / ${pages}`], [1, 'Próxima']]) {
        const control = node(offset ? 'button' : 'span', label);
        if (offset) {
          control.type = 'button';
          control.disabled = page + offset < 0 || page + offset >= pages;
          control.addEventListener('click', () => {
            page += offset;
            render(true);
          });
        }
        pager.append(control);
      }
      container.append(pager);
    }
    view?.show('planet', objects, theme.color);
  } else {
    title.textContent = displayName(repo);
    summary.textContent = repo.description || 'Este repositório está disponível no GitHub.';
    const objects = satellites(repo).map((item) => ({...item, caption:'Abrir em nova aba ↗'}));
    container.append(...objects.map(row));
    view?.show('satellite', objects, theme.color);
  }
  if (focus) title.focus({preventScroll:true});
}

function setCatalog(entries) {
  const selected = repo?.name;
  all = entries.map((entry) => ({...entry, theme:classify(entry)}));
  if (selected) {
    repo = all.find((entry) => entry.name === selected) || null;
    if (repo) theme = repo.theme;
  }
  $('total').textContent = `${all.length} repositórios ↓`;
  $('source-status').textContent = `${all.length} repositórios públicos da Zona Educacional.`;
  render();
  renderCatalog();
}

function renderCatalog() {
  const terms = normalize($('query').value).trim().split(/\s+/).filter(Boolean);
  const themeId = $('theme').value;
  const kind = $('kind').value;
  const found = all.filter((entry) => {
    const text = normalize([entry.name, displayName(entry), entry.description, ...(entry.topics || [])].join(' '));
    return terms.every((term) => text.includes(term))
      && (!themeId || themeId === entry.theme.id)
      && (!kind || (kind === 'fork' && entry.fork) || (kind === 'original' && !entry.fork) || (kind === 'archived' && entry.archived));
  });
  $('results-status').textContent = found.length ? `Mostrando ${Math.min(visible, found.length)} de ${found.length}.` : 'Nenhum repositório encontrado.';
  $('results').replaceChildren(...found.slice(0, visible).map((entry) => row({
    name:displayName(entry), color:entry.theme.color,
    caption:[entry.theme.name, entry.language, entry.fork && 'Fork', entry.archived && 'Arquivado'].filter(Boolean).join(' · '),
    run:() => openPlanet(entry, true),
  })));
  $('more').hidden = visible >= found.length;
}

$('back').addEventListener('click', () => {
  if (repo) repo = null;
  else theme = null;
  render(true);
});
for (const item of themes) $('theme').add(new Option(item.name, item.id));
for (const id of ['query','theme','kind']) $(id).addEventListener('input', () => {
  visible = catalogSize;
  renderCatalog();
});
$('more').addEventListener('click', () => {
  const next = visible;
  visible += catalogSize;
  renderCatalog();
  $('results').children[next]?.focus();
});

async function load() {
  try {
    const local = await fetch('acervo.json');
    if (!local.ok) throw new Error();
    setCatalog(await local.json());
  } catch {
    $('source-status').textContent = 'O acervo local está indisponível.';
  }
  try {
    const entries = new Map();
    for (let i = 1; ; i++) {
      const response = await fetch(`https://api.github.com/users/zonaeducacional/repos?per_page=100&sort=full_name&page=${i}`, {signal:AbortSignal.timeout(4200)});
      if (!response.ok) throw new Error();
      const batch = await response.json();
      for (const item of batch) entries.set(item.name, item);
      if (batch.length < 100) break;
    }
    setCatalog([...entries.values()]);
  } catch {
    if (all.length) $('source-status').textContent += ' Cópia local do GitHub.';
  }
}

render();
load();
try {
  const { createSpace } = await import('./espaco.js');
  view = createSpace($('sky'), $('markers'), $('zoom-in'), $('zoom-out'));
  render();
} catch {
  $('hint').textContent = 'Visualização 3D indisponível. Use a lista de destinos.';
  $('zoom').hidden = true;
}
