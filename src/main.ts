import { Application } from '@pixi/app'
import { InteractionManager } from '@pixi/interaction'
import { extensions } from '@pixi/extensions'
import { Ticker, TickerPlugin } from '@pixi/ticker'
import { Live2DModel } from 'pixi-live2d-display/cubism4'
import { setupZipLoader, loadDefaultModel, replaceModel } from './model/loader'
import { ControlPanel } from './ui/ControlPanel'
import { fitToScreen } from './model/config'

// ---- 一次性初始化 ----
setupZipLoader()
Live2DModel.registerTicker(Ticker)
extensions.add(TickerPlugin, InteractionManager)

let currentKeyHandler: ((e: KeyboardEvent) => void) | null = null

void main()

async function main() {
  const infoEl = document.getElementById('info')!

  // ---- PixiJS Application ----
  const app = new Application({
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: 0x1a1a2e,
    resolution: window.devicePixelRatio || 2,
    autoDensity: true,
  })

  const canvas = app.view as HTMLCanvasElement
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  canvas.style.display = 'block'
  document.getElementById('app')!.appendChild(canvas)

  infoEl.textContent = '⏳ 加载模型中...'

  // ---- 加载默认模型 ----
  let model: Live2DModel
  try {
    model = await loadDefaultModel(app)
    infoEl.textContent = '✨ 模型已就绪'
  } catch (err) {
    console.error('[live2d] error:', err)
    infoEl.textContent = '❌ 加载失败: ' + String(err)
    return
  }

  // ---- 控制面板 ----
  const defaultX = 0
  const defaultY = 0
  const defaultScale = model.scale.x

  const panel = new ControlPanel({
    onPositionChange(x, y) {
      model.x = app.renderer.width / 2 + x
      model.y = app.renderer.height * 0.5 + y
    },
    onScaleChange(s) {
      model.scale.set(s)
    },
    onResetPosition() {
      model.x = app.renderer.width / 2
      model.y = app.renderer.height * 0.5
    },
    onFitToScreen() {
      const s = fitToScreen(app, model)
      panel.setScale(s)
      panel.setPosition(0, 0)
    },
    async onImportFile(file) {
      infoEl.textContent = '⏳ 加载新模型中...'
      try {
        model = await replaceModel(app, file)
        const s = model.scale.x
        panel.setScale(s)
        panel.setPosition(0, 0)
        panel.setModelName(model.internalModel.settings.name)
        syncPanelMotions(model, panel)
        setupKeyboard(model, infoEl)
        infoEl.textContent = '✨ 新模型已就绪'
      } catch (err) {
        console.error('[live2d] import error:', err)
        infoEl.textContent = '❌ 导入失败: ' + String(err)
      }
    },
  })

  panel.setPosition(defaultX, defaultY)
  panel.setScale(defaultScale)
  panel.setModelName(model.internalModel.settings.name)
  panel.showMotionExpressionInfo(getMotionEntries(model), getExpressionNames(model))
  document.body.appendChild(panel.element)

  // ---- 键盘控制 ----
  setupKeyboard(model, infoEl)
  syncPanelMotions(model, panel)

  // ---- 滚轮缩放 ----
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.05 : 0.05
    const newScale = Math.max(0.1, Math.min(3.0, model.scale.x + delta))
    model.scale.set(newScale)
    panel.setScale(newScale)
  }, { passive: false })

  // ---- 全窗口拖放导入 ----
  window.addEventListener('dragover', (e) => e.preventDefault())
  window.addEventListener('drop', async (e) => {
    e.preventDefault()
    const file = e.dataTransfer?.files?.[0]
    if (file && file.name.endsWith('.zip')) {
      infoEl.textContent = '⏳ 加载新模型中...'
      try {
        model = await replaceModel(app, file)
        const s = model.scale.x
        panel.setScale(s)
        panel.setPosition(0, 0)
        panel.setModelName(model.internalModel.settings.name)
        syncPanelMotions(model, panel)
        setupKeyboard(model, infoEl)
        infoEl.textContent = '✨ 新模型已就绪'
      } catch (err) {
        console.error('[live2d] import error:', err)
        infoEl.textContent = '❌ 导入失败: ' + String(err)
      }
    }
  })

  // ---- 响应式 ----
  window.addEventListener('resize', () => {
    app.renderer.resize(window.innerWidth, window.innerHeight)
  })
}

// ---- 辅助函数 ----

function getMotionEntries(model: Live2DModel): string[] {
  const mgr = (model as any).internalModel?.motionManager
  if (!mgr?.definitions) return []
  const entries: string[] = []
  for (const group of Object.keys(mgr.definitions)) {
    if (group.toLowerCase() === 'idle') continue
    const defs = mgr.definitions[group] ?? []
    if (defs.length === 1) {
      entries.push(group)
    } else {
      defs.forEach((_: any, i: number) => entries.push(`${group}[${i}]`))
    }
  }
  return entries
}

function getExpressionNames(model: Live2DModel): string[] {
  const exprMgr = (model as any).internalModel?.motionManager?.expressionManager
  if (!exprMgr?.definitions) return []
  return exprMgr.definitions.map((d: any) => d.Name)
}

function syncPanelMotions(model: Live2DModel, panel: ControlPanel) {
  panel.showMotionExpressionInfo(getMotionEntries(model), getExpressionNames(model))
}

function setupKeyboard(model: Live2DModel, infoEl: HTMLElement) {
  // 移除旧监听器，防止重复绑定
  if (currentKeyHandler) {
    window.removeEventListener('keydown', currentKeyHandler)
    currentKeyHandler = null
  }

  const mgr = (model as any).internalModel?.motionManager
  if (!mgr?.definitions) return

  const motionList: { group: string; index?: number }[] = []
  for (const group of Object.keys(mgr.definitions)) {
    if (group.toLowerCase() === 'idle') continue
    const defs = mgr.definitions[group] ?? []
    if (defs.length === 1) {
      motionList.push({ group })
    } else {
      defs.forEach((_: any, i: number) => motionList.push({ group, index: i }))
    }
  }

  const exprMgr = mgr.expressionManager
  const exprList: string[] = exprMgr
    ? exprMgr.definitions.map((d: any) => d.Name)
    : []

  const handler = (e: KeyboardEvent) => {
    // 忽略输入框/文本域/可编辑元素中的按键
    const target = e.target as HTMLElement
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      (target as any).isContentEditable
    ) {
      return
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return

    // 1-9 → motions
    if (e.key >= '1' && e.key <= '9') {
      const idx = Number(e.key) - 1
      if (idx < motionList.length) {
        const { group, index } = motionList[idx]
        model.motion(group, index)
        infoEl.textContent = `🎬 动作: ${group}${index !== undefined ? `[${index}]` : ''}`
      }
      return
    }

    // Q-P → expressions
    const exprIdx = 'qwertyuiop'.indexOf(e.key.toLowerCase())
    if (exprIdx >= 0 && exprIdx < exprList.length) {
      model.expression(exprList[exprIdx])
      infoEl.textContent = `😊 表情: ${exprList[exprIdx]}`
      return
    }

    // 0 → 重置
    if (e.key === '0') {
      mgr.stopAllMotions()
      exprMgr?.resetExpression()
      infoEl.textContent = '🔄 已重置'
      return
    }
  }

  currentKeyHandler = handler
  window.addEventListener('keydown', handler)
}
