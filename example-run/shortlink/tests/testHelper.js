// @ts-check
const { createApp } = require('../src/app');

/** ephemeralポートで起動(固定ポート禁止) */
function startServer() {
  return new Promise((resolve) => {
    const server = createApp();
    server.listen(0, '127.0.0.1', () => {
      const { port } = /** @type {{port:number}} */ (server.address());
      resolve({ baseUrl: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(() => r(undefined))) });
    });
  });
}
module.exports = { startServer };
