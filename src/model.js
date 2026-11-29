const label = value => typeof value === 'string' && Boolean(value.trim()) ||
  object(value) && typeof value.en === 'string' && typeof value.zh === 'string' && Boolean(value.en.trim() && value.zh.trim());
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const id = value => typeof value === 'string' && /^[a-z][a-z0-9-]*$/.test(value);
const number = value => Number.isFinite(value) && value >= 0;
const score = value => value === null || number(value) && value <= 100;
const optionalNumber = value => value === undefined || number(value);
const distinct = values => new Set(values).size === values.length;

export const statuses = ['completed', 'running', 'queued', 'failed'];
export const localize = (value, language) => typeof value === 'string' ? value : value[language];

function validParts(parts) {
  return Array.isArray(parts) && parts.length > 0 && parts.every(part =>
    object(part) && typeof part.text === 'string' && (part.mark === undefined || typeof part.mark === 'boolean'));
}

export function sampleImage(path) {
  if (typeof path !== 'string' || !path.startsWith('./assets/')) return null;
  if (!/^\.\/assets\/(?:[\w-]+\/)*[\w.-]+\.(svg|png|jpe?g|webp)$/i.test(path)) return null;
  return path;
}

export function validate(data) {
  if (!object(data) || !label(data.title) || !label(data.description) || !label(data.metric) ||
      typeof data.synthetic !== 'boolean' || !object(data.dataset) || !label(data.dataset.name) ||
      !label(data.dataset.split) || !Number.isSafeInteger(data.dataset.samples) || data.dataset.samples < 1 ||
      ![data.baseline, data.candidate].every(result => object(result) && label(result.label) && score(result.score))) return false;

  const activity = data.activity;
  if (!object(activity) || typeof activity.updated !== 'string' || !Number.isFinite(Date.parse(activity.updated)) ||
      !Array.isArray(activity.runs) || !activity.runs.every(run =>
        object(run) && label(run.title) && statuses.includes(run.status) && optionalNumber(run.seed) &&
        optionalNumber(run.epoch) && optionalNumber(run.steps) && optionalNumber(run.remainingHours))) return false;

  const stages = data.architecture;
  if (!Array.isArray(stages) || !stages.length || !stages.every(stage =>
      object(stage) && id(stage.id) && label(stage.name) && label(stage.description) &&
      ['image','layers','match','output'].includes(stage.kind) && Array.isArray(stage.components) &&
      stage.components.every(part => object(part) && id(part.id) && label(part.name) && label(part.description)) &&
      distinct(stage.components.map(part => part.id))) || !distinct(stages.map(stage => stage.id))) return false;

  const method = data.method;
  return object(method) && label(method.title) && label(method.description) &&
    stages.some(stage => stage.id === method.node && stage.components.some(part => part.id === method.component)) &&
    Array.isArray(method.cases) && method.cases.every(example =>
      object(example) && label(example.label) && ['rescued','regressed'].includes(example.outcome) &&
      (example.image === undefined || sampleImage(example.image)) && typeof example.reference === 'string' &&
      validParts(example.before) && validParts(example.after));
}
