# 第三方声明

[项目代码的许可证](LICENSE)与[运行资源使用范围](ASSETS_LICENSE.md)分别适用。离线 HTML 已内嵌声明。进入游戏后按 Esc，在「操作」页底部选择「下载离线许可与署名」，无需联网。

## 运行时依赖

| 组件 | 用途 | 许可 |
| --- | --- | --- |
| [Three.js 0.180.0](https://github.com/mrdoob/three.js/tree/r180) | WebGL 渲染、几何与动画 | MIT，全文见下 |
| [Rapier 3D 0.12.0](https://github.com/dimforge/rapier.js) | 碰撞与物理模拟 | Apache-2.0，Copyright 2020 Dimforge EURL。条款全文见 [LICENSE](LICENSE) |

构建所用的 TypeScript、Vite、Sharp、Playwright 及传递依赖见 [锁文件](package-lock.json)。这些开发工具按各自的许可提供。

## 录音与拟音

[音效完整署名](public/sound/credits.txt)记录作者、作品、许可、来源网址、剪辑及混音说明。[索引](public/sound/index.json)中有 220 个运行文件，一段混音可能用到多条素材。项目根据各组 sources.json 生成署名。

以下 17 个运行文件使用了 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 素材。分发时请保留相应署名、许可链接及修改说明。其他录音来源在清单中标为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

| 文件组 | 作者与原始贡献者 |
| --- | --- |
| [cars/skid.ogg](public/sound/cars/sources.json) | audible-edge (Tom Haigh)，qubodup 制作循环 |
| [steps/metal1–4.wav](public/sound/steps/sources.json) | congusbongus，Eelke |
| [steps/tile1–4.wav](public/sound/steps/sources.json) | congusbongus，swuing，ceberation |
| [steps/water1–4.wav](public/sound/steps/sources.json) | congusbongus，EminYILDIRIM，swuing |
| [steps/sand1–4.wav](public/sound/steps/sources.json) | congusbongus，Ali_6868 |

## 场景

实时地表的颜色、遮蔽、法线和粗糙度由[材质生成器](tools/procedural-surfaces.mjs)生成。环境反射和预渲染地图沿用此前烘焙的资源。原场景用过的 [Poly Haven](https://polyhaven.com/license) 素材按 CC0 1.0 提供，作者、单项来源和原始文件校验信息见[材质来源清单](public/art/materials.json)。

## Three.js

```text
The MIT License

Copyright © 2010-2025 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
