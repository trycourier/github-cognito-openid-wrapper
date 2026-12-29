const responder = require('./util/responder');
const controllers = require('../controllers');

module.exports.handler = () => new Promise(resolve => {
  controllers(responder(resolve)).jwks();
});
