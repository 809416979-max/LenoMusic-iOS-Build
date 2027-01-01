# LenoMusic iOS 自用版（第一阶段原型）

把安卓版 LenoMusic 搬到 iOS 26.6.1 自用的最小可运行工程。**前端 3500 行原封不动复用**，取链核心从 Java 翻译到 JS，Swift 只做壳。

## 这是什么 / 不是什么

- 是：可用云端 macOS 编译出**未签名 IPA**，再在 Windows 上用自己的免费 Apple ID 签名装进 iPhone；也能在 Windows 上跑一个本地服务，手机 Safari 直接打开使用（零签名零编译）。
- 不是：已签好名、开箱即装的 IPA。本机是 Windows，**没有 Xcode**；iOS 的编译必须在 macOS 环境完成，这里把这一步交给 GitHub 免费 macOS runner（见下）。
- 第一阶段未迁移：下载到本地、本地文件分享、酷我歌词（二进制 zlib）、网易 weapi 加密搜索/官方取链。这些 action 会明确报错或返回空，不会让 App 崩溃。

## 架构

| 层 | 内容 | 来源 |
|---|---|---|
| 前端 UI | `index.html` / `style.css` / `app.js` | 安卓版原文件，零改动 |
| 适配层 | `bridge-adapter.js`（WKUserScript 注入） | `LenoNative.call` → `webkit.messageHandlers.lenomusic`；提供通用 HTTP 桥 |
| 取链核心 | `lenocore.js`（WKUserScript 注入） | 由 `core/*.java` 翻译：四平台搜索/取链竞速/歌词/榜单 + 24h 榜单缓存 |
| Swift 壳 | `AppDelegate.swift` / `LenoBridge.swift` / `PlayerManager.swift` / `LenoHttp.swift` | WKWebView、action 分发、AVPlayer 预加载原子切换、URLSession、偏好/分享 |

关键点：JS 核心的所有网络请求经 `LenoHttp`（原生 URLSession）发出，绕开 WKWebView 的 CORS；AVPlayer 用独立实例预加载确认 `readyToPlay` 后才提交，与安卓 v1.0.18 的「不能播放保持当前歌曲播放」行为一致。

## 路径 A：没有 Mac，云编译 + Windows 自签（推荐，得到真原生 App）

原理：编译需要 macOS，签名只需要 Apple ID。**GitHub Actions 的 macOS 标准 runner 对公开仓库免费**，用它产出「未签名的 arm64 IPA」（无证书、无描述文件、无需付费账号），再由 Windows 版 Sideloadly 用你的免费 Apple ID 重签并安装。签名有效期 7 天，Sideloadly 的后台守护进程会自动刷新。

### A1. 云端出包（约 5~10 分钟，一次配置长期可用）

**方式一：一键脚本（推荐，Windows 本机执行）**

1. GitHub → Settings → Developer settings → Personal access tokens → **Tokens (classic)** → Generate new token，勾选 `repo` 与 `workflow`，生成后复制。
2. 把 token 存成一行文本 `lenomusic-ios/.github-token`（已在 `.gitignore` 排除，切勿提交、切勿贴进聊天窗口）。
3. 在本目录执行 `node tools/build-via-github.js`。脚本会自动：创建/复用公开仓库 `LenoMusic-iOS` → 推送本目录代码 → 触发 `workflow_dispatch` → 轮询 macOS runner → 下载 artifact → 解出 `../LenoMusic-unsigned.ipa` 并打印 SHA-256。之后每次改代码重跑同一条命令即可（加 `--repo 其它名字` 可换仓库名）。
4. 若运行变红，把 Actions 运行页的日志文本发我，我改工作流或 Swift 源码后重跑。

**方式二：手动网页上传**

1. 注册/登录 GitHub，新建**公开**仓库（例如 `LenoMusic-iOS`），把本目录 `lenomusic-ios` 里的**全部内容作为仓库根目录**上传（网页端 Add file → Upload files 即可，包含 `.github` 隐藏目录；或用 `git push`）。
2. 打开仓库 **Actions → Build unsigned IPA (no Mac / no Apple account) → Run workflow**（版本号留空即可）。首次需把 workflow 推到默认分支后才会出现在列表里。
3. 等运行变绿，在该次运行页底部 **Artifacts** 下载 `LenoMusic-unsigned-ipa`，解压得到 `LenoMusic-unsigned.ipa` 和 `.sha256`。
4. 校验（可选）：`unzip -l LenoMusic-unsigned.ipa` 顶层应为 `Payload/LenoMusic.app/`，且**不含** `_CodeSignature` 与 `embedded.mobileprovision`。

工作流细节：`.github/workflows/build-unsigned-ipa.yml`，`macos-15` + `brew install xcodegen` + `xcodegen generate`，`xcodebuild -sdk iphoneos CODE_SIGNING_ALLOWED=NO`，把 `Payload/*.app` 打成 IPA 并上传。改了 Swift/前端后推一次代码即自动重新出包。

### A2. Windows 侧签名安装

1. Windows 上装 **网页版（非 Microsoft Store 版）iTunes 与 iCloud**（Sideloadly 官网有直链；若装了商店版先卸载），再装 [Sideloadly](https://sideloadly.io/) Windows 版（v0.71+ 支持 iOS 26/27）。
2. 数据线连 iPhone → 解锁 → 点「信任此电脑」。手机打开 **设置 → 隐私与安全性 → 开发者模式**，开启并重启。
3. 打开 Sideloadly，把 `LenoMusic-unsigned.ipa` 拖进去，填自己的 Apple ID（**建议用一个备用小号**），Start，按提示输入验证码，等 `Done`。
4. 手机 **设置 → 通用 → VPN 与设备管理 → 信任该开发者**，桌面出现 LenoMusic 即可用。
5. 7 天到期：勾选 Sideloadly 的自动刷新（守护进程），并按官网说明开 Wi-Fi 侧载（iTunes 里勾「通过 Wi-Fi 与此设备同步」），此后电脑与手机同网即自动重签，数据不丢。免费 Apple ID 最多同时 3 个侧载 App、每周约 10 个新 App ID。

> 只安装自己编译出来的包：重签会替换掉原签名，**签名不能证明包的来源**。

### A3. 你的 iOS 26.6.1 的额外选项：TrollStore 永久签

云编译出的**未签名 IPA 正好是 TrollStore 能直接导入的格式**，装好后永久有效、不需要 Apple ID、不用 7 天重签。前提是手机上已装好第三方 fork「TrollStore27」（26.6.1 是它点名支持的 iOS 26 构建），把 ipa 分享到 TrollStore 即可。风险照旧：非官方 fork、无对应 CoreTrust CVE、升级系统不可逆，动手前完整备份、别点系统更新。建议先用 A2 跑顺，再考虑这条。

## 路径 B：完全不装 App，Windows 本机服务 + 手机 Safari（今天就能听）

见同级目录 `lenomusic-web/`：零依赖 Node 服务，复用同一份前端与 `lenocore.js`，播放用 HTML5 `<audio>`。电脑运行 `node server.js`，手机同 WiFi 打开 `http://<电脑IP>:8787`，Safari「添加到主屏幕」即可。不需要 GitHub、Apple ID、签名、Xcode，也没有 7 天重签；代价是电脑要开着、下载/本地分享暂不支持、后台播放受 Safari 策略限制。

## 路径 C：有 Mac 时（最省事，留作参考）

1. 装 Xcode、`brew install xcodegen`；把整个 `lenomusic-ios` 目录拷到 Mac，在目录里执行：
   ```bash
   xcodegen generate
   open LenoMusic.xcodeproj
   ```
2. Xcode 里选中 `LenoMusic` target → **Signing & Capabilities** → Team 选自己的 Apple ID（个人免费账号即可，Automatic 签名）。若报 bundle id 冲突，把 `PRODUCT_BUNDLE_IDENTIFIER` 改成自己的，如 `com.<你的名字>.lenomusic`。
3. iPhone 用数据线连接，选真机为运行目标，点 ▶ Run。首次在手机上：**设置 → 通用 → VPN 与设备管理 → 信任该开发者**。免费账号签名有效期 7 天，到期再 Run 一次即可（数据不丢）。

### 关于 iOS 26.6.1 的巨魔（TrollStore）

26.6.1（构建号 23G82 / 23G83，先在「设置 → 通用 → 关于本机」核对）恰好是第三方 fork「TrollStore27」点名支持的 iOS 26 构建，可免 7 天重签，详见路径 A3。它不是 opa334 官方项目、未合并主仓库、无对应 CoreTrust CVE 记录，属于风险自担的玩法；动手前完整备份，并且**别点系统更新**（升级不可逆，26.7.x / 27.x 都回不来）。

## 已验证 / 待真机验证

- 本机已跑：`tools/test_core.js` 21 项全过（MD5、酷我/酷狗解析、取链竞速回落 mobileInfo、全失败报错、榜单四平台并发 + 24h TTL + 失败保留旧缓存、QQ 歌词 base64、dispatch 异常分支）；`tools/test_e2e.js` 13 项全过；前端 9-16 号回归套件 287 项全过（适配层不改变前端行为）；JS 语法检查、Swift 括号配平静态检查通过。
- 无 Mac 交付补充：`.github/workflows/build-unsigned-ipa.yml`（GitHub 免费 macOS runner + XcodeGen + `CODE_SIGNING_ALLOWED=NO` + 打 IPA + 校验 + 上传 artifact）与一键脚本 `tools/build-via-github.js`（建仓库→推送→触发→轮询→下载 IPA）已就绪，本目录已 `git init` 并首次提交；**云端编译尚未实跑，只差一个 GitHub PAT**（见 A1 方式一）。同级 `../lenomusic-web/` 网页版已在本机跑通 29 项服务链路测试 + 11 项 Edge 端到端测试 + 截图目检。
- 本机**无法**验证：Swift 编译（无 Xcode，第一次由云端 runner 编译，日志报错发我改）、AVPlayer 真机预加载与 `readyToPlay` 时序、真机取链接口连通性（各平台接口随时可能变）、WKWebView `loadFileURL` + folder reference 的资源定位。

## 第二阶段待补清单

1. 下载到本地文件 + `downloads` 进度面板 + 本地播放（`content://` 换成 `file://`）。
2. 本地文件分享（UIActivityViewController + 文件 URL）。
3. 网易 weapi 加密（AES-CBC + RSA 无填充），恢复官方搜索与官方取链；Swift 侧补一个 `crypto` action 用 CommonCrypto。
4. 酷我歌词二进制解压（zlib，Swift 侧解压后回传文本）。
5. 榜单可播性探测目前只对酷狗 TOP500 做了（JS 层 10 并发 / 8 秒预算的 mobileInfo 筛选）；其它平台靠 AVPlayer 预加载兜底。
