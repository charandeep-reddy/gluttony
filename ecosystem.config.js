// pm2 process definition for production. Cluster mode runs one Next.js
// worker per instance, all sharing port 3001 (pm2/Node's cluster module
// load-balances between them) — this is what lets a memory-restart or a
// slow request on one worker not stall all capacity, unlike the single
// fork-mode process this replaced.
//
// First-time switch from the old manual fork-mode process:
//   pm2 delete gluttony
//   pm2 start ecosystem.config.js
// Subsequent deploys (zero-downtime, one worker reloads at a time):
//   pm2 reload ecosystem.config.js --update-env
module.exports = {
  apps: [
    {
      name: "gluttony",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3001",
      cwd: __dirname,
      instances: 2,
      exec_mode: "cluster",
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: "3001",
      },
    },
    // Socket.IO bus for live room voting. Deliberately fork mode with a single
    // instance: Socket.IO needs every request of a connection to hit the same
    // process, and one process means the in-memory room registry is the whole
    // state — no sticky sessions, no Redis adapter. Caddy proxies /socket.io
    // here; :3002 itself stays private because POST /emit can spoof any voter.
    {
      name: "realtime",
      script: "server/realtime.mjs",
      // Next loads .env on its own; a bare node process does not, and the
      // sidecar refuses to start without REALTIME_SECRET.
      node_args: "--env-file=.env",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      max_memory_restart: "256M",
      env: {
        NODE_ENV: "production",
        REALTIME_PORT: "3002",
      },
    },
  ],
};
