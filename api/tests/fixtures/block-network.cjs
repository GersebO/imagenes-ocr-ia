// Preload that makes any outbound connection fail. Worker threads inherit it through execArgv.
const net = require("node:net");
const dns = require("node:dns");
const { isMainThread } = require("node:worker_threads");

const blocked = () => {
  throw new Error("NETWORK_BLOCKED");
};

net.Socket.prototype.connect = blocked;
dns.lookup = blocked;
dns.promises.lookup = blocked;
globalThis.fetch = blocked;

if (!isMainThread) process.stderr.write("NETWORK_BLOCK_ACTIVE_IN_WORKER\n");
