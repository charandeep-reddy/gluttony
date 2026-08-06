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
  ],
};
