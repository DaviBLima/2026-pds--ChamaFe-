const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const arquivo = path.join(__dirname, '../src/auth/seguranca.ts');
const js = ts.transpileModule(fs.readFileSync(arquivo,'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;
const mod = { exports:{} };
vm.runInNewContext(js, { module:mod, exports:mod.exports, require, Buffer, process, console }, { filename:arquivo });
const s = mod.exports;
(async () => {
  const h1 = await s.gerarHashSenha('umaSenhaDeTesteMuitoLonga!');
  const h2 = await s.gerarHashSenha('umaSenhaDeTesteMuitoLonga!');
  assert.notEqual(h1,h2);
  assert.equal(await s.conferirSenha('umaSenhaDeTesteMuitoLonga!',h1),true);
  assert.equal(await s.conferirSenha('senha errada',h1),false);
  assert.equal(await s.senhaCorretaOuFicticia('senha errada',null),false);
  const t = s.criarToken();
  assert.equal(t.length,43);
  assert.match(s.resumirToken(t),/^[a-f0-9]{64}$/);
  assert.equal(s.extrairCookie(`outro=1; chamafe_sid=${t}; mais=2`),t);
  assert.equal(s.extrairCookie('chamafe_sid=invalido'),null);
  assert.equal(s.emailNormalizado('  TESTE@EXEMPLO.com '),'teste@exemplo.com');
  assert.throws(() => s.validarSenhaNova('curta'));
  console.log('Testes de hash, sessão, cookie e validação: OK');
})().catch((e)=>{console.error(e);process.exitCode=1});
