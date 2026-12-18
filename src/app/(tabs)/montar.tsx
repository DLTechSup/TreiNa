import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View, type ListViewToken } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { CartaoExercicio } from '@/components/CartaoExercicio';
import { Icone } from '@/components/Icone';
import { Confirmar, FaixaRolavel } from '@/components/pecas';
import { Chip, Titulo } from '@/components/ui';
import { cores, fontes, raio } from '@/constants/tema';
import { filtrar, grupos, type Exercicio } from '@/data';
import { gruposDe, minutosEstimados, nomeAuto } from '@/data/planos';
import { NOMES_DIAS, SIGLAS_DIAS, diaDaSemana, novoId, useDados, type DiaPlano, type ItemPlano } from '@/db/banco';

const FAV = '★';
const NOME_FOCO: Record<string, string> = { Glúteo: 'Glúteo', Perna: 'Pernas', Posterior: 'Posterior de coxa', Ombro: 'Ombros' };

/**
 * Montar treino: escolhe o dia no topo, toca no grupo e os exercícios (com vídeo) já aparecem.
 * "Adicionar" põe o exercício direto no dia (3 séries de 12, 60 s de descanso); o ajuste fino fica na tela do dia.
 */
export default function Montar() {
  const router = useRouter();
  const params = useLocalSearchParams<{ dia?: string; grupo?: string; foco?: string; t?: string }>();
  const { semana, salvarDia, favoritos, perfil } = useDados();

  // Cópia local da semana: o botão responde na hora e as gravações vão em fila (toques rápidos não se perdem)
  const local = useRef<DiaPlano[]>(semana);
  const pendentes = useRef(0);
  const fila = useRef<Promise<void>>(Promise.resolve());
  const [, redesenhar] = useState(0);
  useEffect(() => {
    if (pendentes.current === 0) { local.current = semana; redesenhar((v) => v + 1); }
  }, [semana]);
  const semanaVista = local.current;

  const hoje = diaDaSemana(new Date());
  const inicial = (d: number) => {
    const g = gruposDe(semanaVista[d - 1].itens.map((i) => i.exercicio_id));
    return g[0] ?? (perfil.sexo === 'Feminino' ? 'Glúteos' : 'Peito');
  };
  const [dia, setDia] = useState(() => Math.min(7, Math.max(1, Number(params.dia) || hoje)));
  const [sel, setSel] = useState(() => params.grupo ?? (params.foco ? `foco:${params.foco}` : inicial(Number(params.dia) || hoje)));
  const [aparelho, setAparelho] = useState<string | undefined>();
  const [buscando, setBuscando] = useState(false);
  const [busca, setBusca] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const [tirar, setTirar] = useState<{ e: Exercicio; item: ItemPlano } | null>(null);

  // Outras telas abrem o Montar já no dia / grupo certo
  useEffect(() => {
    if (params.dia) setDia(Math.min(7, Math.max(1, Number(params.dia) || hoje)));
    if (params.grupo) { setSel(params.grupo); setAparelho(undefined); setBuscando(false); setBusca(''); }
    else if (params.foco) { setSel(`foco:${params.foco}`); setAparelho(undefined); setBuscando(false); setBusca(''); }
    else if (params.dia) setSel(inicial(Number(params.dia) || hoje));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.dia, params.grupo, params.foco, params.t]);

  const trocarDia = (d: number) => {
    setDia(d);
    if (!buscando && sel !== FAV && !sel.startsWith('foco:') && semanaVista[d - 1].itens.length) { setSel(inicial(d)); setAparelho(undefined); }
  };

  // Lista de exercícios: busca (em tudo) ou o grupo / atalho escolhido
  const base = useMemo(() => {
    if (sel === FAV) return filtrar({ ids: favoritos });
    if (sel.startsWith('foco:')) return filtrar({ foco: sel.slice(5) });
    return filtrar({ grupo: sel });
  }, [sel, favoritos]);
  const aparelhos = useMemo(() => {
    const m = new Map<string, number>();
    base.forEach((e) => m.set(e.equipamento, (m.get(e.equipamento) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [base]);
  const lista = useMemo(
    () => (buscando && busca.trim() ? filtrar({ busca }) : aparelho ? base.filter((e) => e.equipamento === aparelho) : base),
    [buscando, busca, base, aparelho],
  );

  // Dia escolhido
  const d = semanaVista[dia - 1];
  const noDia = useMemo(() => {
    const m = new Map<string, number>();
    d.itens.forEach((i) => m.set(i.exercicio_id, (m.get(i.exercicio_id) ?? 0) + 1));
    return m;
  }, [d]);
  const nomeDia = NOMES_DIAS[dia].toLowerCase();

  const mostrarAviso = useRef<ReturnType<typeof setTimeout> | null>(null);
  const avisar = (t: string) => {
    setAviso(t);
    if (mostrarAviso.current) clearTimeout(mostrarAviso.current);
    mostrarAviso.current = setTimeout(() => setAviso(null), 1800);
  };

  const gravar = useCallback((novo: DiaPlano) => {
    local.current = local.current.map((x) => (x.dia === novo.dia ? novo : x));
    redesenhar((v) => v + 1);
    pendentes.current += 1;
    fila.current = fila.current
      .then(() => salvarDia(novo))
      .catch(() => {})
      .finally(() => { pendentes.current -= 1; });
  }, [salvarDia]);

  /** Troca os itens do dia mantendo o nome que a pessoa escolheu (o automático acompanha os grupos). */
  const comItens = (x: DiaPlano, itens: ItemPlano[]): DiaPlano => {
    const g = gruposDe(itens.map((i) => i.exercicio_id));
    const autoAntes = nomeAuto(x.grupos.length ? x.grupos : gruposDe(x.itens.map((i) => i.exercicio_id)));
    const nome = !x.nome.trim() || x.nome === autoAntes ? nomeAuto(g) : x.nome;
    return { ...x, nome, grupos: g, itens };
  };

  const adicionar = useCallback((e: Exercicio) => {
    const x = local.current[dia - 1];
    const tempo = e.medida === 'tempo';
    gravar(comItens(x, [...x.itens, { id: novoId(), exercicio_id: e.id, series: 3, repeticoes: tempo ? '30 s' : '12', carga: null, descanso: 60 }]));
    avisar(`Adicionado na ${NOMES_DIAS[dia].toLowerCase()}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dia, gravar]);

  const tirarDoDia = (item: ItemPlano) => {
    const x = local.current[dia - 1];
    gravar(comItens(x, x.itens.filter((i) => i.id !== item.id)));
    avisar(`Tirado da ${NOMES_DIAS[dia].toLowerCase()}`);
  };
  const remover = useCallback((e: Exercicio) => {
    const x = local.current[dia - 1];
    const item = [...x.itens].reverse().find((i) => i.exercicio_id === e.id);
    if (!item) return;
    // Se a pessoa já anotou carga ou observação, confirma antes de tirar
    if (item.carga != null || (item.observacao ?? '').trim()) setTirar({ e, item });
    else tirarDoDia(item);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dia, gravar]);

  const abrir = useCallback((e: Exercicio) => {
    router.push({ pathname: '/exercicio/[id]', params: { id: e.id, dia: String(dia) } });
  }, [router, dia]);

  // Cartões em 2 colunas; só os que aparecem na tela tocam o vídeo
  const tela = useWindowDimensions();
  const largCartao = Math.floor((Math.min(tela.width, 560) - 32 - 10) / 2);
  const [naTela, setNaTela] = useState<Set<string>>(new Set());
  const aoMudarNaTela = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    setNaTela(new Set(viewableItems.map((v) => (v.item as Exercicio).id)));
  }).current;
  const configNaTela = useRef({ itemVisiblePercentThreshold: 20 }).current;
  const listaRef = useRef<FlatList<Exercicio>>(null);
  useEffect(() => { listaRef.current?.scrollToOffset({ offset: 0, animated: false }); }, [sel, aparelho, busca]);

  const focoAtual = sel.startsWith('foco:') ? sel.slice(5) : null;
  const chips = [FAV, 'foco:todos', ...grupos.map((g) => g.nome)];
  const posSel = focoAtual && focoAtual !== 'todos' ? 0 : chips.indexOf(sel);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1 }}>
      <View style={s.topo}>
        <View style={{ flex: 1 }}>
          <Titulo style={{ fontSize: 26 }}>Montar treino</Titulo>
          <Text style={s.sub} numberOfLines={1}>Escolha o dia e o grupo.</Text>
        </View>
        <Pressable onPress={() => router.push('/treino/planos')} style={({ pressed }) => [s.planos, pressed && { opacity: 0.7 }]}
          accessibilityRole="button" accessibilityLabel="Planos prontos">
          <Text style={s.planosTexto}>Planos prontos</Text>
        </Pressable>
        <Pressable onPress={() => { setBuscando((b) => !b); setBusca(''); }} style={({ pressed }) => [s.icone, buscando && s.iconeAtivo, pressed && { opacity: 0.7 }]}
          accessibilityRole="button" accessibilityLabel={buscando ? 'Fechar busca' : 'Buscar exercício'}>
          <Icone nome={buscando ? 'fechar' : 'busca'} tamanho={20} cor={buscando ? cores.textoClaro : cores.texto} />
        </Pressable>
      </View>

      {/* 1. Dia da semana */}
      <View style={s.dias}>
        {[1, 2, 3, 4, 5, 6, 7].map((n) => {
          const qtd = semanaVista[n - 1].itens.length;
          const ativo = n === dia;
          return (
            <Pressable key={n} onPress={() => trocarDia(n)} accessibilityRole="button" accessibilityState={{ selected: ativo }}
              accessibilityLabel={`${NOMES_DIAS[n]}: ${qtd ? `${qtd} exercícios` : 'vazio'}`}
              style={({ pressed }) => [s.dia, ativo && s.diaAtivo, !ativo && n === hoje && s.diaHoje, pressed && { opacity: 0.8 }]}>
              <Text style={[s.diaSigla, ativo && { color: cores.textoClaro }]}>{SIGLAS_DIAS[n]}</Text>
              <Text style={[s.diaQtd, ativo && { color: cores.textoClaro2 }, qtd > 0 && !ativo && { color: cores.roxoTexto }]}>{qtd || '—'}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* 2. Grupo muscular (ou busca) */}
      {buscando ? (
        <View style={s.busca}>
          <Icone nome="busca" tamanho={18} cor={cores.texto2} />
          <TextInput value={busca} onChangeText={setBusca} placeholder="Buscar em todos os exercícios" placeholderTextColor={cores.texto3}
            style={s.buscaInput} autoFocus autoCorrect={false} returnKeyType="search" accessibilityLabel="Buscar exercício" />
        </View>
      ) : (
        <View style={s.filtros}>
          <FaixaRolavel selecionado={posSel}>
            {focoAtual && focoAtual !== 'todos' ? (
              <Chip pequeno ativo texto={`Foco: ${NOME_FOCO[focoAtual] ?? focoAtual}  ✕`} onPress={() => { setSel(inicial(dia)); setAparelho(undefined); }} />
            ) : null}
            <Chip pequeno texto={`★ Favoritos${favoritos.size ? ` ${favoritos.size}` : ''}`} ativo={sel === FAV} onPress={() => { setSel(FAV); setAparelho(undefined); }} />
            <Chip pequeno texto="Foco feminino" ativo={sel === 'foco:todos'} onPress={() => { setSel('foco:todos'); setAparelho(undefined); }} />
            {grupos.map((g) => (
              <Chip pequeno key={g.nome} texto={g.nome} contagem={g.total} ativo={sel === g.nome} onPress={() => { setSel(g.nome); setAparelho(undefined); }} />
            ))}
          </FaixaRolavel>
          {aparelhos.length > 1 ? (
            <FaixaRolavel key={sel}>
              <Chip pequeno escuro texto="Todos os aparelhos" ativo={!aparelho} onPress={() => setAparelho(undefined)} />
              {aparelhos.map(([nome, n]) => (
                <Chip pequeno escuro key={nome} texto={nome} contagem={n} ativo={aparelho === nome} onPress={() => setAparelho(aparelho === nome ? undefined : nome)} />
              ))}
            </FaixaRolavel>
          ) : null}
        </View>
      )}

      {/* 3. Exercícios com vídeo */}
      <FlatList
        ref={listaRef}
        data={lista}
        keyExtractor={(e) => e.id}
        numColumns={2}
        columnWrapperStyle={s.colunas}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 104, gap: 10 }}
        onViewableItemsChanged={aoMudarNaTela}
        viewabilityConfig={configNaTela}
        extraData={noDia}
        ListHeaderComponent={
          <Text style={s.contagem}>
            {buscando
              ? (busca.trim() ? `${lista.length} encontrado${lista.length === 1 ? '' : 's'}` : 'Digite o nome do exercício')
              : `${lista.length} exercício${lista.length === 1 ? '' : 's'}${sel === FAV ? ' favoritos' : focoAtual ? ' com foco feminino' : ` de ${sel}`}${aparelho ? ` · ${aparelho}` : ''} · toque no vídeo para ver como fazer`}
          </Text>
        }
        ListEmptyComponent={
          buscando && !busca.trim() ? undefined : (
            <View style={s.vazio}>
              <Icone nome={sel === FAV ? 'estrela' : 'busca'} tamanho={26} cor={cores.texto2} />
              <Text style={s.vazioTexto}>
                {sel === FAV && !buscando ? 'Você ainda não tem favoritos. Abra um exercício e toque na estrela para guardá-lo aqui.' : 'Nenhum exercício encontrado.'}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => (
          <CartaoExercicio e={item} largura={largCartao} mexendo={naTela.has(item.id)} noDia={noDia.get(item.id) ?? 0} dia={nomeDia}
            onAbrir={abrir} onAdicionar={adicionar} onRemover={remover} />
        )}
      />

      {aviso && <View style={s.aviso} pointerEvents="none"><Text style={s.avisoTexto}>{aviso} ✓</Text></View>}

      {/* Resumo do dia, sempre à vista */}
      <View style={s.barra}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.barraDia} numberOfLines={1}>{NOMES_DIAS[dia]}{d.itens.length ? ` · ${d.nome || nomeAuto(d.grupos)}` : ''}</Text>
          <Text style={s.barraInfo} numberOfLines={1}>
            {d.itens.length ? `${d.itens.length} exercício${d.itens.length === 1 ? '' : 's'} · ~${minutosEstimados(d.itens)} min` : 'Nenhum exercício ainda · dia de descanso'}
          </Text>
        </View>
        <Pressable disabled={!d.itens.length} onPress={() => router.push({ pathname: '/treino/dia/[dia]', params: { dia: String(dia) } })}
          style={({ pressed }) => [s.barraBotao, !d.itens.length && { opacity: 0.4 }, pressed && { opacity: 0.8 }]}
          accessibilityRole="button" accessibilityLabel={`Ver o treino de ${NOMES_DIAS[dia]}`}>
          <Text style={s.barraBotaoTexto}>Ver treino</Text>
          <Icone nome="seta" tamanho={16} cor={cores.tinta} espessura={2.6} />
        </Pressable>
      </View>

      <Confirmar visivel={!!tirar} titulo={`Tirar da ${nomeDia}?`}
        texto={tirar ? `${tirar.e.nome} tem carga ou observação anotada. Se tirar, essa anotação sai junto.` : undefined}
        confirmar="Sim, tirar" perigo onCancelar={() => setTirar(null)}
        onConfirmar={() => { if (tirar) tirarDoDia(tirar.item); setTirar(null); }} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 },
  sub: { fontFamily: fontes.regular, fontSize: 12.5, color: cores.texto2, marginTop: 1 },
  planos: { height: 36, paddingHorizontal: 12, borderRadius: raio.pill, borderWidth: 1, borderColor: cores.borda, backgroundColor: cores.cartao, justifyContent: 'center' },
  planosTexto: { fontFamily: fontes.semi, fontSize: 12.5, color: cores.texto },
  icone: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: cores.borda, backgroundColor: cores.cartao, alignItems: 'center', justifyContent: 'center' },
  iconeAtivo: { backgroundColor: cores.roxo, borderColor: cores.roxo },
  dias: { flexDirection: 'row', gap: 5, paddingHorizontal: 16, paddingBottom: 10 },
  dia: { flex: 1, height: 50, borderRadius: 14, backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.borda, alignItems: 'center', justifyContent: 'center', gap: 1 },
  diaAtivo: { backgroundColor: cores.roxo, borderColor: cores.roxo },
  diaHoje: { borderColor: cores.roxoTexto, borderWidth: 1.5 },
  diaSigla: { fontFamily: fontes.negrito, fontSize: 13, color: cores.texto },
  diaQtd: { fontFamily: fontes.semi, fontSize: 11.5, color: cores.texto3 },
  filtros: { gap: 6, paddingBottom: 8, borderBottomWidth: 1, borderColor: cores.borda },
  busca: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 12, height: 44, borderRadius: raio.m, backgroundColor: cores.cartao, borderWidth: 1.5, borderColor: cores.roxoTexto },
  buscaInput: { flex: 1, minWidth: 0, fontFamily: fontes.media, fontSize: 16, color: cores.texto, height: 42 },
  contagem: { fontFamily: fontes.media, fontSize: 12, color: cores.texto2, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 2 },
  colunas: { gap: 10, paddingHorizontal: 16 },
  vazio: { alignItems: 'center', gap: 10, padding: 40 },
  vazioTexto: { fontFamily: fontes.regular, fontSize: 14, color: cores.texto2, textAlign: 'center', lineHeight: 20 },
  aviso: { position: 'absolute', alignSelf: 'center', bottom: 92, backgroundColor: cores.texto, borderRadius: raio.pill, paddingHorizontal: 16, paddingVertical: 9 },
  avisoTexto: { fontFamily: fontes.semi, fontSize: 13, color: cores.fundo },
  barra: {
    position: 'absolute', left: 12, right: 12, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: cores.escuro, borderRadius: 20, paddingLeft: 16, paddingRight: 8, paddingVertical: 8, borderWidth: 1, borderColor: cores.escuro3,
  },
  barraDia: { fontFamily: fontes.negrito, fontSize: 14, color: cores.textoClaro },
  barraInfo: { fontFamily: fontes.regular, fontSize: 12, color: cores.textoClaro2, marginTop: 1 },
  barraBotao: { height: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: cores.lima, flexDirection: 'row', alignItems: 'center', gap: 4 },
  barraBotaoTexto: { fontFamily: fontes.negrito, fontSize: 14, color: cores.tinta },
});
