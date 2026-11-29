// Régénère le bloc "Mis à jour récemment" du README entre les marqueurs RECENT.
// Avec GH_TOKEN (PAT voyant tous les dépôts) : publics + privés.
// Sans GH_TOKEN : dépôts publics seulement.
import { readFileSync, writeFileSync } from "node:fs";

const USER = "lighscent";
const TOP = 4;
const IGNORE = new Set(["lighscent"]); // dépôts jamais listés ici

const token = process.env.GH_TOKEN;
const url = token
  ? "https://api.github.com/user/repos?affiliation=owner&per_page=100&sort=pushed"
  : `https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`;

const res = await fetch(url, {
  headers: {
    accept: "application/vnd.github+json",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  },
});
if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);

const rows = (await res.json())
  .filter((r) => r.owner.login === USER && !r.fork && !r.archived && !IGNORE.has(r.name))
  .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at))
  .slice(0, TOP)
  .map((r) => {
    const label = r.private ? `**${r.name}**` : `**[${r.name}](${r.html_url})**`;
    const desc = (r.description ?? "").replace(/\s+/g, " ").trim();
    const site = /^https?:\/\//.test(r.homepage ?? "") ? ` · [site](${r.homepage.trim()})` : "";
    const date = new Date(r.pushed_at).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      timeZone: "Europe/Paris",
    });
    return `- ${label}${desc ? ` — ${desc}` : ""}${site} · \`${date}\``;
  });

if (!rows.length) throw new Error("Aucun dépôt récupéré, README laissé intact.");

const path = "README.md";
const readme = readFileSync(path, "utf8");
const eol = readme.includes("\r\n") ? "\r\n" : "\n";
const block = ["<!-- RECENT:START -->", ...rows, "<!-- RECENT:END -->"].join(eol);
const next = readme.replace(/<!-- RECENT:START -->[\s\S]*?<!-- RECENT:END -->/, () => block);

if (next === readme) {
  console.log("Liste déjà à jour.");
} else {
  writeFileSync(path, next);
  console.log(`Liste mise à jour (${rows.length} dépôts).`);
}
