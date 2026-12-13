# Auth e sessão

## Web hoje

Cookies httpOnly (`access_token`, `refresh_token`) + `sid` no JWT. Login novo revoga sessão anterior.

## Mobile (alvo)

1. Header `X-Client: operax-mobile` no login
2. Tokens no JSON + `Authorization: Bearer`
3. SecureStore (nunca AsyncStorage plaintext)
4. Copy de login avisa que o desktop será desconectado

## Fase 1

Auth mock em `src/features/auth/AuthContext.tsx` (`Entrar direto` para navegar).

## Cliente (alvo)

Login por telefone/email, senha ou OTP, sem `company_code` — conta pode ter vínculo com
várias empresas (tenants) com portal habilitado. Mesma política de sessão única (`sid`)
do staff. Detalhe completo em
`docs/superpowers/specs/2026-11-13-auth-staff-cliente-design.md`.

## Cliente sem nenhuma empresa

Quem entra antes de a empresa liberar o acesso fica logado só com o token de identidade e cai em `/(auth)/client-tenant-select`, que mostra **Nenhuma empresa por aqui ainda**, **Atualizar** (botão ou puxar a tela) e **Sair desta conta**. Atualizar chama `GET /api/public/portal/auth/companies`: com a lista vazia, o servidor procura de novo os acessos sem dono do e-mail ou celular já provado. Uma empresa só abre direto; várias aparecem para escolher. Ao reabrir o app, a pessoa volta para essa tela sem digitar a senha.
