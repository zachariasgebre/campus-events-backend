const { spawn } = require('node:child_process');
const path = require('node:path');

const nestCli = path.resolve(__dirname, '../node_modules/@nestjs/cli/bin/nest.js');
const child = spawn(process.execPath, [nestCli, 'start', '--watch'], {
  stdio: 'inherit',
  env: { ...process.env, SEED_DEMO_USERS: 'true' },
});

child.on('error', (error) => {
  console.error('Could not start the seeded development server:', error.message);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exitCode = code ?? 1;
});
