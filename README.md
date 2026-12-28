<div align="center">

<img src="assets/logo.svg" alt="上元灯市 Logo" width="76" height="76" />

# 上元灯市 · Antigravity Lantern Fair

**Antigravity 输入框上的四季与十二时辰。晨雾初起，黄昏掌灯，夜深为你留一盏灯。**

[![Version](https://img.shields.io/badge/Version-0.2.1-c2410c?style=flat-square)](package.json)
[![Architecture](https://img.shields.io/badge/Antigravity-Plugin%20%2B%20Sidecar-b45309?style=flat-square)](#快速开始)
[![Runtime dependencies](https://img.shields.io/badge/Runtime%20dependencies-Zero-339933?style=flat-square)](#安全与边界)
[![Theme](https://img.shields.io/badge/Theme-Dark%20%26%20Light-7c3aed?style=flat-square)](#深浅色适配)
[![License](https://img.shields.io/badge/License-MIT-2563eb?style=flat-square)](LICENSE)

<br />

<a href="https://cdn.jsdelivr.net/gh/Games55k/antigravity-lantern-fair@main/film/lantern-fair-share.mp4">
  <img src="film/cover.jpg" alt="鲤鱼灯特写，点击播放《上元灯市》3D 宣传片" width="100%" />
</a>

**[▶ 播放《上元灯市》](https://cdn.jsdelivr.net/gh/Games55k/antigravity-lantern-fair@main/film/lantern-fair-share.mp4)** · 40 秒 · 原创配乐《桥上月》 · [MP4 文件](film/lantern-fair-share.mp4)

**[🏮 在线体验上元灯市](https://games55k.github.io/antigravity-lantern-fair/)** · 无需安装 · [春雨初市](https://games55k.github.io/antigravity-lantern-fair/?scene=spring&weather=rain&hour=mao) · [夏夜流萤](https://games55k.github.io/antigravity-lantern-fair/?scene=summer&weather=clear&hour=xu) · [金风掌灯](https://games55k.github.io/antigravity-lantern-fair/?scene=autumn&weather=clear&hour=you) · [冬夜听雪](https://games55k.github.io/antigravity-lantern-fair/?scene=winter&weather=snow&hour=xu)

</div>

---

## ✨ 特色

- **四季上元** — 春雨过桥，夏夜流萤，秋风落叶，冬夜听雪。季节、时辰和天气都能单独切换，默认跟随本地日期和时间。
- **灯市十二时辰** — 街景默认跟随本地时间。包子铺、糖葫芦车和花摊全天都在，随窗口宽度调整摊位数量。傍晚日落西山，灯笼从牌楼一路亮到石桥。深夜游人放慢脚步，蒸笼仍冒着热气。
- **提灯过桥** — 生成时，红衣游人提灯穿街，摊主举灯、小羊凑近，行人拱手让路。生成结束时绽放打铁花，深夜改为提亮茶楼门灯。高缓存命中时宫灯短暂提亮。
- **檐角鞭炮上下文指示** — 茶楼檐角垂挂红纸鞭炮，每消耗 `5%` 上下文接长一枚（最多 20 枚），高占用时流苏泛起暖光，上下文压缩时自下而上逐节燃放；右侧空间不足时自动隐藏。
- **无侵入避让与轻量化渲染** — 不改变输入框原有尺寸与控件交互，鼠标点击完全穿透；消息文字或弹窗靠近上沿时自动柔和淡出，长文本覆盖时框内夜景自动淡化。预渲染光晕精灵、静态街景缓存与按需 DOM 检测，打字和空闲零重排负担，支持系统「减少动态效果」。
- **白天暖纸主题与侧栏设置面板** — 白天模式默认启用柔和宣纸分级暖色背景（侧栏 `#f4ead7`、主区 `#fbf4e6`、卡片 `#fffaf0`），与暖调输入框自然衔接且保留内置浏览器透明打洞区；内置 Antigravity 辅助面板（Sidecar Web UI），可一键开关暖色背景与全部视觉效果并秒级热生效。
- **标准 Plugin + Sidecar，卸载无残留** — 运行时无需安装第三方包，全部素材离线内联；安装后进入 Antigravity 插件面板直接可见、可开关；禁用或卸载时由守护进程清理 + 页面端心跳租约自毁双重兜底，秒级恢复原生界面。

---

## 🏮 灯市十二时辰

在侧栏「上元灯市 → 灯市十二时辰」里，点击时辰即可固定街景。打开「跟随本地时间」恢复自动变化。切换时辰不会重置正在过桥的提灯人。深浅色仍跟随 Antigravity，可以在深色主题里看日出，也可以用暖纸背景赏月。

| 时辰 | 本地时间 | 街景 |
| --- | --- | --- |
| 卯、辰 | 05:00–09:00 | 朝阳穿过薄雾，包子铺蒸汽渐浓，早起的游人沿街逛摊。 |
| 巳、午、未、申 | 09:00–17:00 | 游人穿梭，摊主忙着招呼客人，远山从青蓝转为暖金。 |
| 酉、戌 | 17:00–21:00 | 落日沉入山间，街灯依次点亮，夜市最热闹。 |
| 亥 | 21:00–23:00 | 游人渐少，摊主动作放缓，檐下仍有暖光。 |
| 子、丑、寅 | 23:00–05:00 | 月色、星光和晨曦依次出现，街灯常亮，提灯人经过时沿途的灯笼更亮。 |

**深夜留灯**（灯市时间 22:00–次日 05:00）期间，提灯人的第一趟旅程从茶楼开始。生成停止后，茶楼门灯会提亮，直到你再次输入、发送、切换会话或天亮。手动取消不会提亮门灯。留灯独立于打铁花开关，只提示生成已经停止，不代表任务成功。

自动模式按分钟更新光照，牌楼保留按北京时间计算的丁未春节倒计时和新春贺词。手动选择时辰时，灯市采用该时辰的中点（如酉时为 18:00）。手动选择季节或时辰都能看到相应题字。

## 四季上元

![春雨初市、夏夜流萤、金风掌灯与冬夜听雪，图中标注了预览所选的时辰和天气](docs/four-seasons.png)

在侧栏「上元灯市 → 四季上元」选择季节，在「灯市十二时辰」选择时辰。单独固定其中一项，另一项仍可自动变化。切换时，提灯人会继续原来的旅程。选「原版」可保留十二时辰，暂时隐藏季节与天气效果。

| 本地月份 | 适合观赏的时辰 | 街景 |
| --- | --- | --- |
| 春 · 3–5 月 | 卯时 06:00 | 桃花落在石桥边，细雨中有人撑伞，提篮人从花摊捎走一枝桃花。 |
| 夏 · 6–8 月 | 戌时 20:00 | 桥畔垂柳，水面浮荷。白天行人摇扇，入夜后萤火虫绕着小羊飞。 |
| 秋 · 9–11 月 | 酉时 18:00 | 枫叶飘落，栗子炉冒着热气。牌楼旁有一盏兔子灯。 |
| 冬 · 12–2 月 | 戌时 20:00 | 屋檐和棚顶积了雪，小孩围上红围巾，茶楼门口的铜壶冒着热气。 |

「自然」天气由本地日期、季节和时辰离线生成，无需定位或联网。也可以固定晴天、薄雾、细雨或小雪。天气控制空中的雨雪，冬天屋顶的积雪会一直保留。「季节动效」单独控制落花、流萤和落叶等细节。系统开启「减少动态效果」后，画面保持静止。

季节设为「自动」时，按北京时间在元宵、端午、七夕和中秋加入兔子灯、龙舟、桥上双星等节日细节。时辰也设为自动时，牌楼会换上节日题字。

## 🌓 深浅色适配

自动跟随 Antigravity 宿主深浅色主题切换，保留原生工具栏与按钮可读性；白天模式默认开启全窗口柔和宣纸暖色背景，可在侧栏「上元灯市」设置面板随时开关。

<p align="center">
  <img src="docs/preview-dark.gif" alt="上元灯市深色模式动态预览" width="100%" />
  <img src="docs/preview-light.gif" alt="上元灯市浅色模式动态预览" width="100%" />
</p>

---

## 🚀 快速开始

> 需要 **Node.js 24.12.0 或更高版本**。安装、运行和预览均**无需 `npm install`**。macOS / Linux 上，`install.sh` 会先检查系统 Node.js，再尝试符合相同版本要求的 Antigravity 内置 `agy-node`。

### ⚡ 终端一键安装（推荐）

需要 Antigravity 已开启 CDP 调试端口（默认自动读取 `DevToolsActivePort`，也可通过 `AG_CDP_PORT` 指定）。直接打开系统终端运行：

**macOS / Linux**

```sh
# 远程一键安装（无需提前 clone）
curl -fsSL https://raw.githubusercontent.com/Games55k/antigravity-lantern-fair/main/install.sh | sh

# 或先 clone 查看源码再安装
git clone https://github.com/Games55k/antigravity-lantern-fair.git
cd antigravity-lantern-fair
sh ./install.sh                            # 安装至 ~/.gemini/config/plugins/antigravity-lantern-fair 并立即生效
sh ./install.sh --status                   # 查看插件、CDP 端口、守护进程与遥测状态
sh ./install.sh --uninstall                # 彻底卸载插件并恢复原生输入框
sh ./install.sh --uninstall --purge-data   # 卸载并一并清除日志与用户配置
```

**Windows (PowerShell)**

```powershell
git clone https://github.com/Games55k/antigravity-lantern-fair.git
cd antigravity-lantern-fair
npm run install:plugin                     # 安装为 Antigravity Plugin + Sidecar 并立即生效
npm run status                             # 查看运行状态
npm run uninstall:plugin                   # 彻底卸载插件并恢复原生输入框
```

安装器优先复用 Antigravity 托管的灯市进程。若宿主尚未启动插件，安装器会先启动临时进程，待宿主接管后自动退出。运行 `sh ./install.sh --status` 可查看 `daemonRunning`、`daemonPid` 和 `managedByHost`。托管运行时，`webUiPort` 是设置面板端口。

安装完成后，源码目录可随时删掉；后续既可以在 Antigravity 的 **Plugins / Customizations** 面板里直接禁用或卸载，也可以在任意位置执行：

```sh
sh ~/.gemini/config/plugins/antigravity-lantern-fair/install.sh --uninstall
```

> 仅需临时试用或前台调试时，也可在仓库目录直接运行 `npm run inject`（单次注入）、`npm start`（前台守护）或 `npm run remove`（移除当前注入）。

### 👀 在线体验与本地浏览器预览

无需安装或连接 Antigravity，直接打开 **[在线体验页](https://games55k.github.io/antigravity-lantern-fair/)** 即可切换四季、天气、十二时辰、深浅色与白天暖纸背景，也可模拟思考、打铁花与上下文压缩燃放，并点击「复制链接」分享当前景致。

在本地源码目录也可以直接启动同样的预览页：

```sh
npm run preview
```

打开 <http://127.0.0.1:4277/>，点击「四季巡游」每 4 秒换季，或点「时辰巡游」每 3.6 秒切换一个时辰。也可点选时辰或用左右方向键切换。试试选「子」，依次点「模拟思考」「模拟完成」，再在输入框打字，观察茶楼门灯。预览选择不会改写插件配置。

### 🤖 使用 AI Agent 辅助安装

仓库内置了面向 AI Agent 的安装指南 [docs/AGENT_INSTALL.md](docs/AGENT_INSTALL.md)，可交给 **Claude Code / Codex / Cursor** 等外部终端 Agent 自动完成检查、安装与验证：

```text
请参考 https://github.com/Games55k/antigravity-lantern-fair 的 docs/AGENT_INSTALL.md，帮我安装并启用上元灯市插件，完成后确认运行状态。
```

> **提示**：Antigravity 内置 Agent 出于宿主安全策略，通常会拒绝连接并注入自身运行的宿主进程；如果你是在 Antigravity 里直接提问，建议先让它帮忙审查代码，再自己把上方的一行安装命令粘贴到系统终端执行。

---

## ⚙️ 配置项与设置面板

推荐直接在 Antigravity 右侧辅助面板的 **`+` 菜单 →「上元灯市」** 中打开插件内置设置页，实时开关各项效果并即时热同步到所有窗口（不中断动画）。

<p align="center">
  <img src="docs/settings-panel.png" alt="上元灯市插件内置设置面板（白天暖纸与夜间模式）" width="100%" />
</p>

设置面板和命令行默认共用 `~/.gemini/antigravity/plugin_data/antigravity-lantern-fair/config.json`。若这个文件尚不存在，插件会读取 `~/.gemini/antigravity/sidecar_data/antigravity-lantern-fair/config.json` 中的旧配置。首次在面板保存后，新文件生效，旧文件保留。两份文件同时存在时，以 `plugin_data` 中的配置为准。

本地开发也可将 `config.json` 放在仓库根目录。手动编辑后，插件会在下次轮询时应用更改。

| 配置项 | 默认值 | 说明 |
| --- | :---: | --- |
| `enabled` | `true` | 启用或暂停皮肤 |
| `marketScene` | `"auto"` | 跟随本地日期，或选择 `spring`、`summer`、`autumn`、`winter`、`classic`（原版） |
| `marketWeather` | `"auto"` | 自然天气，或选择 `clear`（晴天）、`mist`（薄雾）、`rain`（细雨）、`snow`（小雪） |
| `seasonEffects` | `true` | 季节动效，独立于天气 |
| `marketHour` | `"auto"` | 跟随本地时间，也可按子至亥依次固定为 `zi`、`chou`、`yin`、`mao`、`chen`、`si`、`wu`、`wei`、`shen`、`you`、`xu`、`hai` |
| `lightWarmBackground` | `true` | 白天模式下将整个窗口切换为柔和宣纸暖色背景（夜间模式与内置浏览器不受影响） |
| `sparksEnabled` | `true` | 火星、天灯及鞭炮燃放时的红纸金星 |
| `fireworksEnabled` | `true` | 生成完成打铁花与上下文压缩燃放效果 |
| `contextMeterEnabled` | `true` | 茶楼檐角鞭炮（右侧空间不足或有控件时自动隐藏） |
| `cacheGlowEnabled` | `true` | 高缓存命中（≥ 70%）时灯市宫灯短暂增亮 |
| `targetFps` | `30` | Canvas 动画帧率上限（`15`–`120`） |
| `pollIntervalMs` | `2000` | 守护进程轮询间隔（毫秒，`800`–`15000`） |

---

## 🔒 安全与边界

- **纯视觉皮肤**：零 MCP Server、零 `hooks.json`、零 `rules/`，不注入任何提示词或 Agent 工具。
- **不修改宿主文件**：不改动 Antigravity 应用包（`app.asar`）、`state.vscdb` 或宿主 `config.json`；本地 CDP 仅允许连接本机回环地址（`127.0.0.1` / `localhost` / `[::1]`）且校验端口一致。
- **严格只读遥测**：上下文优先读取当前输入框内 Dashboard 的 `Context window` 读数；未检测到时，仅以 `{ readOnly: true }` + `PRAGMA query_only = ON` 读取当前会话数据库。
- **进程安全与自动回收**：PID 锁记录进程令牌与命令行校验，避免误杀无关进程；页面端启用心跳租约，守护进程异常退出或被强杀后仍会自动恢复原生界面。

> [!NOTE]
> **非官方社区项目说明**：本项目为独立开源的纯前端视觉美化插件，与 Google / Antigravity 官方无关。它**不接触任何账号凭证或 OAuth Token，不拦截、代理或修改任何模型 API 请求，也不改写宿主安装文件**；但因 Antigravity 尚未开放原生输入框主题 API，皮肤需借助本机回环 CDP 注入样式，请根据个人环境与 [Antigravity 服务条款](https://antigravity.google/terms) 自行评估使用。

---

<details>
<summary><strong>🛠️ 开发、测试与离线重渲染说明</strong></summary>

### 文件与数据路径

- **插件安装目录（只读）**：`~/.gemini/config/plugins/antigravity-lantern-fair/`
- 进程锁、用户配置及临时进程的 `daemon.log` 位于 `~/.gemini/antigravity/plugin_data/antigravity-lantern-fair/`。
- Antigravity 托管进程的日志位于 `~/.gemini/antigravity/sidecar_data/antigravity-lantern-fair/daemon/logs/sidecar.log`。

### 状态与压缩判定

- **思考与完成状态**：仅监听当前输入框内的停止生成控件，不串扰其他面板。
- **压缩检测**：同一已知会话中，上下文用量下降 ≥ 15 个百分点且在 350ms 间隔内读数稳定时触发鞭炮燃放动画；切换会话、模型、数据来源或上下文容量时直接更新长度。

### TypeScript 开发与验证

Node.js 直接执行 `.ts` 入口，只使用可擦除的类型语法。守护进程、安装器、遥测和面板服务都不需要运行时转译器。原有 npm 命令保持不变。直接调用源码的脚本请将 `.mjs` 扩展名改为 `.ts`。从旧版升级时安装器能识别旧守护进程，已有的 `config.json` 可继续使用。

配置和通信类型集中在 [src/shared](src/shared)。浏览器端由 esbuild 生成三个独立脚本，仓库随附构建产物以支持离线安装。修改下表中的源码或它们依赖的共享模块后，请执行 `npm run build` 并同步提交生成的文件。

| 用途 | TypeScript 入口 | 浏览器加载的文件 |
| --- | --- | --- |
| 输入框皮肤 | [src/runtime/lantern-composer.ts](src/runtime/lantern-composer.ts) | `src/runtime/lantern-composer.js` |
| 设置面板 | [sidecars/daemon/panel.ts](sidecars/daemon/panel.ts) | `sidecars/daemon/panel.js` |
| 预览控件 | [preview/preview.ts](preview/preview.ts) | `preview/preview.js` |

```sh
npm test                          # 无需安装开发依赖，检查插件、资源、数据库与生命周期
npm ci                            # 按锁文件安装开发依赖
npm run build                     # 生成浏览器脚本
npm run build:site                # 导出可独立部署的静态预览站点到 dist/site
npm run check                     # 严格类型检查、构建产物一致性检查和 npm test
npm run test:browser              # 用本机 Google Chrome 测试渲染、控制面板和 CDP 全流程
agy plugin validate --strict .    # 校验 Antigravity Plugin + Sidecar 清单
```

浏览器集成测试会创建临时 Chrome 配置、插件副本和会话数据库，仅连接测试进程自己的本机端口。

`npm run typecheck` 分别检查 Node.js、浏览器和测试/录制工具。`npm run build:check` 只检查产物是否与源码一致，不改写文件。CDP 注入时仍会把样式、图集和渲染器内联成一段可离线执行的 JavaScript。

### 重新渲染上沿 3D 贴图

`art/` 目录包含完整的 Blender Cycles 程序化建模脚本，修改模型后可在项目根目录重新渲染透明 WebP 图集：

```sh
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/market.py --samples 40 --blend upper-market.blend
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/lane.py
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/stalls.py
for season in spring summer autumn winter; do
  uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/market.py --scene "$season"
  uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/stalls.py --scene "$season"
done
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/season_props.py
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/shoppers.py --winter
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/vendors.py --blend stallkeepers.blend
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/shoppers.py
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/walkers.py --blend lantern-walkers.blend
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/neighbors.py --blend neighbors.blend
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/ram_poses.py
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/garland.py --blend eaves-garland.blend
```

</details>

---

## 📄 License

[MIT](LICENSE)
