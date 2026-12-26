# @lonyi/lloom-sdk

lloom 的统一开发入口，提供 ESM、CommonJS 和 TypeScript 声明。[开发和示例](https://github.com/longyi-0x0/lloom-sdk)

- 工程配置和视口解析由 `@lonyi/lloom-project` 提供。
- `EditorSession` 提供选区、局部编辑、撤销重做和源码变更通知。
- `ToolRegistry` 和 `toolDefinitions` 提供工具注册与调用。
- `core`、`scene`、`drawing` 和 `svg` 命名空间提供语言、绘制与渲染 API。
- `openProject` 从 JSON 文本读取工程配置并提供视口解析选项。用 `createEditor` 建立编辑会话，用 `render` 将会话中的文档渲染为 SVG。

各能力也可以从子路径导入。

| 子路径 | 能力 |
| --- | --- |
| `@lonyi/lloom-sdk/lang` | 语言解析和文档模型 |
| `@lonyi/lloom-sdk/scene` | 场景编译 |
| `@lonyi/lloom-sdk/drawing` | 绘制指令编译、验证与编解码 |
| `@lonyi/lloom-sdk/svg` | SVG 渲染 |
| `@lonyi/lloom-sdk/canvas` | Canvas 2D 渲染 |
| `@lonyi/lloom-sdk/editor` | 编辑会话 |
| `@lonyi/lloom-sdk/project` | 工程配置 |
| `@lonyi/lloom-sdk/tools` | 工具注册 |
