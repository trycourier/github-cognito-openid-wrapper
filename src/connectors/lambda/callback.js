const responder = require('./util/responder');
const controllers = require('../controllers');
const cognitoStates = require('../states');

module.exports.handler = event => new Promise(resolve => {
  const query = event.queryStringParameters || {};
  controllers(responder(resolve)).callback(query, cognitoStates);
});
