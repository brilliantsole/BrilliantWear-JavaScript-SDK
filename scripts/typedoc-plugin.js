// TypeDoc plugin for the API reference (npm run docs, typedoc.json): links the reference and the examples both ways.
//
// - "Browser Only" / "Node Only" labels on what only one build has: the names src/index.browser.ts and
//   src/index.node.ts export themselves, besides everything in src/index.ts.
// - @demo <example folder>...: links an item to live examples, e.g. "@demo display-text-new" in a doc comment.
// - Every class, function and constant gets a "Live examples" list of the examples that use it (as BW.<name>), found
//   by reading examples/, so the lists stay current without being maintained by hand.
// - An "Examples" page (in the Documents menu): every example, linked, with the SDK items it uses, linked back here.
//
// Example links are relative (docs/ and examples/ are side by side in the site), so they work both with
// "npm run dev" and on GitHub Pages.

import fs from "node:fs";
import path from "node:path";
import { Application, Comment, CommentTag, Converter, PageEvent, ReflectionKind } from "typedoc";

const root = process.cwd();
const examplesFolder = path.join(root, "examples");
const examplesPageTitle = "Examples";
/** at most this many examples in an item's "Live examples" list (the Examples page has them all) */
const maxListedExamples = 12;

// PLATFORMS
/** the names an entry file exports itself (not the ones from `export * from`) */
function ownExportNames(file) {
  const code = fs.readFileSync(path.join(root, file), "utf8");
  const names = new Set();
  for (const [, list] of code.matchAll(/^export\s+(?:type\s+)?\{([^}]*)\}|^export\s*\{([^}]*)\}/gm).map((match) => [match[0], match[1] ?? match[2]])) {
    for (const part of list.split(",")) {
      const name = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop();
      if (name) names.add(name);
    }
  }
  return names;
}

// EXAMPLES
const skippedFolders = new Set(["node_modules", "external", "_to_delete", "utils"]);

/** examples/<path>/index.html → { name: "<path>", title, files }, for every example (nested ones too, e.g. app-hub/apps/basic) */
function findExamples() {
  const examples = [];
  const visit = (folder) => {
    const entries = fs.readdirSync(folder, { withFileTypes: true });
    const isExample = entries.some((entry) => entry.isFile() && entry.name == "index.html");
    if (isExample) {
      const html = fs.readFileSync(path.join(folder, "index.html"), "utf8");
      const title = html.match(/<title>([^<|]*)/i)?.[1].trim() || path.basename(folder);
      examples.push({ name: path.relative(examplesFolder, folder).replaceAll(path.sep, "/"), folder, title });
    }
    for (const entry of entries) {
      if (entry.isDirectory() && !skippedFolders.has(entry.name) && !entry.name.startsWith(".")) {
        visit(path.join(folder, entry.name));
      }
    }
  };
  visit(examplesFolder);
  return examples;
}

/** the BW.<name>s an example's own files use (not its nested examples', not vendored libraries) */
function namesUsedBy(example, exampleFolders) {
  const names = new Set();
  const read = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const entryPath = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        if (!skippedFolders.has(entry.name) && !entry.name.startsWith(".") && !exampleFolders.has(entryPath)) read(entryPath);
        continue;
      }
      if (!/\.(js|mjs|html)$/.test(entry.name) || entry.name.endsWith(".min.js")) continue;
      if (fs.statSync(entryPath).size > 400_000) continue;
      const code = fs.readFileSync(entryPath, "utf8");
      // (not in strings, e.g. a "BW.Recordings" localStorage key)
      for (const [, name] of code.matchAll(/(?<!["'`])\bBW\.([A-Za-z_$][\w$]*)/g)) names.add(name);
    }
  };
  read(example.folder);
  return names;
}

// LINKS
// (written as markdown links with placeholder addresses, made relative to each page when it's written)
const exampleLink = (name) => `[${name}](bwexample:${name})`;
const apiLink = (name) => `[\`${name}\`](bwapi:${name})`;

/** @param {Application} app */
export function load(app) {
  app.internationalization.addTranslations("en", { tag_demo: "Live examples" });

  const examples = findExamples();
  const exampleNames = new Set(examples.map((example) => example.name));
  const exampleFolders = new Set(examples.map((example) => example.folder));
  /** BW.<name> → the examples using it */
  const examplesUsing = new Map();
  for (const example of examples) {
    example.names = namesUsedBy(example, exampleFolders);
    for (const name of example.names) {
      if (!examplesUsing.has(name)) examplesUsing.set(name, []);
      examplesUsing.get(name).push(example.name);
    }
  }

  // the @demo tag, and the generated Examples page
  app.on(Application.EVENT_BOOTSTRAP_END, () => {
    const blockTags = app.options.getValue("blockTags");
    if (!blockTags.includes("@demo")) app.options.setValue("blockTags", [...blockTags, "@demo"]);
    const modifierTags = app.options.getValue("modifierTags");
    app.options.setValue("modifierTags", [...new Set([...modifierTags, "@browserOnly", "@nodeOnly"])]);

    const page = [
      "---",
      `title: ${examplesPageTitle}`,
      "---",
      "",
      "# Examples",
      "",
      "Each example is a page you can open and copy: its `index.html` loads the SDK by name, through an import map",
      "(see [Getting Started](bwapi:getting-started)), and its script uses `BW` the same way your code would.",
      "",
      "Below, each example with the SDK items it uses (as `BW.<name>`). Every item's page lists its examples too.",
      "",
      ...examples.map((example) => {
        const used = [...example.names].sort((a, b) => a.localeCompare(b)).map(apiLink);
        return `- **${exampleLink(example.name)}** ${example.title != example.name ? `(${example.title})` : ""}${used.length > 0 ? `: ${used.join(", ")}` : ""}`;
      }),
      "",
    ].join("\n");
    // (inside the repo: TypeDoc fails to find documents whose only common folder with the others is "/")
    const pagePath = path.join(root, "node_modules", ".cache", "brilliantwear-docs", "examples.md");
    fs.mkdirSync(path.dirname(pagePath), { recursive: true });
    fs.writeFileSync(pagePath, page);
    app.options.setValue("projectDocuments", [...app.options.getValue("projectDocuments"), pagePath]);
  });

  app.converter.on(Converter.EVENT_RESOLVE_END, (context) => {
    const project = context.project;
    const browserOnly = ownExportNames("src/index.browser.ts");
    const nodeOnly = ownExportNames("src/index.node.ts");

    for (const reflection of project.getReflectionsByKind(ReflectionKind.All)) {
      if (reflection.parent != project) continue;

      // platforms
      const platformTag = browserOnly.has(reflection.name) ? "@browserOnly" : nodeOnly.has(reflection.name) ? "@nodeOnly" : undefined;
      if (platformTag) {
        reflection.comment ??= new Comment();
        reflection.comment.modifierTags.add(platformTag);
      }

      // live examples: @demo, then the examples using it
      const demoTags = [reflection.comment, ...(reflection.signatures ?? []).map((signature) => signature.comment)]
        .flatMap((comment) => comment?.blockTags ?? [])
        .filter((tag) => tag.tag == "@demo");
      const listed = [];
      for (const tag of demoTags) {
        for (const name of Comment.combineDisplayParts(tag.content).split(/[\s,]+/).filter(Boolean)) {
          if (!exampleNames.has(name)) {
            app.logger.warn(`@demo ${name} (on ${reflection.getFriendlyFullName()}): there's no examples/${name}/index.html`);
            continue;
          }
          listed.push(name);
        }
      }
      const using = (examplesUsing.get(reflection.name) ?? []).filter((name) => !listed.includes(name));
      const all = [...listed, ...using];
      if (all.length == 0) continue;

      const shown = all.slice(0, maxListedExamples).map(exampleLink).join(", ");
      const more = all.length > maxListedExamples ? `, and [${all.length - maxListedExamples} more](bwapi:examples)` : "";
      // (a function's comment is on its signature)
      const owner = reflection.signatures?.[0] ?? reflection;
      owner.comment ??= new Comment();
      owner.comment.blockTags = owner.comment.blockTags.filter((tag) => tag.tag != "@demo");
      owner.comment.blockTags.push(new CommentTag("@demo", [{ kind: "text", text: shown + more }]));
    }
  });

  // placeholder links → relative links, on each page
  /** everything the entry files export, documented or not (e.g. BW.Font, opentype.js's type) */
  const exportedNames = new Set(
    ["src/index.ts", "src/index.browser.ts", "src/index.node.ts"].flatMap((file) => [...ownExportNames(file)]),
  );
  const unknownNames = new Set();
  app.renderer.on(PageEvent.END, (page) => {
    if (!page.contents) return;
    const depth = page.url.split("/").length - 1;
    const toSiteRoot = "../".repeat(depth + 1);
    const router = app.renderer.router;
    const project = page.project;
    page.contents = page.contents
      .replace(/href="bwexample:([^"]+)"/g, (_, name) => `href="${toSiteRoot}examples/${name}/"`)
      .replace(/<a href="bwapi:([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g, (link, name, attributes, text) => {
        // (an SDK item by name, or a page by its title in lower-case-with-dashes, e.g. "getting-started")
        const target =
          project.getChildByName(name) ??
          project
            .getReflectionsByKind(ReflectionKind.Document)
            .find((document) => document.name.toLowerCase().replaceAll(" ", "-") == name);
        if (!target || !router.hasUrl(target)) {
          if (!exportedNames.has(name)) unknownNames.add(name);
          return text;
        }
        return `<a href="${router.relativeUrl(page.model, target)}"${attributes}>${text}</a>`;
      });
  });
  app.renderer.on("endRender", () => {
    if (unknownNames.size > 0) {
      app.logger.warn(`examples use BW.${[...unknownNames].sort().join(", BW.")}, which the SDK doesn't have (any more?)`);
    }
  });
}
