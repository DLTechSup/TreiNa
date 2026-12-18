import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icone } from './Icone';
import { MiniaturaExercicio, VideoDoExercicio } from './Midia';
import { cores, fontes, raio } from '@/constants/tema';
import type { Exercicio } from '@/data';

type Props = {
  e: Exercicio;
  largura: number;
  /** Só os cartões que estão na tela tocam o vídeo (os outros mostram a imagem parada). */
  mexendo: boolean;
  /** Quantas vezes o exercício já está no dia escolhido. */
  noDia: number;
  /** Nome curto do dia (ex.: "sexta"), para o botão. */
  dia: string;
  onAbrir: (e: Exercicio) => void;
  onAdicionar: (e: Exercicio) => void;
  onRemover: (e: Exercicio) => void;
};

/** Cartão do Montar: vídeo do exercício, nome e o botão para pôr (ou tirar) do dia. */
export const CartaoExercicio = memo(function CartaoExercicio({ e, largura, mexendo, noDia, dia, onAbrir, onAdicionar, onRemover }: Props) {
  const alturaMidia = Math.round(largura * (e.video ? 4 / 3 : 1));
  const no = noDia > 0;
  return (
    <View style={[s.cartao, { width: largura }, no && s.cartaoNo]}>
      <Pressable onPress={() => onAbrir(e)} accessibilityRole="button" accessibilityLabel={`Ver ${e.nome}`}
        style={({ pressed }) => [s.midia, { height: alturaMidia }, pressed && { opacity: 0.85 }]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {/* a imagem fica por baixo: aparece enquanto o vídeo carrega */}
          <MiniaturaExercicio id={e.id} style={StyleSheet.absoluteFill} ajuste="contain" />
          {mexendo && <VideoDoExercicio id={e.id} ajuste={e.video ? 'cover' : 'contain'} />}
        </View>
        <View style={s.ver} pointerEvents="none"><Text style={s.verTexto}>Ver como fazer</Text></View>
        {no && <View style={s.selo} pointerEvents="none"><Icone nome="check" tamanho={14} cor={cores.tinta} espessura={3} /></View>}
      </Pressable>
      <View style={s.textos}>
        <Text style={s.nome} numberOfLines={2}>{e.nome}</Text>
        <Text style={s.info} numberOfLines={1}>{e.equipamento}</Text>
      </View>
      <Pressable onPress={() => (no ? onRemover(e) : onAdicionar(e))} accessibilityRole="button"
        accessibilityLabel={no ? `Tirar ${e.nome} de ${dia}` : `Adicionar ${e.nome} em ${dia}`}
        style={({ pressed }) => [s.botao, no ? s.botaoNo : s.botaoAdd, pressed && { opacity: 0.75 }]}>
        {no ? (
          <Text style={[s.botaoTexto, { color: cores.roxoTexto }]} numberOfLines={1}>✓ Na {dia}{noDia > 1 ? ` (${noDia}x)` : ''}</Text>
        ) : (
          <>
            <Icone nome="mais" tamanho={16} cor={cores.tinta} espessura={2.6} />
            <Text style={[s.botaoTexto, { color: cores.tinta }]}>Adicionar</Text>
          </>
        )}
      </Pressable>
    </View>
  );
});

const s = StyleSheet.create({
  cartao: { backgroundColor: cores.cartao, borderRadius: 18, borderWidth: 1.5, borderColor: cores.borda, overflow: 'hidden' },
  cartaoNo: { borderColor: cores.roxoTexto },
  midia: { width: '100%', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  ver: { position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(20,12,16,0.72)', borderRadius: raio.pill, paddingHorizontal: 8, paddingVertical: 3 },
  verTexto: { fontFamily: fontes.semi, fontSize: 11, color: '#FFFFFF' },
  selo: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: cores.lima, alignItems: 'center', justifyContent: 'center' },
  textos: { paddingHorizontal: 10, paddingTop: 8, gap: 2, minHeight: 58 },
  nome: { fontFamily: fontes.semi, fontSize: 14, color: cores.texto, lineHeight: 18 },
  info: { fontFamily: fontes.regular, fontSize: 12, color: cores.texto2 },
  botao: { margin: 8, marginTop: 6, height: 40, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  botaoAdd: { backgroundColor: cores.lima },
  botaoNo: { backgroundColor: cores.lilas },
  botaoTexto: { fontFamily: fontes.negrito, fontSize: 14 },
});
