'use strict';

const PROJECTS = {
  cppd: 'CPPD · 课程学习', svtr: 'SVTRv2 · 课程与结构研究',
  smtr: 'SMTR · 场景文本识别', darktext: 'DarkText · 低照度检测',
  seeread: 'SeeRead · 识别与检测', routing: '退化路由 OCR',
  mm24: 'MM24 · 极端场景 OCR', 'str-kd': 'STR-KD · 跨分辨率蒸馏'
};
const projectId = Object.hasOwn(PROJECTS, new URLSearchParams(location.search).get('project'))
  ? new URLSearchParams(location.search).get('project') : 'svtr';
const projectURL = (id, panel) => siteURL('/charts/?' + new URLSearchParams({
  project: id, view: 'curves', ...(panel ? {panel} : {})
}));
const nativePath = () => location.hash.slice(1).split('?')[0] || '/charts';
