// @ts-check
// S1-create-link の受け入れ条件を固定するテスト(仕様: docs/specs/S1-create-link.md)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./testHelper');

/** @param {string} baseUrl @param {unknown} body */
async function postLinks(baseUrl, body) {
  const res = await fetch(`${baseUrl}/links`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
  return { status: res.status, json: await res.json() };
}

test('AC1: 有効なURLの登録は201で {code, shortUrl} を返し、codeは[a-z0-9]{6}', async () => {
  const { baseUrl, close } = await startServer();
  try {
    const { status, json } = await postLinks(baseUrl, { url: 'https://example.com/very/long?x=1' });
    assert.equal(status, 201);
    assert.match(json.code, /^[a-z0-9]{6}$/);
    assert.equal(json.shortUrl, `/${json.code}`);
  } finally { await close(); }
});

test('AC2: 同じURLを2回登録すると異なるcodeが発行される', async () => {
  const { baseUrl, close } = await startServer();
  try {
    const a = await postLinks(baseUrl, { url: 'https://example.com/same' });
    const b = await postLinks(baseUrl, { url: 'https://example.com/same' });
    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
    assert.notEqual(a.json.code, b.json.code);
  } finally { await close(); }
});

test('AC3: urlが無い/空文字は400と{error}', async () => {
  const { baseUrl, close } = await startServer();
  try {
    for (const body of [{}, { url: '' }]) {
      const { status, json } = await postLinks(baseUrl, body);
      assert.equal(status, 400, `${JSON.stringify(body)} が400にならない`);
      assert.equal(typeof json.error, 'string');
    }
  } finally { await close(); }
});

test('AC4: 非http(s)スキームは400(ftp:, javascript:, data:)', async () => {
  const { baseUrl, close } = await startServer();
  try {
    for (const url of ['ftp://example.com/file', 'javascript:alert(1)', 'data:text/html,x', 'example.com/no-scheme']) {
      const { status } = await postLinks(baseUrl, { url });
      assert.equal(status, 400, `${url} が400にならない`);
    }
  } finally { await close(); }
});

test('AC5: 長さ境界 — 2048文字は201、2049文字は400', async () => {
  const { baseUrl, close } = await startServer();
  try {
    const base = 'https://example.com/';
    const url2048 = base + 'a'.repeat(2048 - base.length);
    const url2049 = base + 'a'.repeat(2049 - base.length);
    assert.equal(url2048.length, 2048);
    assert.equal(url2049.length, 2049);
    assert.equal((await postLinks(baseUrl, { url: url2048 })).status, 201);
    assert.equal((await postLinks(baseUrl, { url: url2049 })).status, 400);
  } finally { await close(); }
});

test('AC6: 不正なJSONボディは400(500を返さない)', async () => {
  const { baseUrl, close } = await startServer();
  try {
    const { status } = await postLinks(baseUrl, '{broken');
    assert.equal(status, 400);
  } finally { await close(); }
});

test('AC7: 登録したリンクはプロセス内に保持される(同一プロセスで参照可能)', async () => {
  const { baseUrl, close } = await startServer();
  try {
    const { json } = await postLinks(baseUrl, { url: 'https://example.com/stored' });
    // S2(リダイレクト)実装前のため、保持の観測はストアモジュール経由で行う
    const { getLink } = require('../src/services/linkStore');
    assert.equal(getLink(json.code), 'https://example.com/stored');
  } finally { await close(); }
});

test('防御(security-baseline): 16KBを超えるボディは400で拒否される', async () => {
  const { baseUrl, close } = await startServer();
  try {
    // URL自体はAC5上限内でも、ボディ全体が16KB(バイト)を超えるケース
    const huge = { url: 'https://example.com/x', padding: 'あ'.repeat(8 * 1024) }; // マルチバイトで約24KB
    const res = await fetch(`${baseUrl}/links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(huge)
    }).catch(() => null);
    // サーバが応答を返してから切断するため、応答が取れた場合は400であること
    if (res !== null) {
      assert.equal(res.status, 400);
    } else {
      assert.ok(true, '接続切断も拒否として許容');
    }
  } finally { await close(); }
});
