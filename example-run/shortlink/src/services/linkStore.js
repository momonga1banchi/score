// @ts-check
const crypto = require('node:crypto');

/** S1仕様(docs/specs/S1-create-link.md): インメモリ保持。再起動で消える。 */
const MAX_URL_LENGTH = 2048;
const CODE_PATTERN = /^[a-z0-9]{6}$/;

/** @type {Map<string, string>} code -> url */
const links = new Map();

/** 衝突しない6文字コード([a-z0-9])を生成する */
function generateCode() {
  for (;;) {
    const code = crypto.randomBytes(4).readUInt32BE(0).toString(36).padStart(7, '0').slice(-6);
    if (CODE_PATTERN.test(code) && !links.has(code)) return code;
  }
}

/**
 * URLを検証して登録する。
 * @param {unknown} url
 * @returns {{ code: string }} 登録されたcode
 * @throws {TypeError} 検証エラー(メッセージは外部応答に使える安全な文言のみ)
 */
function createLink(url) {
  if (typeof url !== 'string' || url.length === 0) throw new TypeError('url is required');
  if (url.length > MAX_URL_LENGTH) throw new TypeError(`url must be ${MAX_URL_LENGTH} characters or fewer`);
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new TypeError('url must be a valid absolute URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new TypeError('url scheme must be http or https');
  }
  const code = generateCode();
  links.set(code, url);
  return { code };
}

/**
 * @param {string} code
 * @returns {string | undefined}
 */
function getLink(code) {
  return links.get(code);
}

module.exports = { createLink, getLink, MAX_URL_LENGTH };
