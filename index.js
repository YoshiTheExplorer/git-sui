// index.js
import prOpen from "./handlers/prOpen.js";
import prComments from "./handlers/prComments.js";
import prMerge from "./handlers/prMerge.js";
import onInstall from "./handlers/onInstall.js";

export default (app) => {
  app.log.info("✅ Git-Sui loaded");
  app.on("installation.created", onInstall(app));
  app.on("pull_request.opened", prOpen(app));
  app.on("issue_comment.created", prComments(app));
  app.on("pull_request.closed", prMerge(app));
};
