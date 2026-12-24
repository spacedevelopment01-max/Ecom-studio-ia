const fs = require("./fs.cts"); module.exports = Object.assign({}, fs.promises, { default: fs.promises, constants: fs.constants, __esModule: true });
