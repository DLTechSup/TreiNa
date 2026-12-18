import listaExercicios from './exercicios.json';
import listaVideos from './exercicios_video.json';
import listaEquivalencias from './equivalencias.json';
import listaProgramas from './programas.json';

export type Exercicio = {
  id: string;
  nome: string;
  grupo: string;
  padrao: string;
  equipamento: string;
  tipo: string;
  medida: 'reps' | 'tempo' | string;
  secundarios: string[];
  passos: string[];
  erro: string;
  foco: string; // 'Glúteo' | 'Perna' | 'Posterior' | 'Ombro' | ''
  /** Exercício com vídeo próprio (privado): chave do arquivo no armazenamento. Sem isso, usa o GIF do app. */
  video?: string;
  /** Tamanho do vídeo em bytes (para mostrar quanto a atualização baixa). */
  bytes?: number;
};

export type ItemPrograma = { id: string; series: number; repeticoes: string; descanso: number };
export type DiaPrograma = { dia: string; titulo: string; exercicios: ItemPrograma[] };
export type Programa = { nome: string; local: string; dias: DiaPrograma[] };

/** Exercícios com vídeo próprio (os vídeos ficam fora do site, só no celular de quem tem acesso). */
export const exerciciosVideo = listaVideos as Exercicio[];
/** GIF -> vídeo do mesmo exercício: o GIF sai da lista e os planos prontos usam o vídeo. */
const equivalencias = listaEquivalencias as Record<string, string>;
export const trocarPorVideo = (id: string) => equivalencias[id] ?? id;
// vídeo -> GIF do mesmo exercício (mostrado enquanto o vídeo próprio não estiver disponível)
const gifPorVideo = new Map<string, string>();
for (const [gif, video] of Object.entries(equivalencias)) if (!gifPorVideo.has(video)) gifPorVideo.set(video, gif);
export const gifDoVideo = (id: string) => gifPorVideo.get(id);
const gifs = listaExercicios as Exercicio[];
/** Lista que aparece no app: só os exercícios com vídeo da execução. */
export const exercicios: Exercicio[] = exerciciosVideo;

// GIF sem vídeo igual -> o vídeo mais parecido (mesmo grupo e movimento; senão, mesmo grupo).
// Usado só nas sugestões prontas; treinos e histórico já salvos continuam com o exercício de antes.
const parecido = new Map<string, string>(Object.entries({
  'agachamento-bulgaro-com-halteres': 'v-afundo-com-halteres',
  'desenvolvimento-de-ombro-no-banco-com-halteres': 'v-desenvolvimento-sentado-com-halteres-pegada-neutra',
  'elevacao-lateral-na-maquina': 'v-elevacao-lateral-unilateral-com-halteres',
  'face-pull': 'v-crucifixo-inverso-na-polia-alta',
  'gluteo-coice-na-maquina': 'v-gluteos-coice-na-polia',
}));
for (const g of gifs) {
  if (parecido.has(g.id)) continue;
  if (equivalencias[g.id]) continue;
  const igual = (e: Exercicio) => e.grupo === g.grupo && e.padrao === g.padrao;
  const v = exerciciosVideo.find((e) => igual(e) && e.equipamento === g.equipamento)
    ?? exerciciosVideo.find(igual)
    ?? exerciciosVideo.find((e) => e.grupo === g.grupo);
  if (v) parecido.set(g.id, v.id);
}
/** Para sugestões: sempre um exercício com vídeo. */
export const paraVideo = (id: string) => equivalencias[id] ?? parecido.get(id) ?? id;
export const programas = (listaProgramas as Programa[]).map((p) => ({
  ...p,
  dias: p.dias.map((d) => ({ ...d, exercicios: d.exercicios.map((x) => ({ ...x, id: paraVideo(x.id) })) })),
}));

// porId também acha GIFs que saíram da lista (treinos e histórico antigos continuam funcionando)
const porIdMapa = new Map([...gifs, ...exerciciosVideo].map((e) => [e.id, e]));
export const porId = (id: string) => porIdMapa.get(id);
export const temVideo = (e?: Exercicio) => !!e?.video;
export const totalBytesVideos = exerciciosVideo.reduce((n, e) => n + (e.bytes ?? 0), 0);

/** Tira acentos e deixa minúsculo, para a busca achar "glúteo" digitando "gluteo". */
export const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const indiceBusca = new Map([...porIdMapa.values()].map((e) => [e.id, normalizar(`${e.nome} ${e.grupo} ${e.padrao} ${e.equipamento}`)]));

function contar<T extends string>(valores: T[]) {
  const mapa = new Map<T, number>();
  valores.forEach((v) => mapa.set(v, (mapa.get(v) ?? 0) + 1));
  return [...mapa.entries()].map(([nome, total]) => ({ nome, total }));
}

/** Ordem dos grupos no app: academia primeiro, cardio e mobilidade no fim. */
export const ORDEM_GRUPOS = ['Peito', 'Costas', 'Ombros', 'Pernas', 'Glúteos', 'Bíceps', 'Tríceps', 'Abdômen', 'Trapézio', 'Panturrilha', 'Antebraço', 'Cardio', 'Mobilidade'];
const posGrupo = (g: string) => { const i = ORDEM_GRUPOS.indexOf(g); return i < 0 ? 99 : i; };
export const grupos = contar(exercicios.map((e) => e.grupo)).sort((a, b) => posGrupo(a.nome) - posGrupo(b.nome));
export const equipamentos = contar(exercicios.map((e) => e.equipamento)).sort((a, b) => b.total - a.total);
export const focos = ['Glúteo', 'Perna', 'Posterior', 'Ombro'].map((nome) => ({
  nome,
  total: exercicios.filter((e) => e.foco === nome).length,
}));
export const totalFocoFeminino = exercicios.filter((e) => e.foco).length;

export type Filtros = { busca?: string; grupo?: string; equipamento?: string; foco?: string; ids?: Set<string> };

export function filtrar({ busca, grupo, equipamento, foco, ids }: Filtros) {
  const termos = normalizar(busca ?? '').split(/\s+/).filter(Boolean);
  const lista = exercicios.filter((e) => {
    if (grupo && e.grupo !== grupo) return false;
    if (equipamento && e.equipamento !== equipamento) return false;
    if (foco === 'todos' && !e.foco) return false;
    if (foco && foco !== 'todos' && e.foco !== foco) return false;
    if (ids && !ids.has(e.id)) return false;
    const txt = indiceBusca.get(e.id)!;
    return termos.every((t) => txt.includes(t));
  });
  if (termos.length) {
    // nomes que começam com o que foi digitado aparecem primeiro
    const inicio = termos.join(' ');
    lista.sort((a, b) => Number(!normalizar(a.nome).startsWith(inicio)) - Number(!normalizar(b.nome).startsWith(inicio)));
  }
  return lista;
}

/** Agrupa uma lista em seções (por grupo muscular ou por padrão de movimento). */
export function emSecoes(lista: Exercicio[], chave: 'grupo' | 'padrao' | 'foco') {
  const mapa = new Map<string, Exercicio[]>();
  lista.forEach((e) => {
    const k = e[chave] || 'Outros';
    if (!mapa.has(k)) mapa.set(k, []);
    mapa.get(k)!.push(e);
  });
  return [...mapa.entries()]
    .map(([titulo, data]) => ({ titulo, data }))
    .sort((a, b) => (chave === 'grupo' ? posGrupo(a.titulo) - posGrupo(b.titulo) : b.data.length - a.data.length));
}

/** Variações: mesmo padrão de movimento; as do mesmo grupo vêm primeiro. */
export function variacoes(e: Exercicio) {
  return exercicios
    .filter((x) => x.padrao === e.padrao && x.id !== e.id)
    .sort((a, b) => Number(a.grupo !== e.grupo) - Number(b.grupo !== e.grupo));
}

export const nomeMedida = (e: Exercicio) => (e.medida === 'tempo' ? 'por tempo' : 'por repetições');
