"""Provider fixtures for the unchanged SMTR chain and result view layouts."""

from html import escape


def smtr_static(data, write):
    labels = {
        'scale3': ('mix','3×3 局部卷积'), 'scale5': ('mix','5×5 尺度汇聚'), 'scale7': ('mix','7×7 尺度汇聚'),
        'global': ('mix','全图均值'), 'gate': ('mix','尺度门'), 'mixnorm': ('mix','混合前归一化'),
        'ffnnorm': ('mix','FFN 前归一化'), 'ffn': ('mix','通道 FFN'), 'ctxmod': ('mix','乘法调制'),
        'promptpos': ('prompt','位置向量'), 'queryattn': ('prompt','子串查询'),
        'prompt_qnorm': ('prompt','提示查询端归一化'), 'prompt_kvnorm': ('prompt','提示内容端归一化'),
        'matchattn': ('match','图像匹配'), 'match_qnorm': ('match','匹配查询端归一化'),
        'match_kvnorm': ('match','匹配视觉端归一化'), 'headnorm': ('read','分类前归一化'),
        'noaug': ('train','训练增强'),
    }
    modules = {key:dict(stage=stage,title=title,shape='B × N × C',purpose=f'{title}的输入输出位置。',
                        file='演示部件说明',source='../showcase/content/demo-smtr.txt',
                        intervention='合成对照 · 关闭此模块') for key,(stage,title) in labels.items()}
    samples = {
        'clean':('RESEARCH WORKBENCH','RESEARCH WORKBENCH'), 'lowres':('RESEARCH WORKBENCH','RESEARCN WORKBENCH'),
        'long36':('PUBLIC RESEARCH WORKBENCH SAMPLE TEXT','PUBLIC RESEARCH WORKBENCH SAMPLE TEXT'),
        'repeat':('REPEAT_REPEAT_WINDOW','REPEAT_REPEAT_WINDOW'), 'rescued':('FOLLOW THE EXPERIMENT CHAIN','FOLLOW THE EXPERIMENT CHAIN'),
        'regressed':('READ THE MATCHED CHARACTER','READ THE MATCHED CHARACTER')
    }
    for key,(word,_) in samples.items():
        write(f'smtr/images/{key}.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 610 76"><rect width="610" height="76" fill="#e6e1d6"/><text x="305" y="47" text-anchor="middle" font-family="monospace" font-weight="bold" font-size="20" fill="#394958">{escape(word)}</text></svg>')
    def score(value):
        return dict(macro=value,groups={key:dict(acc=value,n=120) for key in ['clean','blur','lowres','curve','long26','long36','long56']},
                    examples={key:prediction for key,(_,prediction) in samples.items()})
    replacements = {'prompt_kvnorm':{'arm':'dyt_prompt_kvnorm','name':'DyT · 提示内容端替换','idea':'在提示内容进入匹配前作逐点变换。',
                                    'cost':'合成示例 · 保持输入输出张量一致。','paper':'https://arxiv.org/abs/2503.10622',
                                    'code':'https://github.com/jiachenzhu/DyT'}}
    display_samples = {key:dict(target=word,pred=pred,group='long36' if key in {'long36','repeat'} else key,
                                repeated_window='REPEA' if key=='repeat' else '') for key,(word,pred) in samples.items()}
    data('smtr/evidence.json', dict(modules=modules, samples=display_samples, scores=dict(control=score(73.2),
        scale3=score(71.5),prompt_kvnorm=score(72.8)), selected=['scale3','prompt_kvnorm'], training={},
        shapes={}, queue={}, replacements=replacements,
        heldout={}, ctc_heldout={}, ltb_formal={}))
    moment=1768435200
    def job(arm, label, status, value):
        return dict(arm=arm,name='demo-'+arm,label=label,status=status,seed='42',point=dict(epoch=12,step=360,updated=moment),
                    peak=dict(epoch=12,w_avg=value),w_avg=value,epoch=12,
                    history=[[i,round(value-.11/(i**.6),4)] for i in range(1,13)])
    running=job('dyt_prompt_kvnorm','合成候选','running',.76)
    baseline=job('control','合成基线','complete',.73)
    queued=job('control2','合成对照','queued',.74)
    data('smtr/activity.json',dict(updated=moment,groups=[dict(jobs=[]),dict(jobs=[]),dict(jobs=[baseline,running,queued])],
         focus=dict(current=running,running=[running],failed=[],upcoming=[queued],stage='screen',total=3,done=1,queued=1),
         ltb=dict(formal={},target=.78, counts={'demo':120},phase='screen',route={},screening={}),
         reproduction=[dict(label='LTB · 官方发版（合成）',paper=76.0,measured=73.0),dict(label='Common · 合成',paper=81.2,measured=80.9)]))
    data('smtr/dyt-method.json',dict(examples=[dict(id='rescued',category='rescued',target=samples['rescued'][0],
        baseline=[['FOLLOW ', 'equal'],['A','replace'],[' EXPERIMENT CHAIN','equal']],
        dyt=[['FOLLOW ', 'equal'],['THE','rescued'],[' EXPERIMENT CHAIN','equal']]),
        dict(id='regressed',category='regressed',target=samples['regressed'][0],baseline=[[samples['regressed'][0],'equal']],
             dyt=[['READ THE MATCHED ','equal'],['CHRACTER','replace']])],
        paired=[dict(seed=42,baseline=.73,dyt=.76)], groups={'Demo':dict(total=120,rescued=5,regressed=3)},
        baseline=dict(w_avg=.73),dyt=dict(w_avg=.76)))
