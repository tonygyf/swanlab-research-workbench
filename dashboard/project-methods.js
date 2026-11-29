const project = projectId;
document.documentElement.dataset.studioProject = project;
const element = id => document.getElementById(id);
const tabs = element('method-tabs');
const chain = element('method-chain');
const detail = element('method-detail');
fetch(siteURL('/showcase/content/methods-'+project+'.json'))
  .then(response => {
    if (!response.ok) throw Error(response.status);
    return response.json();
  })
  .then(data => {
    element('source-link').href = siteURL('/showcase/content/demo-'+project+'.txt');
    element('project-name').textContent = data.label + ' · 方法分支';
    if (data.overview) {
      element('detail-link').href = siteURL(data.overview);
      element('detail-link').hidden = false;
    }
    for (const branch of data.branches) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.textContent = branch.name;
      tab.onclick = () => {
        for (const sibling of tabs.children) sibling.setAttribute('aria-pressed', sibling === tab);
        chain.replaceChildren();
        for (const [title, description] of branch.steps) {
          const node = document.createElement('button');
          node.type = 'button';
          node.textContent = title;
          node.onclick = () => {
            for (const sibling of chain.children) sibling.setAttribute('aria-pressed', sibling === node);
            const heading = document.createElement('h2');
            heading.textContent = title;
            const text = document.createElement('p');
            text.textContent = description;
            detail.replaceChildren(heading, text);
          };
          chain.append(node);
        }
        chain.firstElementChild.click();
      };
      tabs.append(tab);
    }
    tabs.firstElementChild.click();
  })
  .catch(() => { element('method-error').textContent = '项目方法记录暂不可读。'; });
