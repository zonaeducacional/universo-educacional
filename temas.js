export const themes = [
  {id:'jogos', name:'Jogos', color:'#fb9574', description:'RPGs, jogos e escape rooms', match:/jog|game|arcade|escape.?room|rpg|masmorra|zumbi/, picks:['resgate-do-mangue','missao-terra-viva','escaperoomegito','escaperoommeso','arcade','pet-live']},
  {id:'estudo', name:'Aprendizagem', color:'#8dcaff', description:'Trilhas, leitura e atividades', match:/trilha|liter|leitura|leitor|text|cortico|poesia|ebook|estudante|aprend|historia|audiobook/, picks:['trilhas','literosferatexto','leitor_o_cortico','literatura-na-escola','livro-aberto']},
  {id:'ensino', name:'Ensino', color:'#b2a2ff', description:'Planejamento, ensino e avaliação', match:/prof|escola|aula|didat|avaliac|rubric|coorden|pedagog|ensino|diario|horario|redacao|educa/, picks:['EduOS','rubricasmaker','avaliacaoresponsavel','escolaoffice','planodecurso']},
  {id:'territorio', name:'Território', color:'#6de3b8', description:'Cultura, mapas e comunidades', match:/salinas|margari|mangue|mapa|cairu|bairro|territor|marisqueir|comunidade|pescador/, picks:['mapa-educacao-salinas','homemareviva','mareviva','projetovozesdamargarida','dashboard-ideb-salinas']},
  {id:'tecnologia', name:'Tecnologia', color:'#f4c36e', description:'Aplicativos e experimentos', match:/app|pwa|software|api|plataforma|framework|navegador|cliente|sistema|offline|linux/, picks:['expand','vibelab-store','ObsLite','vibe-player-paulo','volatil']},
  {id:'arquivo', name:'Arquivo', color:'#e5a6f5', description:'Outros projetos e repositórios', picks:[]},
];

export const projectNames = {
  'missao-terra-viva':'Missão TERRA VIVA','resgate-do-mangue':'Resgate do Mangue',
  'escaperoomegito':'A Maldição do Faraó','mapa-educacao-salinas':'Mapa da Educação de Salinas',
  'projetovozesdamargarida':'Vozes da Margarida','expand':'Expand','arcade':'Arcade',
  'trilhas':'Trilhas Digitais','homemareviva':'Maré Viva','vibelab-store':'VibeLab Store',
};

export function normalize(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

export function classify(repo) {
  const preferred = themes.find((theme) => theme.picks.includes(repo.name));
  if (preferred) return preferred;
  const text = normalize([repo.name, repo.description, ...(repo.topics || [])].join(' '));
  const priority = ['territorio', 'jogos', 'estudo', 'ensino', 'tecnologia'];
  return priority.map((id) => themes.find((theme) => theme.id === id))
    .find((theme) => theme.match.test(text)) || themes.at(-1);
}

function safe(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
const documented = new Set(['missao-terra-viva','mapa-educacao-salinas','EduOS','expand','vibelab-store']);

export function satellites(repo) {
  const items = [{name:'Código no GitHub', url:safe(repo.html_url), color:'#c6baff'}];
  const demo = safe(repo.homepage);
  if (demo) items.push({name:repo.name === 'EduOS' ? 'Downloads' : 'Abrir projeto', url:demo, color:'#72e0cd'});
  if (documented.has(repo.name)) items.push({name:'Documentação', url:safe(repo.html_url) + '#readme', color:'#f5b778'});
  return items.filter((item) => item.url);
}
