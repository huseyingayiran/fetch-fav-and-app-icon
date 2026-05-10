import { showUI } from "@create-figma-plugin/utilities";
import type { PluginMessage } from "./types";

export default function () {
  showUI({ width: 380, height: 520 });

  figma.ui.onmessage = async (msg: PluginMessage) => {
    if (msg.type === "CLOSE") {
      figma.closePlugin();
      return;
    }

    if (msg.type === "NOTIFY") {
      figma.notify(msg.message);
      return;
    }

    if (msg.type === "INSERT_SVG") {
      try {
        const node = figma.createNodeFromSvg(msg.svg);
        node.name = msg.name;
        centerInViewport(node);
        figma.currentPage.selection = [node];
        figma.viewport.scrollAndZoomIntoView([node]);
        figma.notify(`Inserted "${msg.name}"`);
      } catch (e) {
        figma.notify(`Failed to insert SVG: ${e instanceof Error ? e.message : String(e)}`, {
          error: true,
        });
      }
      return;
    }

    if (msg.type === "INSERT") {
      try {
        const image = figma.createImage(msg.bytes);
        const rect = figma.createRectangle();
        rect.name = msg.name;
        rect.resize(msg.width, msg.height);
        rect.fills = [{ type: "IMAGE", imageHash: image.hash, scaleMode: "FIT" }];
        centerInViewport(rect);
        figma.currentPage.selection = [rect];
        figma.viewport.scrollAndZoomIntoView([rect]);
        figma.notify(`Inserted "${msg.name}"`);
      } catch (e) {
        figma.notify(`Failed to insert image: ${e instanceof Error ? e.message : String(e)}`, {
          error: true,
        });
      }
      return;
    }
  };
}

function centerInViewport(node: SceneNode) {
  const center = figma.viewport.center;
  node.x = center.x - node.width / 2;
  node.y = center.y - node.height / 2;
  figma.currentPage.appendChild(node);
}
