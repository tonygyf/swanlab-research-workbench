# SwanLab Research Workbench

[简体中文](README.zh-CN.md) · [Live demo](https://tonygyf.github.io/swanlab-research-workbench/)

The public edition of a configurable research dashboard. The landing page includes the workflow, component previews and links to eight projects. The template page provides SMTR, DarkText and blank workbench previews with downloadable ZIPs.

The projects are CPPD, SVTRv2, SMTR, DarkText, SeeRead, Routing OCR, MM24 and STR-KD. Each project opens in native SwanBoard charts. Use the experiment list to inspect a run or add an archived run to the chart. Open the workbench from the sidebar to explore results, the pipeline and method branches. All public demo values, logs, examples and run statuses are synthetic.

## Run locally

Run `python3 serve.py` with Python 3.10 or newer and open [the local site](http://127.0.0.1:8080/). Use `python3 -m http.server 8080` for a static-only preview.

1. Start your board with `swanlab watch <your-log-directory> --host 127.0.0.1 --port 5098`.
2. Copy `config.example.json` to `config.local.json`. Set `backends` to the SwanLab base URLs for the projects you want to connect. Unconfigured projects use demo data.
3. Use `showcase/content/workspace-svtr.json` as a starting point for your own workspace configuration. Set its local path in `workspaces` for the project. SwanLab supplies the curves and experiment details. The project configuration separately supplies the results, pipeline, and method content.
4. Run `python3 serve.py`. Use `--config` for a file outside the repository or `--port` to change the port.

The server listens on loopback. Backend reads are read-only and chart visibility changes are local to the page.

## Build and deploy

Edit `showcase/site.config.json` for navigation, the home flow and Lottie slots. The page and component source is under `showcase/`, `dashboard/`, `smtr/`, `darktext/`, `diagrams/`, and `studies/`. The Python fixtures under `data/` generate the synthetic datasets. Run `python3 build.py` to regenerate the HTML, data, and downloadable templates. GitHub Pages serves the root of `main` and supports a repository subpath.

## License

The workbench code is [MIT licensed](LICENSE). The [SwanLab-Dashboard v0.1.10-beta2](https://github.com/SwanHubX/SwanLab-Dashboard/releases/tag/v0.1.10-beta2) client is Apache-2.0. See [THIRD_PARTY.md](THIRD_PARTY.md) for dependencies and modifications.
