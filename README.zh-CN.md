# SwanLab Research Workbench

[English](README.md) · [在线演示](https://tonygyf.github.io/swanlab-research-workbench/)

受 [SwanLab](https://github.com/SwanHubX/SwanLab) 启发的独立社区项目。把一份实验快照变成可浏览的双语科研看板。

- **首页**介绍工作台，并提供演示和示例 JSON 入口。
- **实验结果**对比原结构和候选，标注指标、数据划分和样本数。
- **实验动态**展示快照里的运行状态、排队任务和已提供的预计耗时。
- **链路拆解**按模型阶段展开内部部件，明确标出替换位置。
- **方法分支**并排展示同一输入的两种预测，可回到链路定位部件。

演示中的招牌图、成绩和运行状态均为合成示例。网页用 HTML、CSS、JavaScript 和 SVG，不需要安装 Node.js、Python 依赖或数据库。

## 本地启动

安装 Python 3 后，在仓库根目录运行：

```sh
python3 -m http.server 8080
```

打开 [localhost:8080](http://localhost:8080)。右上角可切换简体中文和英文。

## 换成自己的数据

1. 复制 [data/experiment.json](data/experiment.json)，替换示例内容。
2. 点击「预览本地 JSON」。文件只在浏览器内存中读取。点击「恢复演示」或刷新可回到默认数据。
3. 发布自己的版本时，替换 fork 中的 `data/experiment.json`。错例图片放在 `assets/` 下，用相对于站点的路径引用。临时 JSON 预览可使用网站已提供的图片。

| 字段 | 内容 |
| --- | --- |
| `title`、`description`、`metric`、`synthetic` | 实验标题、目标、指标名以及是否为合成数据。 |
| `dataset` | 同一对照使用的数据集名称 `name`、划分 `split` 和样本数 `samples`。 |
| `baseline`、`candidate` | 各含名称 `label` 和 0–100 的百分制分数 `score`。待评测用 `null`。 |
| `activity` | ISO 8601 时间戳 `updated` 和运行列表 `runs`。每项包含 `title`、`status`，可以补充 `seed`、`epoch`、`steps`、`remainingHours`。 |
| `architecture` | 按执行顺序列阶段，每一项记录 `id`、`name`、`description`、图标类型 `kind` 和子部件 `components`。 |
| `method` | 名称、解释和替换位置。用 `node`、`component` 指向链路中的 ID，`cases` 记录错例。预测文本分段可用 `mark: true` 高亮。 |

名称和说明可以写成一个字符串，也可以使用 `{"en": "...", "zh": "..."}`。具体状态值和字段参考[英文格式表](README.md#use-your-own-data)及示例文件。

网站展示的是快照。可以由自己的实验流水线更新 JSON，或先导出 SwanLab 记录并转换成示例格式。首版以静态快照为核心，实时连接留作后续扩展。

## 发布到 GitHub Pages

在 fork 的 **Settings → Pages** 选择 **Deploy from a branch**，发布来源设为 **main → / (root)**。`.nojekyll` 会让 Pages 直接发布静态文件。需要改成自己的仓库时，同时更新 `index.html` 的源码和许可证链接。

## 代码结构

`index.html` 是首页和工作台外壳。`src/app.js` 负责视图和交互，`src/model.js` 校验 JSON，`src/copy.js` 保存中英界面文案。样式与合成图片在 `assets/`，示例数据在 `data/`。

[MIT 许可证](LICENSE)
