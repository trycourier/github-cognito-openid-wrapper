const http = require('http');
const { randomBytes } = require('crypto');
const { Writable } = require('stream');

const RUNS = 25;
const random = () => randomBytes(20).toString('hex');
const chance = () => randomBytes(1)[0] % 2 === 0;

// Real handlers at the most detailed log level, against a fake GitHub, with new random credentials on every run.
describe('sign-in handlers', () => {
  const clientSecret = random();
  const originalEnv = { ...process.env };
  let github;
  let reply;
  let logged;
  let handlers;

  beforeAll(async () => {
    github = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      req.on('end', () => res.end(JSON.stringify(reply(req.url)))).resume();
    });
    await new Promise(resolve => github.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${github.address().port}`;
    Object.assign(process.env, {
      LOG_LEVEL: 'debug',
      GITHUB_API_URL: url,
      GITHUB_LOGIN_URL: url,
      GITHUB_CLIENT_ID: 'client-id',
      GITHUB_CLIENT_SECRET: clientSecret
    });
    jest.resetModules();
    /* eslint-disable global-require */
    const winston = require('winston');
    const logger = require('../logger');
    logger.clear().add(
      new winston.transports.Stream({
        stream: new Writable({
          write: (chunk, encoding, done) => {
            logged += chunk;
            done();
          }
        }),
        format: winston.format.combine(
          winston.format.splat(),
          winston.format.json()
        )
      })
    );
    handlers = {
      token: require('./token').handler,
      userinfo: require('./userinfo').handler
    };
    /* eslint-enable global-require */
  });

  afterAll(async () => {
    process.env = originalEnv;
    await new Promise(resolve => github.close(resolve));
  });

  it('never log credentials or personal data', async () => {
    logged = '';
    const sensitive = [clientSecret];
    const statuses = new Set();

    for (let run = 0; run < RUNS; run += 1) {
      const [code, state, token, email, name] = Array.from({ length: 5 }, random);
      sensitive.push(code, state, token, email, name);
      const fails = chance();
      const hasCode = chance();
      reply = path => {
        if (fails) return { error: 'refused', error_description: 'refused' };
        if (path === '/user') return { id: run, name, updated_at: '2026-01-01' };
        if (path === '/user/emails') return [{ email, primary: true }];
        return { access_token: token, token_type: 'bearer', scope: 'user' };
      };
      const context = {
        requestContext: { stage: 's', path: '/s/x', resourcePath: '/x' }
      };
      const form = { 'Content-Type': 'application/x-www-form-urlencoded' };
      const inHeader = chance();

      /* eslint-disable no-await-in-loop */
      const responses = [
        await handlers.token({
          ...context,
          headers: { ...form, Host: 'host' },
          body: `${hasCode ? `code=${code}&` : ''}state=${state}`
        }),
        await handlers.userinfo({
          ...context,
          headers: inHeader ? { Authorization: `Bearer ${token}` } : {},
          queryStringParameters: inHeader ? null : { access_token: token }
        })
      ];
      /* eslint-enable no-await-in-loop */
      const expected = [fails || !hasCode ? 400 : 200, fails ? 400 : 200];
      responses.forEach(({ statusCode, body }, index) => {
        statuses.add(statusCode);
        expect(statusCode).to.equal(expected[index], body);
      });
    }

    expect(statuses.size).to.equal(2);
    expect(logged).to.contain('response');
    expect(sensitive.filter(value => logged.includes(value))).to.deep.equal([]);
  });
});
