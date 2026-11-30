const realFetch = globalThis.fetch;
const accounts = new Map();
globalThis.fetch = async (url, options) => {
  if (String(url) !== 'https://mock.test/backend') return realFetch(url, options);
  const b = JSON.parse(options.body);
  if (b.op === 'health') return Response.json({ ok: true });
  if (b.op === 'register') {
    if (accounts.has(b.username)) return Response.json({ created: false });
    accounts.set(b.username, { password_hash: b.passwordHash, device_hash: b.deviceHash, product: b.product, expires_at: null });
    return Response.json({ created: true });
  }
  if (b.op === 'account') {
    const a = accounts.get(b.username);
    return Response.json({ account: a && a.product === (b.product || 'fivem') ? a : null });
  }
  if (b.op === 'bindDevice') {
    const a = accounts.get(b.username);
    return Response.json({ bound: Boolean(a && a.device_hash === b.deviceHash) });
  }
  if (b.op === 'session') {
    const a = accounts.get(b.username);
    return Response.json(a && a.device_hash === b.deviceHash ? { valid: true, expiresAt: '2030-01-02T03:04:05.000Z' } : { valid: false });
  }
  if (b.op === 'list') return Response.json([{ id: 1, product: 'fivem', label: 'test', username: 'user', device_hash: 'a'.repeat(64), expires_at: null }]);
  if (b.op === 'listResetRequests') return Response.json([]);
  if (b.op === 'deleteProduct') return Response.json({ deleted: b.product === 'freefire' ? 2 : 1 });
  if (b.op === 'deleteAllLicenses') return Response.json({ deleted: 3 });
  if (['setDevice', 'setExpiry', 'clearSpecs', 'resetDevice', 'extend', 'rename', 'revoke', 'unban'].includes(b.op)) return Response.json({ changed: true });
  if (b.op === 'createBatch') return Response.json({ created: b.keys.length });
  return Response.json({ error: 'unsupported' }, { status: 400 });
};



