'use strict';

const researchRoot = new URL('../', document.currentScript.src);
function siteURL(path = '/') {
  return path.startsWith('/') && !path.startsWith('//')
    ? new URL(path.slice(1), researchRoot).href : path;
}
