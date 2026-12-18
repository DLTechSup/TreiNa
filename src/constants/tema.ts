// Cores e fontes do TreiNa — paleta "Pôr do sol", com tema claro (padrão) e escuro.
// O tema escolhido fica salvo no aparelho e vale desde a abertura do app (as telas leem estas cores ao carregar).
import '@/lib/polyfills';
import { Platform } from 'react-native';

export type ModoTema = 'claro' | 'escuro';
const CHAVE_TEMA = 'treina_tema';

function lerModo(): ModoTema {
  try {
    return globalThis.localStorage?.getItem(CHAVE_TEMA) === 'escuro' ? 'escuro' : 'claro';
  } catch {
    return 'claro';
  }
}

/** Tema em uso nesta abertura do app. */
export const modoTema: ModoTema = lerModo();

/**
 * Salva o tema escolhido. No site o app recarrega na hora; no APK vale ao abrir de novo.
 * Retorna true quando a troca já foi aplicada (recarregou).
 */
export function trocarTema(modo: ModoTema): boolean {
  try {
    globalThis.localStorage?.setItem(CHAVE_TEMA, modo);
  } catch {
    /* sem armazenamento: fica no padrão */
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.location.reload();
    return true;
  }
  return false;
}

const claro = {
  fundo: '#FBF4EE',
  cartao: '#FFFFFF',
  borda: '#EEDFD4',
  cinza: '#F4E8DF',
  texto: '#211A1F',
  texto2: '#6F6168',
  texto3: '#75676E',
  escuro: '#211A1F',
  escuro2: '#2F242B',
  escuro3: '#4A3C44',
  textoClaro: '#FFFFFF',
  textoClaro2: '#D9CDD3',
  roxo: '#B33A1C', // cor principal (botões): coral queimado
  roxoEscuro: '#952F15',
  roxoTexto: '#B33A1C', // a cor principal usada como texto ou ícone
  lilas: '#FFE1D5', // fundo suave (pêssego)
  lima: '#FF5B35', // destaque vivo (coral)
  tinta: '#211A1F', // texto em cima do destaque vivo
  alertaFundo: '#FFF1E8',
  alertaTexto: '#8A3A12',
  perigo: '#B42318',
} as const;

const escuro: { [K in keyof typeof claro]: string } = {
  fundo: '#150F18',
  cartao: '#211826',
  borda: '#33263A',
  cinza: '#2B1F31',
  texto: '#FAF2F5',
  texto2: '#BBAEBB',
  texto3: '#A99CA9',
  escuro: '#0E0A10',
  escuro2: '#1C1521',
  escuro3: '#3A2D41',
  textoClaro: '#FFFFFF',
  textoClaro2: '#C9BCC8',
  roxo: '#B33A1C',
  roxoEscuro: '#952F15',
  roxoTexto: '#FF9D76',
  lilas: '#3A2430',
  lima: '#FF8A5C',
  tinta: '#1A1014',
  alertaFundo: '#3A2418',
  alertaTexto: '#FFC9A8',
  perigo: '#FF8A80',
};

export const cores: { [K in keyof typeof claro]: string } = modoTema === 'escuro' ? escuro : claro;

export const fontes = {
  regular: 'Inter_400Regular',
  media: 'Inter_500Medium',
  semi: 'Inter_600SemiBold',
  negrito: 'Inter_700Bold',
  titulo: 'BricolageGrotesque_800ExtraBold',
} as const;

export const raio = { p: 12, m: 16, g: 22, pill: 999 } as const;
