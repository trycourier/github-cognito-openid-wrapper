const responder = require('./util/responder');
const auth = require('./util/auth');
const controllers = require('../controllers');

module.exports.handler = event => new Promise(resolve => {
  controllers(responder(resolve)).openIdConfiguration(
    auth.getIssuer(
      event.headers.Host,
      event.requestContext
    )
  );
});
