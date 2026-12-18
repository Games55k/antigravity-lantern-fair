<div align="center">

<img src="assets/logo.svg" alt="上元灯市 Logo" width="76" height="76" />

# 上元灯市 · Antigravity Lantern Fair

**把一条会呼吸的元宵灯街，点亮在 Antigravity 输入框上。**

[![Version](https://img.shields.io/badge/Version-0.1.3-c2410c?style=flat-square)](package.json)
[![Architecture](https://img.shields.io/badge/Antigravity-Plugin%20%2B%20Sidecar-b45309?style=flat-square)](#快速开始)
[![Dependencies](https://img.shields.io/badge/Dependencies-Zero-339933?style=flat-square)](#安全与边界)
[![Theme](https://img.shields.io/badge/Theme-Dark%20%26%20Light-7c3aed?style=flat-square)](#深浅色适配)
[![License](https://img.shields.io/badge/License-MIT-2563eb?style=flat-square)](LICENSE)

<br />

<a href="https://cdn.jsdelivr.net/gh/Games55k/antigravity-lantern-fair@main/film/lantern-fair-share.mp4">
  <img src="film/cover.jpg" alt="鲤鱼灯特写，点击播放《上元灯市》3D 宣传片" width="100%" />
</a>

**[▶ 播放《上元灯市》](https://cdn.jsdelivr.net/gh/Games55k/antigravity-lantern-fair@main/film/lantern-fair-share.mp4)** · 40 秒 · 原创配乐《桥上月》 · [MP4 文件](film/lantern-fair-share.mp4)

</div>

---

## ✨ 特色

- **微缩灯市街景** — 沿输入框上沿展开牌楼（按北京时间倒数至丁未春节，当天起转为新春贺词）、花灯摊、包子铺、糖葫芦车、花摊、鲤鱼灯石板街、红梅小羊、石桥与茶楼，随窗口宽度自适应排布。
- **随状态演绎的夜市故事** — 闲时游人逛摊、蒸笼冒热气、小羊低头轻嗅；**思考时**红衣游人提灯穿街过桥，摊主举灯、小羊凑近看灯、行人拱手让路，推开茶楼格扇入内；**完成时**绽放打铁花，高缓存命中时宫灯短暂提亮。
- **檐角鞭炮上下文指示** — 茶楼檐角垂挂红纸鞭炮，每消耗 `5%` 上下文接长一枚（最多 20 枚），高占用时流苏泛起暖光，上下文压缩时自下而上逐节燃放；右侧空间不足时自动隐藏。
- **无侵入避让与轻量化渲染** — 不改变输入框原有尺寸与控件交互，鼠标点击完全穿透；消息文字或弹窗靠近上沿时自动柔和淡出，长文本覆盖时框内夜景自动淡化。预渲染光晕精灵、静态街景缓存与按需 DOM 检测，打字和空闲零重排负担，支持系统「减少动态效果」。
- **白天暖纸主题与侧栏设置面板** — 白天模式默认启用柔和宣纸分级暖色背景（侧栏 `#f4ead7`、主区 `#fbf4e6`、卡片 `#fffaf0`），与暖调输入框自然衔接且保留内置浏览器透明打洞区；内置 Antigravity 辅助面板（Sidecar Web UI），可一键开关暖色背景与全部视觉效果并秒级热生效。
- **标准 Plugin + Sidecar，卸载无残留** — 零第三方依赖、完全离线内联；安装后进入 Antigravity 插件面板直接可见、可开关；禁用或卸载时由守护进程清理 + 页面端心跳租约自毁双重兜底，秒级恢复原生界面。

---

## 🌓 深浅色适配

自动跟随 Antigravity 宿主深浅色主题切换，保留原生工具栏与按钮可读性；白天模式默认开启全窗口柔和宣纸暖色背景，可在侧栏「上元灯市」设置面板随时开关。

<p align="center">
  <img src="docs/preview-dark.gif" alt="上元灯市深色模式动态预览" width="100%" />
  <img src="docs/preview-light.gif" alt="上元灯市浅色模式动态预览" width="100%" />
</p>

---

## 🚀 快速开始

> 零第三方依赖，**无需 `npm install`**。需要 **Node.js >= 22.13**（macOS / Linux 下 `install.sh` 会自动兜底使用 Antigravity 内置的 `agy-node`）。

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

安装完成后，源码目录可随时删掉；后续既可以在 Antigravity 的 **Plugins / Customizations** 面板里直接禁用或卸载，也可以在任意位置执行：

```sh
sh ~/.gemini/config/plugins/antigravity-lantern-fair/install.sh --uninstall
```

> 仅需临时试用或前台调试时，也可在仓库目录直接运行 `npm run inject`（单次注入）、`npm start`（前台守护）或 `npm run remove`（移除当前注入）。

### 👀 本地浏览器预览

无需连接 Antigravity，可先在浏览器里切换「原生 / 灯市」、体验深浅色与白天暖纸背景开关、模拟思考、打铁花与上下文压缩燃放：

```sh
npm run preview
```

打开 <http://127.0.0.1:4277/> 即可体验。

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

用户配置持久化在 `~/.gemini/antigravity/sidecar_data/antigravity-lantern-fair/config.json`（本地开发也可放在仓库根目录 `config.json`）。手动编辑同样会在下一轮询自动热生效：

| 配置项 | 默认值 | 说明 |
| --- | :---: | --- |
| `enabled` | `true` | 启用或暂停皮肤 |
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
- **运行时数据目录（锁文件、日志与用户配置）**：`~/.gemini/antigravity/sidecar_data/antigravity-lantern-fair/`

### 状态与压缩判定

- **思考与完成状态**：仅监听当前输入框内的停止生成控件，不串扰其他面板。
- **压缩检测**：同一已知会话中，上下文用量下降 ≥ 15 个百分点且在 350ms 间隔内读数稳定时触发鞭炮燃放动画；切换会话、模型、数据来源或上下文容量时直接更新长度。

### 运行测试与插件校验

```sh
npm test                                    # 运行打包、卫生门禁、隔离数据库及卸载/心跳/锁生命周期测试
agy plugin validate --strict .              # 校验 Antigravity Plugin + Sidecar 清单
node test/browser.mjs                       # 可选：需本机已安装 Playwright 与 Chrome，运行端到端集成测试
```

### 重新渲染上沿 3D 贴图

`art/` 目录包含完整的 Blender Cycles 程序化建模脚本，修改模型后可在项目根目录重新渲染透明 WebP 图集：

```sh
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/market.py --samples 40 --blend upper-market.blend
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/lane.py
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B art/stalls.py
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
