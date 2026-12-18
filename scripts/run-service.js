const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const target = process.argv[2];

function run(cmd, args, cwd, useShell = false) {
  const child = spawn(cmd, args, { cwd, stdio: 'inherit', shell: useShell });
  child.on('error', (err) => {
    console.error(`Gagal menjalankan ${cmd}: ${err.message}`);
    process.exit(1);
  });
  child.on('exit', (code) => process.exit(code ?? 0));
}

if (target === 'backend') {
  const backendDir = path.join(rootDir, 'backend');
  const mvnw = isWin ? 'mvnw.cmd' : './mvnw';
  run(mvnw, ['spring-boot:run'], backendDir, isWin);
} else if (target === 'ai') {
  const aiDir = path.join(rootDir, 'ai', 'api_forecasting');
  const venvRel = isWin ? path.join('.venv', 'Scripts', 'python.exe') : path.join('.venv', 'bin', 'python');
  const candidates = [
    path.join(aiDir, venvRel),
    path.join(rootDir, venvRel),
  ];
  const pythonCmd = candidates.find((p) => fs.existsSync(p)) || (isWin ? 'python' : 'python3');
  const extraArgs = process.argv.slice(3);
  const args = ['-m', 'uvicorn', 'app.main:app', '--reload', '--port', '8000', ...extraArgs];
  run(pythonCmd, args, aiDir, false);
} else {
  console.error('Penggunaan: node scripts/run-service.js <backend|ai>');
  process.exit(1);
}
