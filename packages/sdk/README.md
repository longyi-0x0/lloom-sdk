# @lonyi/lloom-sdk

lloom 的统一开发入口，提供 ESM、CommonJS 和 TypeScript 声明。[开发和示例](https://github.com/longyi-0x0/lloom-sdk)

- 工程配置和视口解析由 `@lonyi/lloom-project` 提供。
- `EditorSession` 提供选区、局部编辑、撤销重做和源码变更通知。
- `ToolRegistry` 和 `toolDefinitions` 提供工具注册与调用。
- `core`、`scene`、`drawing` 和 `svg` 命名空间提供语言、绘制与渲染 API。
- 浏览器宿主可从 `@lonyi/lloom-sdk/canvas` 接入 Canvas 2D 渲染器。
