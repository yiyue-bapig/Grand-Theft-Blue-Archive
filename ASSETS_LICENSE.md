# 资产许可范围

本仓库的 Apache-2.0 适用于项目原创程序代码，包括游戏逻辑、着色器、程序材质生成算法及开发与构建脚本。第三方代码保留其原许可。

## 运行资源

下列内容单独管理。即使被导入 TypeScript、压缩或嵌入单文件 HTML，也不随代码适用 Apache-2.0。

| 内容 | 路径 |
| --- | --- |
| 主角运行模型及学生体型采样数据 | `public/local/spring.bin`、`src/spring-template.ts` |
| 宽屏与标准封面、菜单背景 | `public/art/arrival.webp`、`public/covers/classic.webp`、`src/brand/` |
| 地图图集、预烘焙光照、天空、水面及反射资源 | `public/art/` 中其余图像及二进制数据 |
| 预制几何数据和界面图标 | `src/regions/eastLion.bin`、`src/sideviews/` |
| 声音录音和混音 | `public/sound/`，按逐项许可使用 |

## 使用边界

在项目贡献者有权许可的范围内，随附的项目自制运行资源可用于个人本地构建、运行和测试本项目。此说明不另行授予提取后独立使用、转售、再发布或商业使用这些自制资产的权利。计划向他人分发含有这些资源的版本、制作衍生游戏或作其他用途时，请先确认相应权利，或替换为自己有权使用的资源。

原作形象、名称、标识、设定、封面所含第三方元素和其他权利仍归相应权利人。项目贡献者无法代表原作权利人授权。本文件不限制原有第三方许可、公共领域材料、法律允许的使用或 Apache-2.0 赋予的代码权利。

## 第三方来源

录音授权和加工说明见 [音效清单](public/sound/credits.txt) 及各组 sources.json。环境来源见 [材质清单](public/art/materials.json)。更多信息见 [第三方声明](THIRD_PARTY_NOTICES.md)。
