# 别他妈用大模型逆向我的马赛克了

> Stop Demosaicing My Shit, LLM

真马赛克，假文案。对外分享需要打码的内容时，这个工具不会暴露原文，而是**生成一段同字数、同段落数的假文案，再对它做真实像素化打码**。大模型或逆向算法费劲「解密」出来的，只会是你预设的离谱内容。

在线站点：<https://ziuchen.github.io/stop-demosaicing-my-shit-llm/>

## 为什么有效

- **真马赛克、假文案**：输出的像素块是对假文案本身做块平均的结果，而不是「把原文打码后再叠一层假象」。视觉模型读图、像素逆向、块内统计相关性检查，得到的都只会是假文案。
- **原文只用于计数**：原文只参与字素个数（`Intl.Segmenter`）和段落数的统计，绝不会进入 canvas 渲染管线。
- **无元数据**：导出只走 `canvas.toBlob('image/png')`，文件名随机，不含 EXIF / 文本 chunk。
- **纯客户端**：静态站点，不发起任何上传或分析请求；除界面语言偏好外不写 localStorage。

## 功能

- **文字生成打码图**：输入原文 → 选择/自定义假文案 → 调节背景色（含透明）、文字色、字号、马赛克块大小、换行宽度、导出倍率 → 下载或复制 PNG。
- **截图区域替换**：导入/粘贴/拖入一张截图 → 拖拽框选文字区域（可移动、拖四角缩放）→ 自动吸收选区背景色并自动适配字号 → 导出替换后的整张截图。
- **假文案语料**：中文 / English / 日本語 多套预设（疯狂星期四、下次一定、打工人发疯、离谱假消息、日常废话等），按任意字数自动补齐，支持自定义文案并一键适配原文字数。
- **易用性**：移动端响应式布局、`prefers-color-scheme` 深色模式（跟随系统，无手动开关）、vue-i18n 三语界面（简体中文 / English / 日本語）。

## 开发

需要 Node.js >= 22.18 与 pnpm 12。

```bash
pnpm install
pnpm dev        # 本地开发 http://localhost:5173
pnpm test       # 单元测试
pnpm build      # 生产构建（输出 apps/website/dist）
pnpm exec vp check
```

部署：推送到 `main` 后，GitHub Actions（`.github/workflows/deploy.yml`）会执行检查、测试、构建并发布到 GitHub Pages。

## 目录

```text
apps/website/
  src/core/        # 纯 TS 核心：字素计数、布局换行、假文案生成、块平均马赛克、颜色工具、canvas 渲染
  src/core/__tests__/
  src/components/  # TextMode / ImageMode / DecoyPanel 与 shadcn-vue UI
  src/i18n/        # zh-CN / en / ja 文案与 locale 解析
  src/composables/ # 导出（下载 / 复制）封装
```

## 声明

只用于保护自己的内容不被大模型逆向读取。语料是玩梗与虚构内容，请勿用于编造可能造成实际伤害的信息。
