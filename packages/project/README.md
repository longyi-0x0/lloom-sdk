# @lonyi/lloom-project

读取和验证 `lloom.design.json`、解析 Platform / Surface / Viewport，并为 lloom Core 提供省略尺寸的页面画板大小。[设计工程格式](https://github.com/longyi-0x0/lloom/blob/f43c13b1549ea2258d3e807ff6643689e841f0c1/docs/design-project.md)

```ts
import { projectSizeResolver, readDesignProject } from "@lonyi/lloom-project";

const config = readDesignProject(configText);
const documentOptions = { resolveRegionSize: projectSizeResolver(config.platforms) };
```

- `readDesignProject(text)` 校验 JSON 和工程结构，展开窗口与设备预设，返回 `DesignProject`。
- `projectViewport(region, platforms?)` 读取 Region 的 `@viewport`；`resolveProjectViewport(platforms, reference)` 获取对应的视口矩形。
- `projectSizeResolver(platforms?)` 返回可传给 Core 的 `resolveRegionSize` 回调。由宿主提供尺寸的页面需要 `@page` 和 `@viewport` 注解。
- `annotation(region, name)` 读取普通字符串注解；`projectSpacePath(platform, surface)` 生成空间路径。

在 Node.js 中，`@lonyi/lloom-project/node` 导出的 `findProjectConfig(file)` 从文件所在目录向上查找最近的 `lloom.design.json`。文件读取及工程生命周期由宿主负责。
