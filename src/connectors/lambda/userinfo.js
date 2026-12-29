const responder = require('./util/responder');
const auth = require('./util/auth');
const controllers = require('../controllers');

module.exports.handler = event => new Promise(resolve => {
  controllers(responder(resolve)).userinfo(auth.getBearerToken(event));
});
