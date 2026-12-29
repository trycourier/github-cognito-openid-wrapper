const responder = require('./util/responder');
const controllers = require('../controllers');
const cognitoStates = require('../states');

module.exports.handler = event => new Promise(resolve => {
  const {
    client_id,
    scope,
    state,
    response_type
  } = event.queryStringParameters;

  controllers(responder(resolve)).authorize(
    client_id,
    scope,
    state,
    response_type,
    cognitoStates
  );
});
