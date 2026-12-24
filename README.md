# ∞ 圣诞 · 无垠星海圣诞树

一条不间断的圣诞粒子长镜头：**星海 → 跳动的心 → Merry Christmas 花环 → 花环散落 + 下雪 → 三维粒子圣诞树生长 → 烟花 + 打字机祝福**。
纯前端、零后端、打开网页即播放；支持鼠标 / 触屏 / 摄像头手势三种交互。

> ## ⚠️ 本项目为二次开发（Secondary Development）
>
> **本项目的三维粒子圣诞树部分并非原创，来自他人的开源作品：**
>
> - 原作者：GitHub [@mulunmu](https://github.com/mulunmu)
> - 原作仓库：[mulunmu/noel-christmas-tree](https://github.com/mulunmu/noel-christmas-tree)
> - 原作在线效果：<https://mulunmu.github.io/noel-christmas-tree/>
> - 原作简介：**NOEL 雪夜粒子圣诞树** —— 约 11.5 万粒子构成的 3D 圣诞树（针叶 / 彩灯 / 金链 / 挂饰光球 / 浮尘 / 三层飘雪 / 起伏雪地），支持 AI 手势。技术栈 React 18 + Vite 5 + Three.js + MediaPipe。
>
> 本仓库中的 `demo-tree/` 目录即该作品的**构建产物**，几乎原样使用。原作作者未在仓库中声明开源许可证，因此：
> **本项目仅供学习、交流与个人欣赏使用；如需商用或二次分发，请先联系原作者获得授权。**
> 如果你喜欢圣诞树的实现，请优先去给原作点 Star。

---

## 一、我在原作之上做了什么

原作是一个「只有圣诞树」的独立页面。本项目把它当成**第三幕**，在前面接上了一条完整的前置叙事，并在外层加了交互层：

| 部分 | 来源 |
| --- | --- |
| 三维粒子圣诞树（星、树、雪地、暴雪） | **原作**（`demo-tree/`，构建产物） |
| 星海凝聚、心跳爱心、爱心炸开 | 本项目原创（Canvas 2D 粒子） |
| 圣诞花环、灯光点亮、`Merry Christmas` 手写题字 | 本项目原创 |
| 花环散落 → 与三维雪同框 → 树从粒子中生长 | 本项目原创（时序编排 + iframe 通信） |
| 烟花、打字机毛玻璃祝福 | 本项目原创 |
| 左侧代码栏滚动、配色切换、净化、手势控制 | 本项目原创 |

三段画面用 `iframe` 拼成一条镜头：外层 Canvas 2D 负责前两幕，`demo-tree/` 的 WebGL 场景负责第三幕，交接期通过父页往 iframe 下发消息（转速、散开、聚拢、重新生长、配色）来保持连贯。

## 二、交互说明

**鼠标 / 触屏**

- 拖动：变换视角（星海、爱心、花环、圣诞树都是**绕主体环绕**，不是拖动主体本身）
- 滚轮 / 双指捏合：缩放
- 点击圣诞树：粒子短暂散开再聚拢回树形
- 右上角「配色」：流金翡翠 / 粉雪玫瑰 / 冰晶极光，三套到底，圣诞树顶星星颜色随配色变（粉雪玫瑰为红、冰晶极光为紫）
- 左上角「净化」：隐藏所有控件，只留景象

**摄像头手势**（右上角面板开启，MediaPipe 本地推理，画面不出本机）

| 手势 | 效果 |
| --- | --- |
| 🖐 张开手掌 | 粒子散开 |
| ✊ 握拳 | 聚拢成圣诞树 |
| ✌️ 剪刀手 | 换一套配色 |
| 👍 竖大拇指 | 重新生长一遍 |

请求摄像头**不会打断或遮挡**播放，拒绝也不影响观看；手机上默认收起为右上角「✋ 手势」胶囊，点开可展开。

## 三、运行方式

由于用到 `iframe` 与运行时加载的模型文件，**不能直接双击 `index.html` 以 `file://` 打开**，需要一个本地静态服务器：

```bash
# 任选一种，在项目根目录执行
python -m http.server 8137
# 或
npx serve -l 8137
```

然后浏览器访问 `http://127.0.0.1:8137/index.html`。

Windows 下也可以直接双击 `启动.bat`（内部起同一个本地服务并打开浏览器）。

摄像头手势需要浏览器授权；`http://localhost`、`http://127.0.0.1` 与 `https` 均可用。

## 四、目录结构

```
christmas/
├── index.html            入口：画布、代码栏、HUD、资源预取
├── style.css             主样式（含手机 / 平板适配）
├── hand.css              手势面板与净化按钮样式
├── font.css              手写体字体（WreathScript 等）
├── js/
│   ├── galaxy.js         主时间轴：星海 → 爱心 → 花环 → 散落 → 接入树 → 烟花祝福
│   └── hand.js           手势层：MediaPipe 识别、面板、摄像头、净化的开关
├── demo-tree/            ★ 原作「NOEL 雪夜粒子圣诞树」构建产物
│   ├── index.html
│   └── assets/           打包后的 JS / CSS / HDRI 环境光数据
├── mediapipe/            手势模型与 wasm（gesture_recognizer.task 等）
├── assets/
│   ├── sky-demo.png      夜空背景板
│   └── firework.wav      烟花音效
├── 启动.bat              一键起本地服务并打开页面
└── 使用说明.md            面向观看者的简短说明
```

## 五、关于 `demo-tree/` 的本地化改动

为了让原作的树能无缝插进长镜头，对构建产物所在页面（`demo-tree/index.html`）做了最小限度的适配，**没有改动三维场景本身**：

- 屏蔽其内部自行请求摄像头的行为（手势统一由外层 `js/hand.js` 负责，避免二次弹窗）
- 固定像素比，避免高 DPI 屏上重复渲染导致掉帧
- 隐藏原作自带的按钮与调试面板，只保留 canvas
- 补齐 WebGL 首帧底色，消除切入瞬间的黑帧
- 增加 `postMessage` 桥：接收外层下发的转速、散开、聚拢、重新生长、配色指令

## 六、致谢

- 三维粒子圣诞树：[mulunmu/noel-christmas-tree](https://github.com/mulunmu/noel-christmas-tree)（原作者 [@mulunmu](https://github.com/mulunmu)）
- 手势识别：[MediaPipe Hands / Gesture Recognizer](https://developers.google.com/mediapipe)（Google）
- 三维渲染：[Three.js](https://threejs.org/)

## 七、许可

本项目原创部分（前两幕动画、花环、时序编排、手势层、UI）可自由用于学习与非商业用途，转载请保留本 README 的二次开发声明与原作链接。
`demo-tree/` 内为他人作品，版权归原作者所有，遵循原作的授权条件。
