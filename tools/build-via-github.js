'use strict';
/* 一键云编译出真原生 IPA（无 Mac）
   用法：
     1) 把 GitHub Personal Access Token 写进同目录的 ../.github-token（一行，勿提交），
        或设置环境变量 GITHUB_TOKEN。需要 classic PAT 的 repo + workflow 权限。
     2) node tools/build-via-github.js [--repo LenoMusic-iOS]
   流程：创建/复用公开仓库 → 推送本目录 → 触发 workflow_dispatch → 轮询运行 → 下载 artifact → 解出 IPA。
*/
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const OUTDIR = path.join(ROOT, '..');            // 工作区根，IPA 放这里
const API = 'https://api.github.com';
const WF = 'build-unsigned-ipa.yml';

function arg(name, dft) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : dft;
}
function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  const f = path.join(ROOT, '.github-token');
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8').trim().split(/\r?\n/)[0].trim();
  return '';
}
const TOKEN = token();
if (!TOKEN) {
  console.error('缺少 GitHub Token。请把 PAT 写入 ' + path.join(ROOT, '.github-token') + '（一行），或设置环境变量 GITHUB_TOKEN。');
  console.error('PAT 需为 classic token，勾选 repo 与 workflow；该文件已在 .gitignore 中排除。');
  process.exit(2);
}

const H = {
  'Authorization': 'Bearer ' + TOKEN,
  'Accept': 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'LenoMusic-build-script'
};
async function api(method, p, body, raw) {
  const r = await fetch(API + p, { method, headers: H, body: body ? JSON.stringify(body) : undefined, redirect: 'follow' });
  if (raw) return r;
  const txt = await r.text();
  let d = null; try { d = txt ? JSON.parse(txt) : null; } catch (e) { /* ignore */ }
  if (!r.ok) throw new Error(method + ' ' + p + ' -> ' + r.status + ' ' + (d && d.message ? d.message : txt.slice(0, 300)));
  return d;
}
function git(args, opts) {
  return execFileSync('git', args, Object.assign({ cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }, opts || {}));
}
function gitQuiet(args) { try { return git(args); } catch (e) { return String(e.stderr || e.message); } }
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const repo = arg('repo', 'LenoMusic-iOS');
  const me = await api('GET', '/user');
  const owner = me.login;
  console.log('GitHub 账号: ' + owner);

  // 1. 创建或复用公开仓库
  let created = false;
  try {
    await api('POST', '/user/repos', { name: repo, private: false, description: 'LenoMusic iOS self-use build (unsigned IPA)', has_issues: false, has_projects: false, has_wiki: false });
    created = true; console.log('已创建公开仓库: ' + owner + '/' + repo);
  } catch (e) {
    if (String(e.message).indexOf('422') >= 0 || String(e.message).indexOf('already exists') >= 0) console.log('复用已有仓库: ' + owner + '/' + repo);
    else throw e;
  }
  let info;
  for (let i = 0; i < 10; i++) {
    try { info = await api('GET', '/repos/' + owner + '/' + repo); break; } catch (e) { await sleep(1000); }
  }
  if (!info) throw new Error('仓库尚未就绪');
  const branch = info.default_branch || 'main';

  // 2. 本地提交并推送（token 只出现在本次命令行，不写进 .git/config）
  if (!fs.existsSync(path.join(ROOT, '.git'))) git(['init', '-b', branch]);
  gitQuiet(['config', 'user.email', owner + '@users.noreply.github.com']);
  gitQuiet(['config', 'user.name', owner]);
  git(['add', '-A']);
  const st = git(['status', '--porcelain']);
  if (st.trim()) git(['commit', '-m', 'LenoMusic iOS unsigned IPA build']);
  else console.log('本地无新改动，跳过提交');
  const pushUrl = 'https://x-access-token:' + encodeURIComponent(TOKEN) + '@github.com/' + owner + '/' + repo + '.git';
  const pushOut = git(['push', '-u', pushUrl, 'HEAD:refs/heads/' + branch]);
  console.log('已推送代码到 ' + branch + (String(pushOut).trim() ? ' (' + String(pushOut).trim().slice(0, 120) + ')' : ''));
  if (created) await sleep(3000); // 等 GitHub 索引新仓库的 workflow

  // 3. 触发 workflow_dispatch
  await api('POST', '/repos/' + owner + '/' + repo + '/actions/workflows/' + WF + '/dispatches', { ref: branch, inputs: { version: '' } });
  console.log('已触发 Build unsigned IPA，等待 macOS runner…');

  // 4. 轮询运行
  const t0 = Date.now() - 5000;
  let run = null;
  const deadline = Date.now() + 20 * 60 * 1000;
  while (Date.now() < deadline) {
    const runs = await api('GET', '/repos/' + owner + '/' + repo + '/actions/runs?event=workflow_dispatch&per_page=5');
    run = (runs.workflow_runs || []).find(r => new Date(r.created_at).getTime() >= t0 && r.name && r.name.indexOf('Build unsigned IPA') >= 0)
      || (runs.workflow_runs || [])[0];
    if (run && run.status === 'completed') break;
    if (run) console.log('  运行中: ' + run.status + ' (' + run.html_url + ')');
    await sleep(12000);
  }
  if (!run || run.status !== 'completed') throw new Error('等待运行超时，可到 ' + (run && run.html_url || 'GitHub Actions 页面') + ' 查看');
  console.log('运行结束: ' + run.conclusion + '  ' + run.html_url);
  if (run.conclusion !== 'success') {
    console.error('编译失败。日志: ' + (run.html_url));
    console.error('编译失败，请打开上面的运行链接复制日志文本发我，我改工作流或 Swift 源码后重跑。');
    process.exitCode = 3; return;
  }

  // 5. 下载 artifact
  const arts = await api('GET', '/repos/' + owner + '/' + repo + '/actions/runs/' + run.id + '/artifacts');
  const art = (arts.artifacts || []).find(a => a.name === 'LenoMusic-unsigned-ipa');
  if (!art) throw new Error('未找到 artifact LenoMusic-unsigned-ipa');
  const r = await api('GET', '/repos/' + owner + '/' + repo + '/actions/artifacts/' + art.id + '/zip', null, true);
  if (!r.ok) throw new Error('下载 artifact 失败: ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  const tmp = path.join(os.tmpdir(), 'lenomusic-artifact-' + art.id + '.zip');
  fs.writeFileSync(tmp, buf);
  console.log('已下载 artifact: ' + (buf.length / 1024).toFixed(0) + ' KB');

  // 6. 解出 IPA
  const dir = path.join(ROOT, 'build', 'unsigned-ipa');
  fs.mkdirSync(dir, { recursive: true });
  try { execFileSync('unzip', ['-o', tmp, '-d', dir], { stdio: 'ignore' }); }
  catch (e) {
    execFileSync('powershell', ['-NoProfile', '-Command', 'Expand-Archive -Force -LiteralPath "' + tmp + '" -DestinationPath "' + dir + '"'], { stdio: 'ignore' });
  }
  const found = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else found.push(p); } })(dir);
  const ipa = found.find(p => p.toLowerCase().endsWith('.ipa'));
  if (!ipa) throw new Error('artifact 中没有 .ipa，文件: ' + found.join(', '));
  const dest = path.join(OUTDIR, 'LenoMusic-unsigned.ipa');
  fs.copyFileSync(ipa, dest);
  const sha = found.find(p => p.endsWith('.sha256'));
  if (sha) fs.copyFileSync(sha, dest + '.sha256');
  const hash = crypto.createHash('sha256').update(fs.readFileSync(dest)).digest('hex');
  console.log('\n=== 出包成功 ===');
  console.log('IPA:     ' + dest + '  (' + (fs.statSync(dest).size / 1024).toFixed(0) + ' KB)');
  console.log('SHA-256: ' + hash);
  console.log('下一步: 用 Windows 版 Sideloadly 拖入此 IPA、填免费 Apple ID 签名安装（见 README 路径 A）。');
})().catch(e => { console.error('失败: ' + (e && e.message || e)); process.exitCode = 1; });
