'use strict';

// Operator drawings share coordinates, not visual metaphors. The card uses the same drawing at a readable scale.
const smtrOperatorFigure = (() => {
  const text = (x, y, label) => `<text x="${x}" y="${y}" text-anchor="middle">${label}</text>`;
  const line = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}"/>`;
  const arrow = (x1, y1, x2, y2) => {
    const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    return line(x1, y1, x2, y2) + `<path d="M-5 -3 L0 0 L-5 3" transform="translate(${x2} ${y2}) rotate(${angle})"/>`;
  };
  const box = (x, y, w, h, style = '') => `<rect class="${style}" x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/>`;
  const dot = (x, y, style = '') => `<circle class="${style}" cx="${x}" cy="${y}" r="3.3"/>`;
  const grid = (x, y, cols, rows, s, selected = () => false) => Array.from({length: rows}, (_, r) =>
    Array.from({length: cols}, (_, c) => box(x + c * s, y + r * s, s - 1.3, s - 1.3, selected(c, r) ? 'lit' : '')).join('')).join('');
  const strip = (x, y, cells) => cells.map((label, i) => box(x + 15 * i, y, 12, 15, i % 2 ? 'lit' : '') + text(x + 15 * i + 6, y + 10.5, label)).join('');
  const bars = (x, y, vals) => vals.map((v, i) => box(x + i * 10, y - v, 6, v, i === 2 ? 'lit' : '')).join('');
  const stroke = (c, r) => c === 2 || r === 1 && c < 6 || c === 5 && r > 1;
  const conv = size => {
    const step = 6.3;
    return [
      `${size}×${size} 逐通道卷积`,
      grid(18, 8, 10, 7, step, stroke) + box(18, 8, size * step, size * step, 'kernel motion') +
      arrow(89, 29, 116, 29) + grid(122, 10, size, size, 5.3, (c,r) => (c + r) % 3 === 1) +
      arrow(168, 29, 189, 29) + grid(194, 17, 5, 3, 6.4, (c,r) => c === r + 1) +
      text(49, 68, '一张特征图') + text(140, 68, `核 ${size}×${size}`) + text(210, 68, '局部响应'),
    ];
  };
  const norm = label => [label + ' LayerNorm',
    bars(25, 50, [14, 34, 23, 39, 9, 28]) + arrow(89, 35, 112, 35) + text(122, 30, 'μ, σ') +
    arrow(140, 35, 161, 35) + bars(175, 50, [19, 31, 25, 35, 17, 27]) +
    text(50, 68, label) + text(125, 65, '按通道归一') + text(201, 68, '重新缩放')];
  const topology = (left, middle, right) => {
    const ys = [20, 33, 46];
    const hidden = [10, 22, 34, 46, 58];
    return ys.map(y => hidden.map(z => line(42, y, 110, z)).join('')).join('') +
      hidden.map(y => ys.map(z => line(110, y, 178, z)).join('')).join('') +
      ys.map(y => dot(42, y) + dot(178, y)).join('') + hidden.map(y => dot(110, y, 'lit')).join('') +
      text(42, 70, left) + text(110, 70, middle) + text(178, 70, right);
  };

  const figures = {
    scale3: conv(3), scale5: conv(5), scale7: conv(7),
    global: ['全图上下文均值', grid(24, 12, 8, 5, 7, stroke) + arrow(95, 29, 130, 29) +
      line(136, 29, 182, 29) + dot(190, 29, 'lit pulse') + text(56, 65, '整张特征图') + text(116, 65, 'mean(H,W)') + text(190, 65, '每通道一个值')],
    gate: ['局部和全图四路加权', [10, 24, 38, 52].map((y, i) => box(33, y - 4, 16, 8, i === 1 ? 'lit' : '') +
      arrow(52, y, 83, y) + text(94, y + 2, `g${i + 1}`) + line(104, y, 143, 30)).join('') +
      dot(149, 30, 'lit pulse') + text(151, 19, 'Σ') + arrow(156, 30, 199, 30) + text(122, 68, '每个位置给四路特征不同权重')],
    ctxmod: ['上下文逐位置调制查询', grid(28, 12, 5, 4, 7, stroke) + grid(28, 43, 5, 4, 7, (c,r) => c+r===4) +
      arrow(72, 24, 117, 37) + arrow(72, 55, 117, 37) + text(128, 40, '⊙') + arrow(139, 37, 172, 37) +
      grid(176, 25, 5, 4, 7, (c,r) => c===2 && r>0) + text(90, 19, '查询') + text(89, 64, '上下文')],
    mixnorm: norm('混合输入'), ffnnorm: norm('残差特征'), headnorm: norm('匹配结果'),
    prompt_qnorm: norm('方向查询 Q'), prompt_kvnorm: norm('带位置的提示 K,V'),
    match_qnorm: norm('子串查询 Q'), match_kvnorm: norm('视觉特征 K,V'),
    ffn: ['通道前馈网络', topology('C', '4C · GELU', 'C')],
    promptpos: ['子串注入固定槽位', strip(47, 12, ['e','v','i','t','a']) + text(31, 43, '+') +
      strip(47, 36, ['1','2','3','4','5']) + arrow(125, 31, 149, 31) +
      strip(155, 23, ['₁','₂','₃','₄','₅']) + text(79, 69, '字符内容 + 槽位向量') + text(188, 69, '保留先后顺序')],
    queryattn: ['方向查询为短子串分配权重', strip(70, 9, ['★','e','v','i','t','a']) +
      [0,1,2,3,4,5].map(i => line(36, 42, 76 + 15*i, 26)).join('') + dot(34, 43, 'lit') +
      bars(82, 53, [9, 4, 13, 7, 19, 10]) + arrow(151, 44, 190, 44) + dot(200, 44, 'lit pulse') +
      text(44, 70, '读前 / 读后') + text(108, 70, '提示权重') + text(198, 70, '子串查询')],
    matchattn: ['子串在视觉网格上做加权定位', strip(13, 27, ['e','v','i','t','a']) + arrow(91, 35, 114, 35) +
      grid(119, 12, 13, 7, 6.8, (c,r) => c >= 4 && c <= 7 && r >= 2 && r <= 4) +
      box(148, 23, 34, 27, 'scan pulse') + text(47, 70, '子串查询') + text(164, 70, '查询 × 视觉键')],
    noaug: ['图像增强改变像素', box(25, 15, 50, 43) + text(50, 40, 'OCR') + arrow(84, 35, 117, 35) +
      `<g transform="translate(28 -13) skewX(-11)">${box(112, 24, 50, 43, 'lit')}${text(136, 50, 'OCR')}</g>` + text(193, 39, '扰动')],
    noreg: ['相似子串生成近邻训练题', strip(29, 19, ['e','v','i','t','a']) + arrow(111, 27, 143, 27) +
      strip(152, 19, ['e','v','x','t','a']) + box(182, 18, 12, 16, 'scan pulse') + text(65, 65, '原五字提示') + text(185, 65, '扰动一个字符')],
    noprev: ['字符交叉熵对照正向和反向答案', text(59, 24, '前字分数 + 标注') + text(59, 55, '后字分数 + 标注') +
      arrow(101, 21, 124, 36) + arrow(101, 51, 124, 36) + box(129, 23, 42, 25, 'lit') + text(150, 39, 'CE') +
      arrow(175, 36, 200, 36) + text(216, 39, '损失')],
    nodroppath: ['随机深度保留残差主路', arrow(24, 40, 198, 40) +
      '<path stroke-dasharray="4 3" d="M55 40 V16 H163 V40"/>' + box(92, 10, 35, 15, 'lit') +
      text(109, 21, '训练分支') + text(105, 64, '随机跳过变换，残差仍通过')],
    inceptionnext: ['通道分成四组各自混合', grid(32, 16, 4, 4, 6, (c,r) => c === r) + arrow(63, 29, 91, 29) +
      box(96, 9, 25, 20, 'lit') + box(130, 12, 42, 12, 'lit') + box(185, 5, 13, 35, 'lit') +
      line(96, 44, 197, 44) + text(109, 66, '方形') + text(151, 66, '横带') + text(192, 66, '竖带') + text(48, 66, '四组')],
    reparam5: ['并行卷积在部署时折叠', [12,31,50].map((y,i) => box(42, y-6, 36, 12, i===1?'lit':'') +
      text(60, y+2, ['5×5','3×3','空洞3×3'][i]) + line(81,y+1,115,31)).join('') +
      text(123, 34, 'Σ') + arrow(135, 29, 166, 29) + grid(173, 13, 5, 5, 6, stroke) + text(190, 66, '等效 5×5')],
    prompt_scan: ['提示状态逐槽递推', [0,1,2,3,4,5].map(i => box(29 + i*31, 23, 14, 17, i>2?'lit':'') +
      text(36+i*31,35,`s${i}`) + (i<5 ? arrow(45+i*31,32,58+i*31,32) : '')).join('') + text(116, 66, '扫描后由方向查询读出')],
    rotary_prompt: ['在键向量的二维通道平面旋转', line(43, 45, 174, 45) + line(108, 61, 108, 12) +
      arrow(108,45,156,36) + arrow(108,45,140,14) + '<path class="scan" d="M139 40 Q137 27 126 22"/>' + text(173,25,'角度随槽位变')],
    diff_match: ['两张位置图相减以消除共同响应', grid(31,15,6,5,6,stroke) + text(79,32,'−') +
      grid(91,15,6,5,6,(c,r) => c===2 || r===1) + arrow(138,31,158,31) +
      grid(168,15,6,5,6,(c,r) => c===5 && r>1) + text(109,66,'第一张 − λ × 第二张')],
    moga_ctx: ['非线性查询与上下文相乘', text(56,20,'SiLU(查询)') + text(56,51,'SiLU(上下文)') +
      arrow(96,17,135,33) + arrow(96,48,135,33) + text(146,36,'⊙') + arrow(158,33,205,33)],
    dyt: ['有界 S 形幅值变换', line(39,55,197,55) + line(112,64,112,7) +
      '<path class="scan" d="M45 61 C101 61 99 37 116 28 S132 12 182 12"/>' + text(180,36,'tanh(αx)')],
  };

  return (id, mini = false) => {
    const selected = id.startsWith('dyt_') ? 'dyt' : id;
    const [label, drawing] = figures[selected];
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 240 78');
    svg.setAttribute('class', mini ? 'operator-figure mini' : 'operator-figure detail-figure');
    svg.dataset.figure = selected;
    svg.setAttribute('aria-label', label);
    if (mini) svg.setAttribute('aria-hidden', 'true');
    else svg.setAttribute('role', 'img');
    svg.innerHTML = drawing;
    return svg;
  };
})();
