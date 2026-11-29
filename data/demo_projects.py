"""Synthetic profiles for the public migration. No values come from experiment records."""

PROJECTS = {
    'cppd': ('CPPD', '课程学习与并行解码', '#20756a', '#18574e', '词准确率', (
        ('文字裁片', '输入', '归一化 LR 张量', 'photo'), ('SVTR-Base', '图像张量', '视觉 token', 'hybrid'),
        ('字符与位置联合建模', '视觉 token', '字符节点与位置查询', 'query'), ('并行字符预测', '位置查询', '字符边分数', 'logits'),
        ('EOS 截断', '固定长度预测', '文字输出', 'argmax')), '配对课程与统计桥接'),
    'svtr': ('SVTRv2', '课程与结构研究', '#7654c2', '#533b92', '字符微平均 F1', (
        ('LR 裁片与 MSR', '图像裁片', '按宽高比分桶', 'resize'), ('Stem 与视觉编码器', '分桶图像', '二维视觉特征', 'conv'),
        ('SAFM 与 LSK', '二维视觉特征', '多尺度调制与空间选择', 'scales'), ('RCTC', '视觉特征', '横向分类序列', 'rowAttention'),
        ('CTC 解码', '含 blank 的序列', '文字输出', 'collapse')), '反向课程、Tiny 蒸馏和模块替换'),
    'smtr': ('SMTR', '子串匹配与长文本识别', '#bd6b30', '#92501f', '长文本 W-Avg', (
        ('文字裁片', '图像', '归一化张量', 'photo'), ('卷积入口', '图像张量', '空间特征网格', 'conv'),
        ('Focal 调制', '网格特征', '多尺度门控上下文', 'scales'), ('视觉与子串匹配', '图像特征与已读子串', '匹配特征', 'attention'),
        ('读出与反馈', '匹配特征', '下一字符与新查询', 'logits')), 'Focal 调制中的局部卷积分支替换'),
    'darktext': ('DarkText', '低照度文字检测', '#315d99', '#224671', '检测 Hmean', (
        ('低照度图像', '场景图像', '归一化图像', 'photo'), ('多尺度骨干', '图像张量', '不同分辨率的特征图', 'scales'),
        ('FPN 与融合', '多尺度特征', '融合特征图', 'fuse'), ('检测与轮廓头', '融合特征', '候选区域与轮廓', 'logits'),
        ('轮廓重建', '候选区域', '文字多边形', 'reshape')), '多尺度融合与轮廓后处理'),
    'seeread': ('SeeRead', '识别与检测', '#28788d', '#225468', '整链 Spotting F1', (
        ('低照度场景图', '场景图', '输入张量', 'photo'), ('See 检测', '输入张量', '候选文字框', 'scales'),
        ('裁剪与方向校正', '候选文字框', '校正裁片', 'resize'), ('Read 转写', '校正裁片', '字符序列', 'logits'),
        ('整链 Spotting', '检测框和转写', '带位置的文字实例', 'target')), '检测与转写误差的分阶段对照'),
    'routing': ('Routing OCR', '退化路由', '#a35483', '#7b365e', '字符错误率', (
        ('文档或场景图', '输入图像', '识别输入', 'photo'), ('轻量 OCR', '识别输入', '初次转写和置信度', 'logits'),
        ('置信度与退化判定', '上下文和置信度', '路由决策', 'gate'), ('按需转 VLM', '路由决策与原图', '备选转写', 'attention'),
        ('合并结果与预算', '两条路线输出', '文字、质量和调用量', 'fuse')), '退化感知阈值和升级路由'),
    'mm24': ('MM24', 'ExtremeOCR 极端场景', '#a87820', '#7d5519', '端到端 Hmean', (
        ('原图与眩光诊断', '场景图', '退化提示', 'photo'), ('LRANet++ 检测', '输入张量', '文字区域', 'scales'),
        ('区域采样', '文字区域', '对齐区域特征', 'rowAttention'), ('识别头', '区域特征', '文字转写', 'logits'),
        ('端到端结果', '框和文字', '检测与转写结果', 'target')), '强光下的检测与识别分支'),
    'str-kd': ('STR-KD', '跨分辨率知识蒸馏', '#458469', '#295643', '词准确率', (
        ('成对图像', '同一文字的 LR 与 HR', '主路和辅助路输入', 'photo'), ('冻结教师', '高分辨率图', '教师转写分布', 'logits'),
        ('课程分配', '阶段信息和分辨率', '训练输入配置', 'course'), ('CPPD 学生', 'LR 与教师监督', '学生位置分数', 'query'),
        ('词准与 CER', '文字转写', '同口径指标', 'target')), '跨分辨率课程与反向蒸馏'),
}


def demo_profiles(project, position):
    name, title, accent, deep, metric, pipeline, candidate = PROJECTS[project]
    native = f'/charts/?project={project}&view=curves'
    notes = f'/showcase/content/demo-{project}.txt'
    diagram = {'cppd': '/diagrams/cppd.html', 'svtr': '/diagrams/restart-chain.html', 'str-kd':'/str-kd/'}.get(
        project, f'/diagrams/modules.html?project={project}')
    stages = [dict(id=f'stage-{i}', title=label, input=src, output=dst, figure=figure,
                   parts=[f'接收{src}。', f'执行{label}，产生{dst}。'])
              for i, (label, src, dst, figure) in enumerate(pipeline)]
    stages[2]['parts'].append(f'实验分支在此检查{candidate}。')
    tag = '合成演示 · Demo split'
    values = [round(68+position*1.15 + i*1.8, 2) for i in range(3)]
    if project == 'routing':
        values = [12.8, 12.4, 11.9]
    labels = ['原结构基线', '等条件对照', '候选分支']
    description = f'{title} · {candidate}'
    goal = f'用同一批合成样本检查{candidate}在演示工作流中的接入和指标记录方式。'
    branch_specs = [dict(name=label, steps=[[stage['title'], ' '.join(stage['parts'])] for stage in stages]) for label in labels]
    branch_specs[2]['steps'][2][1] = f'{candidate}。替换前后沿用同一输入输出定义，结果仅为合成。'
    methods = dict(label=name, overview=diagram, branches=branch_specs)
    if project == 'mm24':
        methods.update(papers=[], stages=[[s['title'],s['title'],' '.join(s['parts']),'合成演示',s['input'],s['output']] for s in stages])
    activity = dict(phases=[dict(title='合成演示 · 候选分支', status='running', subphase='示例轮次 12 / 30'),
                            dict(title='合成演示 · 基线', status='done', subphase='完整演示记录'),
                            dict(title='合成演示 · 方法对照', status='queued', subphase='示例排队')],
                    note='运行状态为合成演示')
    compact = dict(name=name, title=title, description=description, accent=accent, deep=deep,
        chips=[name, '合成数据', 'Demo split'], goal=goal, flows=[stage['title'] for stage in stages],
        hero=[metric+' · '+labels[2], f'{values[2]:g}%', tag, '生成值，不代表真实实验。'],
        cards=[[label, f'{value:g}%', tag, '合成样本'] for label,value in zip(labels[:2],values[:2])],
        chain=diagram, detail={'cppd':'/cppd/','seeread':'/comparison/','svtr':'/research/focused/'}.get(project,native),
        history='/research/focused/?view=archive' if project=='svtr' else notes)
    expanded = dict(name=name, title=title, description=description, goal=goal, tags=compact['chips'],
        theme=dict(accent=accent, deep=deep, soft='#edf2fb', heroDeep=deep),
        links=dict(native=native,walk=diagram), activity=dict(format='phases',file=f'content/activity-{project}.json'),
        metrics=[dict(label=f'{label} · {metric}',value=value,unit='%',dataset='合成演示',split='Demo',samples=120,
                      evidence='由示例生成',model=label) for label,value in zip(labels,values)],
        flow=dict(description=description,nodes=stages,
                  **({'feedback':'读出与反馈 → 已读子串查询 → 视觉与子串匹配'} if project=='smtr' else {})),
        methods=[dict(label=branch['name'],stage=stages[2]['id'],status='合成演示',detail=branch['steps'][2][1]) for branch in branch_specs],
        history=[dict(label='公开演示数据说明',href=notes),dict(label='合成实验记录',href=native)])
    return compact, expanded, methods, activity
