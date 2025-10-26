import { ProbotOctokit } from "probot";

const regex = /0x[a-fA-F0-9]{64}/;

export function transaction(str) {
  return regex.test(str);
}

export function extractWallet(str) {
  return str.match(regex)[0];
}

export function findWalletInBody(str = "") {
  const m = str.match(regex);
  return m ? m[0] : null;
}

export function findWalletInComments(author, comments) {
  for (const c of comments) {
    if (c.user.login !== author) continue;
    const m = c.body.match(regex);
    if (m) return m[0];
  }
  return null;
}

export function findWalletTag(comments) {
  for (const c of comments) {
    const m = c.body.match(/<!--wallet:(0x[a-fA-F0-9]{64})-->/);
    if (m) return m[1];
  }
  return null;
}
