// handlers/onInstall.js

import fs from "fs";
import path from "path";
import { isGitSuiInstalled } from "../utils/setupCheck.js";

export default (app) => {
  return async function onInstall(context) {
    const repos = context.payload.repositories || [];

    app.log.info(`🚀 Git-Sui installed on ${repos.length} repo(s)`);

    for (const repo of repos) {
      const [owner, repoName] = repo.full_name.split("/");

      const already = await isGitSuiInstalled(context.octokit, owner, repoName);
      if (already) continue;

      const { data: repoInfo } = await context.octokit.repos.get({
        owner,
        repo: repoName,
      });
      const defaultBranch = repoInfo.default_branch;

      const { data: refData } = await context.octokit.git.getRef({
        owner,
        repo: repoName,
        ref: `heads/${defaultBranch}`,
      });

      const latestSha = refData.object.sha;

      // create branch
      try {
        await context.octokit.git.createRef({
          owner,
          repo: repoName,
          ref: `refs/heads/git-sui-setup`,
          sha: latestSha,
        });
      } catch (e) {
        if (e.status !== 422) throw e;
      }

      const files = {
        ".git-sui.yml": readTemplate("git-sui-config.yml"),
        ".github/workflows/git-sui-payout.yml":
          readTemplate("git-sui-payout.yml"),
        ".github/workflows/git-sui-setup.yml":
          readTemplate("git-sui-setup.yml"),
      };

      for (const pathName in files) {
        const content = Buffer.from(files[pathName], "utf8").toString("base64");
        await context.octokit.repos.createOrUpdateFileContents({
          owner,
          repo: repoName,
          path: pathName,
          message: "Add Git-Sui templates",
          content,
          branch: "git-sui-setup",
        });
      }

      await context.octokit.pulls.create({
        owner,
        repo: repoName,
        head: "git-sui-setup",
        base: defaultBranch,
        title: "🚀 Git-Sui Setup",
        body: `
Thanks for installing Git-Sui!

Before merging, add this repo secret:

- \`SUI_MNEMONIC\` (12-word Sui wallet mnemonic)

After merging ✅ Git-Sui will automatically start paying contributors.
`,
      });
    }
  };
};

function readTemplate(templateName) {
  const __dirname = path.dirname(new URL(import.meta.url).pathname);
  return fs.readFileSync(
    path.join(__dirname, "..", "templates", templateName),
    "utf8"
  );
}
