# 《上元灯市》项目短片

[播放成片](lantern-fair-share.mp4) · 40 秒 · 1920 × 1080 · 30 fps · H.264 / AAC 立体声

[![上元灯市，鲤鱼灯特写](cover.jpg)](lantern-fair-share.mp4)

| 时间 | 镜头 |
| --- | --- |
| 0–5 秒 | 镜头绕过鲤鱼灯，焦点留在金鳞和流苏上。 |
| 5–12.5 秒 | 沿摊位滑行，推近蒸笼，摊主夹起一个包子。 |
| 12.5–20 秒 | 思考时，红衣游人俯身递灯，小羊抬头。镜头随她走过石桥。 |
| 20–25 秒 | 檐角的鞭炮随上下文用量接长，压缩时从下往上燃放。 |
| 25–30 秒 | 生成完成。镜头拉远，打铁花映入水中。 |
| 30–37.5 秒 | 在项目的预览输入框上展示过桥、深浅主题切换与结束动画。 |
| 37.5–40 秒 | 回到鲤鱼灯和项目地址。 |

## 制作方法

- [scene.py](scene.py) 调用项目 [art](../art/) 下的 Blender 模型，导出网格和角色的关键姿势。[town.py](town.py) 为短片搭建了对岸街区和塔楼。
- [Direction.swift](Direction.swift) 控制摄影机、对焦和角色动作。[Effects.swift](Effects.swift) 计算蒸汽、天灯、纸屑和火星的轨迹。[Type.swift](Type.swift) 用系统字体排印中文字幕。
- [main.swift](main.swift) 与 [Light.metal](Light.metal) 离屏渲染。静态网格在支持硬件光线追踪的设备上烘焙环境光遮蔽。水面倒影来自镜像几何，后期加入景深与泛光。三次快门内采样合成每一帧 3D 画面。
- [product.mjs](product.mjs) 通过 Playwright 运行 [本地预览页](../preview/index.html) 和实际的插件绘制代码。重新录制时固定为北京时间 2027 年 2 月 6 日 20:00，显示戌时夜市和「新春大吉」牌匾。模型名、输入和用量均为演示数据。录制不连接 Antigravity，不读取会话。切换主题时对同一时刻的深浅两版做渐变擦拭。
- [score.py](score.py) 合成原创器乐曲《桥上月》和环境音。速度为每分钟 96 拍，共 16 小节，输出 48 kHz 双声道 WAV。

## 重新生成

制作环境为支持 Metal 的 Apple Silicon Mac，需安装 Swift 命令行工具、FFmpeg（含 ffprobe 和 libx264）、uv、Node.js 和 Google Chrome。以下命令均从仓库根目录执行。依赖只用于离线制作，运行插件无需安装这些工具。

```sh
npm install --prefix film/out/tools --no-save playwright@1.62.1
export NODE_PATH="$PWD/film/out/tools/node_modules"
bash film/render.sh
```

首次运行时 uv 会准备 Python 3.11 和 bpy 4.5.3，以及配乐脚本声明的 Python 科学计算环境。已经可通过 Node.js 加载 Playwright 时，可以跳过前两行。中间文件放在 `film/out/`，完整流程会生成高清母版 `lantern-fair.mp4`、封面 `cover.jpg` 和保留原始音轨的分享版 `lantern-fair-share.mp4`。项目首页使用封面和分享版。

修改镜头、字幕或着色器后，可以复用已有网格、配乐和输入框序列。

```sh
bash film/render.sh frames 39 421 520 722 804 997 1101
bash film/render.sh movie
```

单帧输出为 `film/out/frame-XXXX.png`，编号从 0 到 1199。修改模型、配乐或预览页后，分别重新执行对应的导出命令，再合成视频。

```sh
uv run --no-project --python 3.11 --with bpy==4.5.3 python -B film/scene.py
uv run film/score.py
node film/product.mjs
bash film/render.sh movie
```
