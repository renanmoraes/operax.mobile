import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { isAxiosError } from 'axios';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { suspendFitnessOwner } from '@/src/features/fitness/owner';
import { AuthUser, ClientUser, StaffUser, getMeApi, loginApi, logoutApi, registerDevicePushToken, sendMfaChallengeApi, verifyMfaApi, verifyMfaMethodApi, type MfaMethod } from '@/src/shared/api/auth.api';
import {
  PortalLoginResult,
  portalHome,
  portalIdentityCompanies,
  portalLogout,
  portalMyCompanies,
  portalPasswordLogin,
  portalRequestCode,
  portalSelectCompany,
  portalSetPassword,
  portalChangePassword,
  portalSwitch,
  portalVerifyCode,
} from '@/src/shared/api/portal.api';
import { portalUser, portalUserWithoutSession } from '@/src/features/client/portalMapping';
import { setClientDataMode } from '@/src/features/client/dataMode';
import {
  AccountSummary,
  clearSavedRole,
  clearTokens,
  getAccountSummary,
  getAccessToken,
  getRefreshToken,
  getSavedRole,
  hasSession,
  migrateLegacyTokens,
  saveAccountSummary,
  setRefreshToken,
  setSavedRole,
  setTokens,
  SavedRole,
} from '@/src/shared/api/token-store';
import { isTransientError, renewSession } from '@/src/shared/api/client';
import { loadLastUser, saveLastUser } from '@/src/shared/offline/lastUser';
import { onReconnect } from '@/src/shared/network/network';
import i18n from '@/src/i18n';
import { connectSocket, disconnectSocket } from '@/src/shared/realtime/socket';
import { registerForPushNotificationsAsync } from '@/src/features/notifications/push';
import { registerClientPush, revokeClientPush } from '@/src/features/notifications/clientPush';
import { clearBookingReminders } from '@/src/features/notifications/reminders';
import { clearDownloadedFiles } from '@/src/features/media/clearDownloads';

type AuthMode = 'mock' | 'live';
export type Role = SavedRole;
export type { AccountSummary };
type Accounts = Partial<Record<Role, AccountSummary>>;

export const otherRole = (r: Role): Role => (r === 'staff' ? 'client' : 'staff');

type AuthState = {
  ready: boolean;
  mode: AuthMode;
  role: Role | null;
  isAuthenticated: boolean;
  needsMfa: boolean;
  mfaToken: string | null;
  /** Métodos do segundo fator que o login ofereceu e o preferido. Sem informação, só o autenticador. */
  mfaMethods: { primary: MfaMethod; enabled: MfaMethod[] };
  user: AuthUser | null;
  error: string | null;
  clearError: () => void;
  selectRole: (role: Role) => Promise<void>;
  clearRole: () => Promise<void>;
  login: (email: string, password: string, companyCode: string) => Promise<'mfa' | 'ok'>;
  enterDemo: () => void;
  verifyMfa: (code: string, via?: { method: 'email' | 'whatsapp'; challengeId: string }) => Promise<void>;
  /** Manda o código por e-mail ou WhatsApp. Devolve o desafio a responder e o texto para mostrar. */
  sendMfaCode: (method: 'email' | 'whatsapp') => Promise<{ challengeId: string; message: string }>;
  clientLogin: (identifier: string, password?: string) => Promise<'blocked' | 'ok'>;
  requestClientOtp: (identifier: string) => Promise<void>;
  /** Código certo: entra (ok), ou no primeiro acesso pede para criar a senha (set_password). */
  verifyClientOtp: (identifier: string, code: string) => Promise<'blocked' | 'ok' | 'set_password'>;
  /** Primeiro acesso pelo código: cria a senha e entra. */
  setClientPassword: (password: string) => Promise<'blocked' | 'ok'>;
  /**
   * Logado: cria (sem `current`) ou troca a senha da pessoa, que vale em todas as empresas dela.
   * Guarda a sessão nova que o servidor devolve (os outros aparelhos saem). `null` = deu certo;
   * texto = o motivo para mostrar na tela.
   */
  changeClientPassword: (next: string, current?: string) => Promise<string | null>;
  /** Recarrega a conta do cliente (e-mail e senha da conta, empresas) depois de uma mudança feita no próprio app. */
  refreshClientUser: () => Promise<void>;
  switchTenant: (tenantId: string) => Promise<void>;
  /**
   * Procura de novo as empresas da pessoa (quem entrou antes de a empresa liberar o acesso). `entered`: havia uma só e ela já
   * abriu; `list`: há empresas para escolher; `empty`: ainda nenhuma.
   */
  refreshCompanies: () => Promise<'entered' | 'list' | 'empty'>;
  enterClientDemo: () => void;
  logout: () => Promise<void>;
  /** Contas guardadas no aparelho (no máximo uma de equipe e uma de cliente). */
  accounts: Accounts;
  /** Troca para a outra conta já guardada, sem novo login. */
  switchAccount: (role: Role) => Promise<void>;
  /** Abre o login do outro lado sem sair da conta atual. */
  addAccount: (role: Role) => Promise<void>;
  /** Papel para onde voltar se a pessoa desistir de adicionar a conta. */
  returnRole: Role | null;
  /** `true` quando voltou para a conta anterior; em falha passageira fica no login para tentar de novo. */
  cancelAddAccount: () => Promise<boolean>;
};

const AuthContext = createContext<AuthState | null>(null);

const DEMO_USER: StaffUser = {
  kind: 'staff',
  id: 'u1',
  name: 'Ana Atendente',
  email: 'ana@clinica.exemplo',
  role_code: 'agent',
  // Demonstração mostra o app inteiro.
  permissions: ['*'],
};

const DEMO_CLIENT_USER: ClientUser = {
  kind: 'client',
  id: 'c1',
  name: 'Marina Duarte',
  email: 'marina.duarte@email.com',
  active_tenant_id: null,
  memberships: [
    { tenant_id: 't1', tenant_name: 'Move Studio' },
    { tenant_id: 't2', tenant_name: 'Studio Bela Vista' },
    { tenant_id: 't3', tenant_name: 'Clínica Vitta' },
  ],
};

const DEMO_FLAG = 'operax_demo_mock';

function readDemoFlag(): boolean {
  try {
    return globalThis.localStorage?.getItem(DEMO_FLAG) === '1';
  } catch {
    return false;
  }
}

function writeDemoFlag(on: boolean) {
  try {
    if (on) globalThis.localStorage?.setItem(DEMO_FLAG, '1');
    else globalThis.localStorage?.removeItem(DEMO_FLAG);
  } catch {
    /* ignore */
  }
}

/** Usuário cliente a partir da sessão da empresa no portal (me/home + empresas). */
async function loadPortalUser(fallbackCompanies: Parameters<typeof portalUser>[1] = []): Promise<ClientUser> {
  const [home, companies] = await Promise.all([portalHome(), portalMyCompanies().catch(() => fallbackCompanies)]);
  return portalUser(home, companies.length ? companies : fallbackCompanies);
}

function messageFromError(err: unknown, fallback: string): string {
  const res = (err as { response?: { status?: number; data?: { message?: unknown } } })?.response;
  const status = res?.status ?? 500;
  if (status === 401) return i18n.t('auth:errors.unauthorized');
  if (status === 429) return i18n.t('auth:errors.tooMany');
  const msg = res?.data?.message;
  // Só texto do servidor que é uma frase simples e de erro do cliente (4xx); o resto vira a mensagem traduzida.
  if (status < 500 && typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<AuthMode>('live');
  const [role, setRole] = useState<Role | null>(null);
  const [isAuthenticated, setAuthenticated] = useState(false);
  const [needsMfa, setNeedsMfa] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaMethods, setMfaMethods] = useState<{ primary: MfaMethod; enabled: MfaMethod[] }>({ primary: 'totp', enabled: ['totp'] });
  const [user, setUser] = useState<AuthUser | null>(null);
  const qc = useQueryClient();
  // Troca de conta/empresa: o que ficou pausado (consultas, fila de treino) só volta depois que a conta
  // nova está no lugar (ver `switchTo` e `enterPortal`).
  const afterCommit = useRef<(() => void)[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Accounts>({});
  const [returnRole, setReturnRole] = useState<Role | null>(null);
  // Portal do cliente: identidade (lista/escolha de empresa), desafio do código e ticket do primeiro acesso.
  const portalIdentity = useRef<string | null>(null);
  const portalChallenge = useRef<string | null>(null);
  const portalSetup = useRef<string | null>(null);
  /** Guarda a empresa escolhida no demo de cliente entre uma troca e outra. */
  const demoClientRef = useRef<ClientUser>(DEMO_CLIENT_USER);

  /** Restauração da sessão guardada; roda de novo quando a primeira tentativa caiu por falta de internet. */
  const restoreRef = useRef<(() => Promise<void>) | null>(null);
  const restorePending = useRef(false);

  useEffect(() => {
    let alive = true;
    let savedRole: Role | null = null;
    const run = async () => {
      restorePending.current = false;
      try {
        await migrateLegacyTokens();
        const [staffSummary, clientSummary] = await Promise.all([getAccountSummary('staff'), getAccountSummary('client')]);
        const known: Accounts = {};
        if (staffSummary && (staffSummary.demo || (await hasSession('staff')))) known.staff = staffSummary;
        if (clientSummary && (clientSummary.demo || (await hasSession('client')))) known.client = clientSummary;
        if (alive) setAccounts(known);

        savedRole = await getSavedRole();

        // Adicionar conta interrompido (app fechado no meio do login): volta para a conta salva que
        // existe, inclusive se ela for demo. Resolve isso antes de decidir entre demo e sessão real.
        if (savedRole && !known[savedRole]?.demo && !(await hasSession(savedRole))) {
          const other = otherRole(savedRole);
          if (known[other]) {
            savedRole = other;
            await setSavedRole(other);
          }
        }

        const legacyDemo = readDemoFlag() && !staffSummary && !clientSummary;
        const active = savedRole ? known[savedRole] : undefined;

        if (legacyDemo || active?.demo) {
          const demoRole = savedRole ?? 'staff';
          if (!alive) return;
          setMode('mock');
          setRole(demoRole);
          setUser(demoRole === 'client' ? DEMO_CLIENT_USER : DEMO_USER);
          setAuthenticated(true);
          return;
        }

        if (savedRole == null && (await hasSession('staff'))) {
          // Instalação de antes deste recurso: só existia staff.
          savedRole = 'staff';
          await setSavedRole('staff');
        }

        // Entrou, mas ainda sem empresa aberta (nenhuma, ou várias para escolher): volta para a escolha, sem pedir a senha de novo.
        const identity = savedRole === 'client' && !(await hasSession('client')) ? await getRefreshToken('client') : null;
        if (!identity && (savedRole == null || !(await hasSession(savedRole)))) {
          if (alive) setRole(savedRole);
          return;
        }
        const restoreRole: Role = savedRole!;

        // Sessão restaurada sem resumo (veio de instalação antiga): registra na troca de contas.
        const registerIfMissing = (r: Role, u: AuthUser) => {
          if (known[r]) return;
          const summary: AccountSummary = { role: r, name: u.name || (r === 'staff' ? i18n.t('auth:shared.team') : i18n.t('auth:shared.client')), email: u.email ?? undefined, demo: false };
          void saveAccountSummary(summary);
          setAccounts((prev) => ({ ...prev, [r]: summary }));
        };
        const install = (u: AuthUser) => {
          if (identity) portalIdentity.current = identity;
          setMode('live');
          setRole(restoreRole);
          setUser(u);
          setAuthenticated(true);
        };

        // Abre já com o último perfil confirmado: sem internet (ou com sinal fraco) a pessoa entra e vê o que o
        // aparelho guardou, sem esperar o servidor. A conferência abaixo segue em segundo plano.
        const cached = await loadLastUser(restoreRole);
        if (cached && alive) {
          install(cached);
          if (restoreRole === 'staff') void connectSocket();
          setReady(true);
        }

        try {
          let fresh: AuthUser;
          if (identity) fresh = portalUserWithoutSession(await portalIdentityCompanies(identity));
          else if (restoreRole === 'staff') fresh = await getMeApi();
          else fresh = await loadPortalUser();
          // Trocou de conta ou saiu enquanto conferia: o resultado é da conta antiga e não abre nada.
          if (!alive || (await getSavedRole()) !== restoreRole) return;
          if (identity ? (await getRefreshToken('client')) !== identity : !(await hasSession(restoreRole))) return;
          if (!identity) registerIfMissing(restoreRole, fresh);
          install(fresh);
          if (identity) return;
          if (restoreRole === 'staff') {
            if (!cached) await connectSocket();
            void registerDevicePushToken();
          } else {
            // Push do aluno: só registra se a permissão já foi dada (o pedido fica na tela de permissões).
            void registerClientPush({ prompt: false }).catch(() => undefined);
          }
        } catch (e) {
          if (!cached) throw e;
          // Já entrou com o perfil guardado. Sem internet ou servidor fora: segue assim, e a volta da internet (ou do app
          // para a frente) confere de novo. Só a recusa do servidor tira da conta.
          if (isTransientError(e) || !isAxiosError(e) || !e.response || ![401, 403].includes(e.response.status)) {
            return;
          }
          if (!alive || (await getSavedRole()) !== restoreRole) return;
          await clearTokens(restoreRole).catch(() => undefined);
          if (restoreRole === 'staff') disconnectSocket();
          portalIdentity.current = null;
          setAccounts((prev) => {
            const next = { ...prev };
            delete next[restoreRole];
            return next;
          });
          setAuthenticated(false);
          setUser(null);
        }
      } catch (e) {
        // Sem internet ao abrir: a sessão guardada continua valendo. O app tenta de novo quando a conexão voltar ou quando
        // volta para a frente; quem entrou uma vez não precisa entrar de novo.
        if (isTransientError(e)) {
          restorePending.current = true;
          if (alive) setRole(savedRole);
          return;
        }
        try {
          await clearTokens(savedRole ?? undefined);
        } catch {
          /* web/native store pode estar indisponível no boot */
        }
        // Sessão inválida/expirada: mantém o papel salvo pra cair na tela de
        // login certa (staff ou cliente), não na escolha de papel de novo.
        if (alive) setRole(savedRole);
      } finally {
        if (alive) setReady(true);
      }
    };
    restoreRef.current = run;
    void run();
    return () => {
      alive = false;
      restoreRef.current = null;
    };
  }, []);

  // Restauração que caiu por falta de internet: tenta de novo a cada 15 s e quando o app volta para a frente. Se a pessoa
  // entrou na mão nesse meio-tempo, não refaz nada por cima.
  const authedRef = useRef(false);
  useEffect(() => {
    authedRef.current = isAuthenticated;
  }, [isAuthenticated]);
  useEffect(() => {
    const retry = () => {
      if (restorePending.current && !authedRef.current) void restoreRef.current?.();
    };
    const timer = setInterval(retry, 15_000);
    const sub = AppState.addEventListener('change', (state) => state === 'active' && retry());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  /*
   * Cada vez que o app volta para a frente (no máximo uma vez por minuto), renova a sessão e recarrega o perfil com as
   * permissões: a equipe troca o refresh token e o cliente pede uma sessão nova ao portal. Sessão que caiu (outro aparelho,
   * a empresa desconectou) leva para a entrada; sem internet, nada muda e tenta na próxima vez.
   */
  const lastRenew = useRef(0);
  const userRef = useRef<AuthUser | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);
  useEffect(() => {
    if (mode !== 'live' || !isAuthenticated || !role) return;
    // Acabou de entrar ou de restaurar: a sessão e o perfil estão frescos; a próxima volta para a frente renova.
    lastRenew.current = Date.now();
    let alive = true;
    const renew = async () => {
      if (Date.now() - lastRenew.current < 60_000) return;
      lastRenew.current = Date.now();
      const sessionGone = async () => {
        // A sessão caiu (outro aparelho entrou, a empresa desconectou): sai desta conta por completo.
        await clearTokens(role).catch(() => undefined);
        if (role === 'staff') disconnectSocket();
        // Documentos baixados da conta que caiu também saem do aparelho.
        void clearDownloadedFiles();
        setAccounts((prev) => {
          const next = { ...prev };
          delete next[role];
          return next;
        });
        setAuthenticated(false);
        setUser(null);
      };
      try {
        // Cliente ainda sem empresa aberta não tem sessão para renovar: só confere se alguma empresa apareceu.
        const identity = role === 'client' && !(await hasSession('client')) ? await getRefreshToken('client') : null;
        if (identity) {
          const companies = await portalIdentityCompanies(identity);
          if (alive && (await getSavedRole()) === role && !(await hasSession('client'))) setUser(portalUserWithoutSession(companies));
          return;
        }
        const result = await renewSession(role);
        // Trocou de conta ou saiu enquanto renovava: o resultado é da conta antiga e não mexe na tela.
        if (!alive || (await getSavedRole()) !== role) return;
        if (result === 'gone') {
          await sessionGone();
          return;
        }
        const current = userRef.current;
        const fresh =
          role === 'staff'
            ? await getMeApi()
            : await loadPortalUser(
                // Se a lista de empresas falhar agora, fica a que a tela já mostrava (não some o seletor por uma falha passageira).
                current && current.kind === 'client'
                  ? current.memberships.map((m) => ({
                      access_id: m.tenant_id,
                      tenant_slug: m.tenant_slug ?? '',
                      brand_name: m.tenant_name,
                      logo_url: m.logo_url ?? null,
                      primary_color: null,
                    }))
                  : [],
              );
        if (!alive || (await getSavedRole()) !== role) return;
        setUser(fresh);
      } catch (e) {
        // Sem internet ou servidor fora: a sessão continua; a próxima volta para a frente tenta de novo.
        if (isTransientError(e)) {
          lastRenew.current = 0;
          return;
        }
        // O perfil recusou a sessão (401 depois de tentar renovar): ela caiu.
        if (alive && (await getSavedRole()) === role && isAxiosError(e) && e.response?.status === 401) await sessionGone();
      }
    };
    const sub = AppState.addEventListener('change', (state) => state === 'active' && void renew());
    // A internet voltou (o app pode ter aberto sem ela, com o perfil guardado): confere a sessão na hora.
    const offReconnect = onReconnect(() => {
      lastRenew.current = 0;
      void renew();
    });
    return () => {
      alive = false;
      sub.remove();
      offReconnect();
    };
  }, [mode, isAuthenticated, role]);

  // Perfil confirmado fica guardado: o próximo abrir do app entra com ele na hora, mesmo sem internet.
  useEffect(() => {
    if (mode !== 'live' || !isAuthenticated || !role || !user || user.kind !== role) return;
    void saveLastUser(role, user).catch(() => undefined);
  }, [mode, isAuthenticated, role, user]);

  // A tela da conta nova já está no lugar (a antiga desmontou): as consultas podem voltar.
  useEffect(() => {
    const pending = afterCommit.current;
    afterCommit.current = [];
    pending.forEach((fn) => fn());
  }, [role, isAuthenticated, user, mode]);

  // As funções de dados do cliente (agenda, chat, treino) seguem o modo do login.
  useEffect(() => {
    setClientDataMode(mode);
  }, [mode]);

  // Aluno trocou o idioma do app: o push passa a chegar no idioma novo (o servidor guarda junto com o aparelho).
  useEffect(() => {
    if (mode !== 'live' || role !== 'client' || !isAuthenticated) return;
    const onChange = () => void registerClientPush({ prompt: false }).catch(() => undefined);
    i18n.on('languageChanged', onChange);
    return () => i18n.off('languageChanged', onChange);
  }, [mode, role, isAuthenticated]);

  const value = useMemo<AuthState>(() => {
    function remember(r: Role, u: AuthUser, demo: boolean) {
      const summary: AccountSummary = { role: r, name: u.name || (r === 'staff' ? i18n.t('auth:shared.team') : i18n.t('auth:shared.client')), email: u.email ?? undefined, demo };
      void saveAccountSummary(summary);
      setAccounts((prev) => ({ ...prev, [r]: summary }));
    }

    function forget(r: Role) {
      setAccounts((prev) => {
        const next = { ...prev };
        delete next[r];
        return next;
      });
    }

    /**
     * Resultado de login do portal: guarda a identidade, abre a sessão da empresa (se veio uma)
     * e monta o usuário. Sem empresa ainda, vai para a escolha de empresa.
     */
    /** Solta `fn` depois do próximo desenho (a conta nova já instalada); a reserva cobre quando nada mudou. */
    function releaseAfterCommit(fn: () => void) {
      let done = false;
      const once = () => {
        if (done) return;
        done = true;
        fn();
      };
      afterCommit.current.push(once);
      setTimeout(once, 1500);
    }

    /**
     * Entrar no portal e trocar de empresa: o token da empresa nova é instalado antes de ela virar a dona
     * dos treinos guardados; a fila offline fica parada nesse intervalo (senão sairia com o token errado).
     */
    async function enterPortal(result: PortalLoginResult): Promise<'blocked' | 'ok'> {
      const resumeOwner = suspendFitnessOwner();
      // O que estava instalado antes: se a empresa nova não abrir, volta tudo como era (token, conta e modo),
      // para a fila nunca reenviar os treinos da conta antiga com o token da nova.
      const before = {
        access: await getAccessToken('client'),
        refresh: await getRefreshToken('client'),
        role: await getSavedRole(),
        identity: portalIdentity.current,
        mode,
      };
      try {
        return await enterPortalNow(result);
      } catch (e) {
        if (before.access) await setTokens(before.access, before.refresh ?? '', 'client');
        else await clearTokens('client');
        if (before.role) await setSavedRole(before.role);
        portalIdentity.current = before.identity;
        setMode(before.mode);
        throw e;
      } finally {
        releaseAfterCommit(resumeOwner);
      }
    }

    async function enterPortalNow(result: PortalLoginResult): Promise<'blocked' | 'ok'> {
      // Entrou, mas nenhuma empresa liberou o acesso ainda: segue logado para a tela que avisa, atualiza e deixa sair.
      if (!result.session && result.companies.length === 0 && !result.identity_token) return 'blocked';
      // Antes de qualquer chamada `me/*`: o token de cliente é o que vai no cabeçalho.
      await setSavedRole('client');
      setMode('live');
      if (result.identity_token) {
        portalIdentity.current = result.identity_token;
        await setRefreshToken(result.identity_token, 'client');
      }
      let next: ClientUser;
      if (result.session) {
        await setTokens(result.session.access_token, portalIdentity.current ?? '', 'client');
        next = await loadPortalUser(result.companies);
        // Conta da empresa aberta (login ou troca de empresa): o aparelho passa a receber o push dela.
        void registerClientPush({ prompt: false }).catch(() => undefined);
      } else {
        next = portalUserWithoutSession(result.companies);
      }
      setUser(next);
      setAuthenticated(true);
      setRole('client');
      setReturnRole(null);
      remember('client', next, false);
      return 'ok';
    }

    /**
     * Abre a conta salva `target`. `leaving`: a conta atual acabou de sair (logout) e não existe
     * mais para onde voltar. `returnRole` só é limpo quando a troca dá certo, para "Voltar" poder
     * tentar de novo depois de uma falha passageira.
     */
    /**
     * Troca de conta com as consultas pausadas: entre trocar o token e a tela da conta nova aparecer,
     * a tela da conta anterior continua montada e uma consulta dela (ex.: canais do chat da equipe a
     * cada 20 s) sairia com o token da outra conta. Um 401 assim apagaria a sessão boa da conta nova.
     * Pausa tudo antes de trocar o token e só solta depois que a tela trocou (efeito abaixo).
     */
    async function switchTo(target: Role, known: Accounts, opts?: { leaving?: boolean }): Promise<boolean> {
      if (!known[target]) return false;
      const wasOnline = onlineManager.isOnline();
      // A fila de treino também para: o dono só muda depois do token.
      const resumeOwner = suspendFitnessOwner();
      onlineManager.setOnline(false);
      await qc.cancelQueries();
      try {
        return await switchAccount(target, known, opts);
      } finally {
        // Solta depois do próximo desenho (a tela antiga já desmontou).
        releaseAfterCommit(() => {
          onlineManager.setOnline(wasOnline);
          resumeOwner();
        });
      }
    }

    async function switchAccount(target: Role, known: Accounts, opts?: { leaving?: boolean }): Promise<boolean> {
      const summary = known[target]!;
      disconnectSocket();
      await setSavedRole(target);
      setNeedsMfa(false);
      setMfaToken(null);
      setError(null);
      if (summary.demo) {
        setMode('mock');
        setRole(target);
        setUser(target === 'client' ? demoClientRef.current : DEMO_USER);
        setAuthenticated(true);
        setReturnRole(null);
        return true;
      }
      try {
        const me = target === 'staff' ? await getMeApi() : await loadPortalUser();
        setMode('live');
        setRole(target);
        setUser(me);
        setAuthenticated(true);
        setReturnRole(null);
        await connectSocket();
        // Cada conta registra o aparelho na rota dela: a equipe em /auth/device-tokens, o aluno no portal (só se a
        // permissão já foi dada; nunca com o token da outra conta).
        if (target === 'staff') void registerDevicePushToken();
        else void registerClientPush({ prompt: false }).catch(() => undefined);
        return true;
      } catch (e) {
        const status = (e as { response?: { status?: number } })?.response?.status;
        if (status === 401 || status === 403) {
          // Sessão daquela conta foi recusada pelo servidor: cai no login dela.
          await clearTokens(target);
          forget(target);
          setMode('live');
          setRole(target);
          setUser(null);
          setAuthenticated(false);
          setReturnRole(null);
          return false;
        }
        if (opts?.leaving) {
          // A conta de onde saiu já não tem sessão: nada de voltar para ela. Fica no login da outra
          // conta (o acesso salvo dela continua guardado e volta a valer ao abrir o app de novo).
          setMode('live');
          setRole(target);
          setUser(null);
          setAuthenticated(false);
          setError(i18n.t('auth:errors.leftButCannotOpen'));
          return false;
        }
        // Falha passageira (sem internet, servidor fora): a conta salva continua guardada e
        // a pessoa segue onde estava, podendo tentar trocar de novo.
        if (role && role !== target) {
          await setSavedRole(role);
          if (isAuthenticated) void connectSocket();
        }
        setError(i18n.t('auth:errors.cannotSwitch'));
        return false;
      }
    }

    return {
      ready,
      mode,
      role,
      isAuthenticated,
      needsMfa,
      mfaToken,
      mfaMethods,
      user,
      error,
      clearError: () => setError(null),

      selectRole: async (nextRole) => {
        await setSavedRole(nextRole);
        setRole(nextRole);
      },

      clearRole: async () => {
        writeDemoFlag(false);
        await clearSavedRole();
        if (role && !accounts[role]) await clearTokens(role);
        disconnectSocket();
        setRole(null);
        setAuthenticated(false);
        setNeedsMfa(false);
        setMfaToken(null);
        setUser(null);
        setError(null);
      },

      login: async (email, password, companyCode) => {
        if (!companyCode || companyCode.trim().length !== 4) {
          setError(i18n.t('auth:errors.companyCode'));
          throw new Error('company_code');
        }
        setError(null);
        setMode('live');
        try {
          const result = await loginApi({ email, password, company_code: companyCode.trim() });
          if ('status' in result && result.status === 'mfa_required') {
            setNeedsMfa(true);
            setMfaToken(result.mfa_token);
            const known = (result.enabled_methods ?? []).filter((m): m is MfaMethod => m === 'totp' || m === 'email' || m === 'whatsapp');
            const primary = result.method === 'email' || result.method === 'whatsapp' ? result.method : 'totp';
            setMfaMethods({ primary, enabled: known.length ? known : ['totp'] });
            setAuthenticated(false);
            return 'mfa';
          }
          if ('status' in result && result.status === 'mfa_setup_required') {
            setError(i18n.t('auth:errors.mfaSetup'));
            setNeedsMfa(false);
            setAuthenticated(false);
            throw new Error('mfa_setup_required');
          }
          const bundle = result as { user: StaffUser };
          setUser(bundle.user);
          setNeedsMfa(false);
          setMfaToken(null);
          setAuthenticated(true);
          setRole('staff');
          setReturnRole(null);
          await setSavedRole('staff');
          remember('staff', bundle.user, false);
          await connectSocket();
          void registerDevicePushToken();
          return 'ok';
        } catch (err) {
          if (err instanceof Error && err.message === 'mfa_setup_required') throw err; // já tem a mensagem própria
          setError(messageFromError(err, i18n.t('auth:errors.loginFailed')));
          throw err;
        }
      },

      enterDemo: () => {
        writeDemoFlag(true);
        setMode('mock');
        setRole('staff');
        setNeedsMfa(false);
        setMfaToken(null);
        setAuthenticated(true);
        setUser(DEMO_USER);
        setError(null);
        setReturnRole(null);
        void setSavedRole('staff');
        remember('staff', DEMO_USER, true);
        void registerForPushNotificationsAsync();
      },

      verifyMfa: async (code, via) => {
        if (mode === 'mock' || !mfaToken) {
          setNeedsMfa(false);
          setAuthenticated(true);
          return;
        }
        setError(null);
        try {
          const result = via
            ? await verifyMfaMethodApi({ mfa_token: mfaToken, code, method: via.method, challenge_id: via.challengeId })
            : await verifyMfaApi({ mfa_token: mfaToken, totp_code: code });
          setUser(result.user);
          setNeedsMfa(false);
          setMfaToken(null);
          setAuthenticated(true);
          setRole('staff');
          setReturnRole(null);
          await setSavedRole('staff');
          remember('staff', result.user, false);
          await connectSocket();
          void registerDevicePushToken();
        } catch (err) {
          const status = (err as { response?: { status?: number } })?.response?.status;
          setError(status === 401 || status === 400 ? i18n.t('auth:errors.mfaInvalid') : messageFromError(err, i18n.t('auth:errors.mfaInvalid')));
          throw err;
        }
      },

      sendMfaCode: async (method) => {
        if (!mfaToken) throw new Error('no_mfa_token');
        setError(null);
        try {
          const r = await sendMfaChallengeApi({ mfa_token: mfaToken, method });
          return { challengeId: r.challenge_id, message: r.message };
        } catch (err) {
          setError(messageFromError(err, i18n.t('auth:errors.mfaSendFailed')));
          throw err;
        }
      },

      clientLogin: async (identifier, password) => {
        setError(null);
        try {
          return await enterPortal(await portalPasswordLogin(identifier, password ?? ''));
        } catch (err) {
          setError(messageFromError(err, i18n.t('auth:errors.loginFailedData')));
          throw err;
        }
      },

      requestClientOtp: async (identifier) => {
        setError(null);
        try {
          const r = await portalRequestCode(identifier);
          portalChallenge.current = r.challenge_id;
        } catch (err) {
          setError(messageFromError(err, i18n.t('auth:errors.sendCode')));
          throw err;
        }
      },

      verifyClientOtp: async (_identifier, code) => {
        setError(null);
        try {
          if (!portalChallenge.current) throw new Error('sem_desafio');
          const r = await portalVerifyCode(portalChallenge.current, code);
          if ('step' in r && r.step === 'password') {
            portalSetup.current = r.setup_ticket;
            return 'set_password';
          }
          return await enterPortal(r as PortalLoginResult);
        } catch (err) {
          setError(messageFromError(err, i18n.t('auth:errors.invalidOtp')));
          throw new Error('invalid_otp');
        }
      },

      setClientPassword: async (password) => {
        setError(null);
        try {
          if (!portalSetup.current) throw new Error('sem_ticket');
          const r = await portalSetPassword(portalSetup.current, password);
          portalSetup.current = null;
          return await enterPortal(r);
        } catch (err) {
          setError(messageFromError(err, i18n.t('auth:errors.createPassword')));
          throw err;
        }
      },

      changeClientPassword: async (next, current) => {
        try {
          await enterPortal(await portalChangePassword(next, current));
          return null;
        } catch (err) {
          // Aqui o 401 é "A senha atual não confere": vale a frase do servidor, não a de login errado.
          const res = (err as { response?: { status?: number; data?: { message?: unknown } } })?.response;
          if (res?.status === 401 && typeof res.data?.message === 'string' && res.data.message.trim()) return res.data.message;
          return messageFromError(err, i18n.t('auth:errors.createPassword'));
        }
      },

      refreshClientUser: async () => {
        if (mode !== 'live' || role !== 'client') return;
        try {
          const next = await loadPortalUser();
          setUser(next);
          remember('client', next, false);
        } catch {
          /* sem rede agora: segue com o que já tinha na tela */
        }
      },

      switchTenant: async (tenantId) => {
        if (mode === 'mock') {
          // Modo demo: não existe backend real pra escopar o token, só troca
          // a empresa ativa localmente.
          setUser((prev) => {
            if (prev?.kind !== 'client') return prev;
            const next = { ...prev, active_tenant_id: tenantId };
            demoClientRef.current = next;
            return next;
          });
          return;
        }
        // `tenantId` é o access_id da empresa no portal. Com sessão aberta troca por ela;
        // logo após o login (sem empresa ainda) escolhe com o token de identidade.
        const hasCompany = user?.kind === 'client' && !!user.active_tenant_id && (await hasSession('client'));
        if (hasCompany) {
          await enterPortal(await portalSwitch(tenantId));
          return;
        }
        const identity = portalIdentity.current ?? (await getRefreshToken('client'));
        if (!identity) throw new Error(i18n.t('auth:errors.sessionExpired'));
        await enterPortal(await portalSelectCompany(identity, tenantId));
      },

      refreshCompanies: async () => {
        const current = user?.kind === 'client' ? user.memberships.length : 0;
        if (mode === 'mock') return current ? 'list' : 'empty';
        const identity = portalIdentity.current ?? (await getRefreshToken('client'));
        if (await hasSession('client')) {
          const next = await loadPortalUser(identity ? await portalIdentityCompanies(identity) : []);
          setUser(next);
          return next.active_tenant_id ? 'entered' : next.memberships.length ? 'list' : 'empty';
        }
        if (!identity) throw new Error(i18n.t('auth:errors.sessionExpired'));
        const companies = await portalIdentityCompanies(identity);
        if (companies.length === 1) {
          await enterPortal(await portalSelectCompany(identity, companies[0].access_id));
          return 'entered';
        }
        setUser(portalUserWithoutSession(companies));
        return companies.length ? 'list' : 'empty';
      },

      enterClientDemo: () => {
        writeDemoFlag(true);
        setMode('mock');
        setRole('client');
        setAuthenticated(true);
        demoClientRef.current = DEMO_CLIENT_USER;
        setUser(DEMO_CLIENT_USER);
        setError(null);
        setReturnRole(null);
        void setSavedRole('client');
        remember('client', DEMO_CLIENT_USER, true);
      },

      logout: async () => {
        const current = role;
        if (mode === 'live' && current === 'client') {
          // Antes do logout: a revogação ainda precisa da sessão do aluno. No máximo 3 s: rede ruim não segura a saída.
          await Promise.race([revokeClientPush(), new Promise((r) => setTimeout(r, 3000))]);
          await portalLogout().catch(() => undefined);
          await clearTokens('client');
          // Saiu da conta de cliente: os lembretes dela não podem tocar depois.
          void clearBookingReminders();
          portalIdentity.current = null;
        } else if (mode === 'live') {
          try {
            await logoutApi();
          } catch {
            await clearTokens(current ?? undefined);
          }
        } else {
          await clearTokens(current ?? undefined);
        }
        disconnectSocket();
        // Documentos baixados da conta que saiu não ficam no aparelho.
        void clearDownloadedFiles();
        const remaining: Accounts = { ...accounts };
        if (current) {
          delete remaining[current];
          forget(current);
        }
        // A conta que saiu deixa de valer já, antes de tentar abrir a outra.
        setAuthenticated(false);
        setUser(null);
        const other = current ? otherRole(current) : null;
        if (other && remaining[other]) {
          await switchTo(other, remaining, { leaving: true });
          return;
        }
        writeDemoFlag(false);
        setAuthenticated(false);
        setNeedsMfa(false);
        setMfaToken(null);
        setUser(null);
        setMode('live');
      },

      accounts,
      returnRole,

      switchAccount: async (target) => {
        await switchTo(target, accounts);
      },

      addAccount: async (target) => {
        disconnectSocket();
        setReturnRole(role);
        await setSavedRole(target);
        setRole(target);
        setUser(null);
        setAuthenticated(false);
        setNeedsMfa(false);
        setMfaToken(null);
        setError(null);
        setMode('live');
      },

      cancelAddAccount: async () => (returnRole ? switchTo(returnRole, accounts) : false),
    };
  }, [ready, mode, role, isAuthenticated, needsMfa, mfaToken, mfaMethods, user, error, accounts, returnRole, qc]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
