/*
 * Acesso ao app (aberto para qualquer pessoa):
 * - Sem conta: usa o app normalmente e os dados ficam salvos só neste aparelho.
 * - Com a conta Google: além do aparelho, os treinos também vão para o backup na nuvem.
 *
 * A tela de entrada aparece só na primeira vez. Depois de escolher (ou de já ter entrado com o Google
 * neste aparelho), o app abre direto — inclusive sem internet e depois de "Sair" da conta.
 */
import { useEffect, useState } from 'react';

import { useConta } from '@/db/nuvem';
import { nuvemConfigurada, supabase } from '@/lib/supabase';

export type Acesso = 'carregando' | 'sem-login' | 'liberado';

const USAR_NO_APARELHO = 'treina_usar_no_aparelho';
// Chave da sessão do Supabase deste projeto (o site divide o armazenamento com outros sites do mesmo endereço)
const REF = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/^https?:\/\//, '').split('.')[0];

function lerLocal(k: string) {
  try {
    return globalThis.localStorage ? globalThis.localStorage.getItem(k) : null;
  } catch {
    return null;
  }
}
function gravarLocal(k: string, v: string) {
  try {
    globalThis.localStorage?.setItem(k, v);
  } catch {
    /* navegador sem armazenamento: só não lembra a escolha */
  }
}

/** Quem já entrou com o Google neste aparelho (mesmo que o Supabase esteja fora do ar agora). */
function jaEntrouNesteAparelho() {
  try {
    const ls = globalThis.localStorage;
    if (!ls || !REF) return false;
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i) ?? '';
      if (k === `sb-${REF}-auth-token` || k.startsWith('treina_acesso_')) return true;
    }
  } catch {
    /* sem armazenamento */
  }
  return false;
}

export function useAcesso() {
  const conta = useConta();
  const [noAparelho, setNoAparelho] = useState(() => lerLocal(USAR_NO_APARELHO) === '1' || jaEntrouNesteAparelho());
  // Se o Supabase demorar a responder (fora do ar, sem internet), não fica girando para sempre
  const [demorou, setDemorou] = useState(false);
  const uid = conta.usuario?.id;

  useEffect(() => {
    if (conta.pronto) return;
    const t = setTimeout(() => setDemorou(true), 4000);
    return () => clearTimeout(t);
  }, [conta.pronto]);

  // Quem já entrou com o Google neste aparelho continua no app mesmo se sair da conta
  useEffect(() => {
    if ((uid || noAparelho) && lerLocal(USAR_NO_APARELHO) !== '1') gravarLocal(USAR_NO_APARELHO, '1');
    if (uid && !noAparelho) {
      gravarLocal(USAR_NO_APARELHO, '1');
      setNoAparelho(true);
    }
  }, [uid, noAparelho]);

  let estado: Acesso;
  if (!nuvemConfigurada || !supabase || noAparelho || uid) estado = 'liberado';
  else if (!conta.pronto && !demorou) estado = 'carregando';
  else estado = 'sem-login';

  return {
    estado,
    continuarSemConta: () => {
      gravarLocal(USAR_NO_APARELHO, '1');
      setNoAparelho(true);
    },
  };
}
