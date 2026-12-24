const m = require("next/dist/compiled/browserify-zlib"); module.exports = Object.assign({}, m, m.default ?? {}, { default: m.default ?? m, __esModule: true });
