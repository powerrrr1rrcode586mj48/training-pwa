// 部位タブのバー(種目管理画面・日別記録画面で共通利用)

import { BODY_PARTS } from "./body-parts.js";

export function buildBodyPartTabBar(activeBodyPartId, onSelect) {
  const tabBar = document.createElement("div");
  tabBar.className = "body-part-tabs";

  BODY_PARTS.forEach((part) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "body-part-tab";
    if (part.id === activeBodyPartId) tab.classList.add("is-active");

    const dot = document.createElement("span");
    dot.className = "body-part-color-dot";
    dot.style.backgroundColor = part.color;

    tab.appendChild(dot);
    tab.appendChild(document.createTextNode(part.label));

    tab.addEventListener("click", () => onSelect(part.id));

    tabBar.appendChild(tab);
  });

  return tabBar;
}
