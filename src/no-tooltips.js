(() => {
  // Preserve a control's accessible name without showing a browser tooltip.
  const strip = el => {
    if(!el.hasAttribute("title"))return;
    if(el.title && !el.hasAttribute("aria-label") && !el.hasAttribute("aria-labelledby") && !el.textContent.trim())el.setAttribute("aria-label",el.title);
    el.removeAttribute("title");
  };
  document.querySelectorAll("[title]").forEach(strip);
  new MutationObserver(records=>{
    for(const entry of records){
      if(entry.type==="attributes")strip(entry.target);
      for(const node of entry.addedNodes)if(node.nodeType===1){
        strip(node);
        node.querySelectorAll("[title]").forEach(strip);
      }
    }
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["title"]});
})();
