// Mock modules unavailable in the Node.js test environment
const Module = require('module');
const original = Module._load;
Module._load = function (request) {
  if (request === 'expo/fetch') {
    return { fetch: async () => ({ ok: true, json: async () => ({}), text: async () => '' }) };
  }
  if (request === '@tanstack/react-query') {
    return {
      QueryClient: class QueryClient { constructor() {} },
      QueryFunction: undefined,
    };
  }
  return original.apply(this, arguments);
};
