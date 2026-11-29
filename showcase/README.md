# SwanLab 科研工作台模板

解压后运行 `python3 serve.py`，打开 `http://127.0.0.1:8080/`。需要 Python 3.9 或更新版本，使用标准库。通过 `--port 8081` 可选择其他端口。

模板遵循《科研实验看板规范》。外层使用项目切换与按需原生曲线入口，左侧是 Live Status，主体是实验结果、链路拆解、方法分支。以 DarkText 对齐结果首页与证据，以 SMTR 对齐研究过程与真实模块依赖。与现有 SwanLab 共用 `workspace.css`，独立版随包带上该样式。

## 接入新项目

1. 复制 `content/workbench-blank.json`，填写研究问题、主题、结果、链路与方法。
2. 在 `site.config.json` 的 `workbench.profiles` 登记显示名称和文件；将 `workbench.defaultProfile` 指向新项目。
3. 把 `workbench.hubBase` 设为 SwanLab 根地址，填写 `links.native`、`links.activity` 等入口。独立版可改用 `activity.file` 指向本地 JSON，使用 `format: phases`，其中 `phases` 每项用 `title`、`status`，并按需要填写 `subphase` 和秒级时间戳 `eta_at`。跨域读取使用部署服务允许的来源。

| 字段 | 内容 |
| --- | --- |
| `theme` | `accent`、`deep`、`soft`、`heroDeep`，使用六位 HEX |
| `metrics` | 首项是主结果。每项给出 `label`、`value`、`unit`、`dataset`、`split`、`samples`、`model`、`evidence`。可用 `seeds`、`href`、`sourceField` 补充来源。缺失值用 `null` |
| `flow` | `nodes` 顺序对应实际前向。单节点含唯一 `id`、标题、输入、输出和内部组件。解码回路可填 `feedback` |
| `methods` | 方法名称、研发状态、细节、来源及对应节点的 `stage` ID |
| `history` | 历史产物名称和来源链接 |

SMTR 和 DarkText 指标是有来源的快照。运行状态单独按链接读取。离线导出的预设会保留来源字段，连接 SwanLab 地址后可直接打开对应记录。空白预设用 `null` 表示待验证指标。

新增可访问页面时，在 `pages` 登记路径；`layout: workbench` 使用工作台渲染器。展示站仍支持把 `sections` 写入 `pages` 使用展示组件。模板页面可展开展示组件与 Lottie 规格。将自包含 Lottie JSON 放进 `assets/lottie/`，在 `motion.slots` 填入相应 `src`；包内有本地 Lottie-web Light 5.13.0 播放器和 MIT 许可。
