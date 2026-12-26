# lloom-sdk

lloom 的开发者 SDK。宿主可用它读取 `lloom.design.json`、将视口尺寸传给语言运行环境、管理可撤销的编辑会话、渲染画面，以及注册协议无关的工具。

| 包 | 职责 |
| --- | --- |
| [`@lonyi/lloom-sdk`](packages/sdk/) | 统一入口，提供工程、编辑和工具 API，以及 Core、Scene、Drawing、SVG 命名空间及 Canvas 入口 |
| [`@lonyi/lloom-project`](packages/project/) | Platform、Surface、Viewport、页面流程和画板尺寸解析 |
| [`@lonyi/lloom-editor`](packages/editor/) | 编辑会话、选区、局部补丁和撤销重做 |
| [`@lonyi/lloom-tools`](packages/tools/) | 工具名称、JSON Schema、注册和分发 |

SDK 通过 npm 依赖接入 [lloom-lang](https://github.com/longyi-0x0/lloom-lang) 的解析器和场景编译器，以及 [lloom-engine](https://github.com/longyi-0x0/lloom-engine) 的绘制协议和渲染器。各依赖版本见 [SDK 包清单](packages/sdk/package.json)，可在单独克隆的仓库内开发。

## 用法

以下代码可在构建后的仓库根目录用 `node --input-type=module` 运行。

```js
import { createEditor, openProject, render } from "@lonyi/lloom-sdk";

const { documentOptions } = openProject(JSON.stringify({
  name: "Demo",
  platforms: { Web: { surface: { width: 320, height: 200 } } },
}));
const source = `
@page("Home")
@viewport("Web")
region Home { layer Main { rect card (12, 12, 80, 40) } }
`;
const session = createEditor(source, {
  onChange(next) { console.log(next); },
  documentOptions,
});
const { document } = session.resolveDocument();
console.log(render(document).markup);
```

只用其中一项能力时，可从 `@lonyi/lloom-sdk/lang`、`/scene`、`/drawing`、`/svg`、`/canvas`、`/editor`、`/project` 或 `/tools` 导入。只需安装某项能力的应用可直接依赖相应的底层 npm 包。

Node.js 宿主可用 `@lonyi/lloom-project/node` 的 `findProjectConfig` 从设计文件路径向上查找工程配置。编辑会话通过 `onChange` 将变更交给宿主保存。

## 开发

使用 Node.js 22+ 和 pnpm 10。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run typecheck
pnpm run test:pack
```

`test:pack` 将四个包打包并在临时项目中安装，验证 ESM 和 CommonJS 导入以及从工程配置到 SVG 的流程。

## 源码与许可证

编辑会话和工具契约分别来自 [原仓 editor](https://github.com/longyi-0x0/lloom/tree/f43c13b1549ea2258d3e807ff6643689e841f0c1/packages/editor) 和 [原仓 tools](https://github.com/longyi-0x0/lloom/tree/f43c13b1549ea2258d3e807ff6643689e841f0c1/packages/tools)。工程模型及文件查找来自同一提交的 [design-project.cjs](https://github.com/longyi-0x0/lloom/blob/f43c13b1549ea2258d3e807ff6643689e841f0c1/apps/design-project.cjs) 与 [design-project-file.mjs](https://github.com/longyi-0x0/lloom/blob/f43c13b1549ea2258d3e807ff6643689e841f0c1/apps/design-project-file.mjs)。源码沿用 [MIT 许可证](LICENSE)。
