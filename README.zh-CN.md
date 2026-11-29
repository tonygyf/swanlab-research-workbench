# SwanLab Research Workbench

[English](README.md) · [在线演示](https://tonygyf.github.io/swanlab-research-workbench/)

科研实验站点的公开版。首页包含实验流程、组件演示和项目入口。站点模板包含 SMTR、DarkText、空白工作台预览及可直接下载运行的 ZIP。

演示覆盖 CPPD、SVTRv2、SMTR、DarkText、SeeRead、Routing OCR、MM24 和 STR-KD。每个项目从 SwanBoard 曲线进入，可以查看实验详情、展开归档、选择对比曲线，再从左侧打开工作区。演示中的指标、日志、样本和运行状态均为合成数据。

## 本地预览

使用 Python 3.10 或更新版本，在仓库根目录运行 `python3 serve.py`，打开 [本地工作台](http://127.0.0.1:8080/)。页面和资源也可以用 `python3 -m http.server 8080` 作为纯静态站点预览。

## 接入自己的 SwanLab

1. 使用 `swanlab watch <你的日志目录> --host 127.0.0.1 --port 5098` 启动原生服务。
2. 将 `config.example.json` 另存为 `config.local.json`，按项目填写 `backends` 中的地址。一个地址对应一个项目。未配置地址的项目继续显示合成演示。
3. 审阅 `showcase/content/workspace-svtr.json` 的字段，复制到本地文件并替换内容，在 `workspaces` 下写入它的路径。原生训练曲线和实验详情从 SwanLab 读取，工作区的总览、链路和方法内容通过独立项目配置维护。
4. 运行 `python3 serve.py`。也可用 `--config` 传入仓库外的配置文件，或用 `--port` 指定端口。

本地服务器监听 `127.0.0.1`。连接配置和运行数据只由本地读取。实际记录采用只读方式，曲线显隐只影响当前页。演示配置和本地连接可以按项目混用。

## 修改与构建

- `showcase/site.config.json` 管理首页、流程图、导航、预览和 Lottie 槽位。
- `showcase/assets/`、`dashboard/`、`smtr/`、`darktext/`、`diagrams/` 和 `studies/` 包含页面和组件源码。
- `data/` 下的 Python 代码生成合成的演示数据。修改后运行 `python3 build.py`，刷新静态页面、演示数据和模板 ZIP。
- GitHub Pages 的来源设为 `main` 分支根目录。站点使用相对路径，可部署在仓库子目录下。

## 许可证

原有项目代码使用 [MIT](LICENSE)。原生图表界面来自 [SwanLab-Dashboard v0.1.10-beta2](https://github.com/SwanHubX/SwanLab-Dashboard/releases/tag/v0.1.10-beta2)，采用 Apache-2.0。其余第三方授权见 [THIRD_PARTY.md](THIRD_PARTY.md)。
