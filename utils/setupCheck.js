// utils/setupCheck.js

export async function isGitSuiInstalled(octokit, owner, repo) {
  try {
    await octokit.repos.getContent({
      owner,
      repo,
      path: ".git-sui.yml",
    });
    return true; // ✅ file exists
  } catch (err) {
    return false; // missing
  }
}
