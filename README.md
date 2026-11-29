# SwanLab Research Workbench

[简体中文](README.zh-CN.md) · [Live demo](https://tonygyf.github.io/swanlab-research-workbench/)

An independent community project inspired by [SwanLab](https://github.com/SwanHubX/SwanLab). It turns an experiment snapshot into a bilingual, browsable research workspace.

- **Home** introduces the workspace and links to the demo and example JSON.
- **Results** compares the baseline and candidate with the dataset, split, and sample count alongside the score.
- **Activity** shows the recorded run state, queue, and supplied per-run estimates.
- **Architecture** opens the model stages and highlights the replacement slot.
- **Methods** puts two predictions of the same input side by side and links back to the slot.

The sign, scores and run history in the demo are synthetic. Workbench snapshots work without SwanLab, Python packages, Node.js, a database, or a build.

## Run locally

With Python 3, run this in the repository root:

```sh
python3 -m http.server 8080
```

Open [localhost:8080](http://localhost:8080). Use the language control in the header to switch between English and Simplified Chinese.

## Use your own data

1. Copy [data/experiment.json](data/experiment.json) and replace the example values.
2. Select **Preview a JSON file**. The browser reads the file in memory. **Restore demo** returns to the example. Refreshing also restores the example.
3. To publish your version, replace `data/experiment.json` in your fork. Add any sample images under `assets/` and use their site-relative paths. A browser-only JSON preview can use images already served by the site.

Use strings or `{"en": "...", "zh": "..."}` for labels. JSON keys stay the same in both languages.

| Field | Meaning |
| --- | --- |
| `title`, `description`, `metric`, `synthetic` | Experiment identity, displayed metric, and whether the data are artificial. |
| `dataset` | `name`, `split`, and positive integer `samples`. Both scores apply to this split. |
| `baseline`, `candidate` | Each has a `label` and a percentage `score` from 0 through 100. Use `null` for a pending score. |
| `activity` | ISO 8601 `updated` timestamp and `runs`. Each run has `title` and `status` (`completed`, `running`, `queued`, `failed)). Optional fields are `seed`, `epoch`, `steps`, and `remainingHours`. |
| `architecture` | Stages in execution order. Each has an `id`, `name`, `description`, icon `kind` (`image`, `layers`, `match`, `output`), and `components` with their own IDs, names, and descriptions. |
| `method` | `title`, `description`, `node` and `component` pointing to the replacement slot, and `cases` with `label`, `outcome` (`rescued` or `regressed`), `reference`, optional `image`, and `before`/`after` transcript segments. Each segment has `text` and optional `mark: true`. |

The public site serves a snapshot. Refresh it by updating the JSON from your experiment pipeline. SwanLab stays an optional source of data that you can export and map to this format. A live SwanLab connector is outside this release.

## Publish a fork to GitHub Pages

Choose **Settings → Pages → Deploy from a branch**, then select **main → / (root)**. The included `.nojekyll` publishes the static files directly. Change the repository and license links in `index.html` for your fork.

## Source map

- `index.html` — homepage and workbench frame
- `src/app.js` — views and interactions
- `src/model.js` — JSON validation and localized labels
- `src/copy.js` — English and Simplified Chinese interface text
- `assets/` — styles and original demo artwork
- `data/experiment.json` — synthetic demo and copyable data format

[MIT License](LICENSE)
