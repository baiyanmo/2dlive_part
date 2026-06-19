# Live2D Viewer

基于 PixiJS + pixi-live2d-display 的 Live2D Cubism4 模型浏览器。

## 技术栈

- PixiJS 6 (`pixi.js@^6.5`)
- pixi-live2d-display 0.4 (`cubism4`)
- JSZip 3（读取 zip 内文件列表并手动构造 Cubism4ModelSettings）
- Vite 5 + TypeScript 5
- 纯 DOM/CSS 控制面板（无框架）

## 项目结构

```
src/
├── main.ts              # 入口：PixiJS Application、全局事件（键盘/滚轮/拖放/响应式）
├── model/
│   ├── loader.ts        # ZipLoader 配置、默认模型加载、替换模型、URI 编码 middleware
│   ├── config.ts        # 缩放常量（SCALE_MIN/MAX/STEP）、fitToScreen
│   └── pointer.ts       # 自定义 pointer 处理（拖拽/点击/tap/视线追踪）
├── ui/
│   ├── ControlPanel.ts  # 控制面板 DOM 构建与事件绑定
│   └── controlPanel.css # 控制面板样式（fixed 定位，右下角）
├── models/              # .zip 模型文件（waifu-flat、water-bear 等）
└── env.d.ts             # Vite + .zip 模块声明
```

## 关键架构

### 模型加载流程
1. `setupZipLoader()` 一次性配置 `ZipLoader`（用 JSZip 替代默认 fetch reader）
2. 对「非标准」zip（无 `.model3.json`）手动构造 `Cubism4ModelSettings`：从 zip 文件列表中提取 moc/textures/motions/expressions/physics/pose
3. 每个 motion 文件 → 独立 group + idle 汇总组
4. 注册 URI 编码 middleware（在 FileLoader 之前）
5. `loadDefaultModel()` → fetch `/src/models/waifu-flat.zip` → `loadModelFromFile()`

### 交互
- `pointer.ts`：在 stage 上监听 pointer 事件，实现拖拽（>5px 阈值）和点击（body hit area → 随机 motion、其他 → tap）
- 视线追踪：`model.focus(x, y, true)` 在每次 pointermove 调用
- 键盘 1-9 → motion、Q-P → 表情、0 → 重置
- 滚轮缩放，拖放 .zip 文件替换模型

### 控制面板
- `ControlPanel` 通过回调模式与外部通信（`PanelCallbacks` 接口）
- 外部通过 `setPosition/setScale/setModelName/showMotionExpressionInfo` 同步状态
- 位置/缩放/导入/键盘绑定四个 section

## 命令

```bash
npm run dev      # Vite 开发服务器
npm run build    # tsc && vite build
npm run preview  # 预览构建产物
```

## 注意事项

- Live2D Cubism Core 通过 CDN 加载（index.html 中 script 标签）
- vite.config.ts 将 `.zip` 设为 assetsInclude，忽略 `airi/` 目录的 watch
- 模型缩放范围 0.1 ~ 3.0，步进 0.05
- `airi/` 目录是另一个独立项目（AIRI monorepo），已从 vite watch 中排除，可安全删除
