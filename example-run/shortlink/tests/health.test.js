// @ts-check
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./testHelper');

test('walking skeleton: GET /health は {status: ok} を返す', async () => {
  const { baseUrl, close } = await startServer();
  try {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok' });
  } finally { await close(); }
});

test('walking skeleton: 未知ルートは404', async () => {
  const { baseUrl, close } = await startServer();
  try {
    const res = await fetch(`${baseUrl}/nope`);
    assert.equal(res.status, 404);
  } finally { await close(); }
});
