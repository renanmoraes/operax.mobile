import { forgetLastUser, loadLastUser, saveLastUser } from '../lastUser';

describe('lastUser', () => {
  it('guarda o perfil por lado e apaga só o lado que saiu', async () => {
    await saveLastUser('staff', { kind: 'staff', id: 'u1', name: 'Ana', email: 'a@x.com', permissions: ['*'] });
    await saveLastUser('client', { kind: 'client', id: 'c1', name: 'Bia', active_tenant_id: 't1', memberships: [] });
    expect((await loadLastUser('staff'))?.id).toBe('u1');
    await forgetLastUser('staff');
    expect(await loadLastUser('staff')).toBeNull();
    expect((await loadLastUser('client'))?.id).toBe('c1');
  });

  it('não guarda perfil do outro lado', async () => {
    await forgetLastUser('staff');
    await saveLastUser('staff', { kind: 'client', id: 'c1', name: 'Bia', active_tenant_id: null, memberships: [] });
    expect(await loadLastUser('staff')).toBeNull();
  });
});
