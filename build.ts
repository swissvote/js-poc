// Build script for GitHub Pages
import { mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";

console.log("🏗️  Building SwissVote for GitHub Pages...\n");

// Clean dist folder
if (existsSync("./dist")) {
  await rm("./dist", { recursive: true });
}
await mkdir("./dist", { recursive: true });

console.log("📦 Building bundles...");

// Build apostles.tsx
const apostlesBuild = await Bun.build({
  entrypoints: ["./apostles.tsx"],
  outdir: "./dist",
  target: "browser",
  minify: true,
  sourcemap: "external",
});

if (!apostlesBuild.success) {
  console.error("❌ Apostles build failed:");
  apostlesBuild.logs.forEach((log) => console.error(log));
  process.exit(1);
}

// Build viz.tsx
const vizBuild = await Bun.build({
  entrypoints: ["./viz.tsx"],
  outdir: "./dist",
  target: "browser",
  minify: true,
  sourcemap: "external",
});

if (!vizBuild.success) {
  console.error("❌ Viz build failed:");
  vizBuild.logs.forEach((log) => console.error(log));
  process.exit(1);
}

console.log("📄 Copying and updating HTML files...");

// Copy landing page (index.html) - no modifications needed
const indexHtml = await Bun.file("./index.html").text();
await Bun.write("./dist/index.html", indexHtml);

// Copy animations.js (used by index.html)
const animationsJs = await Bun.file("./animations.js").text();
await Bun.write("./dist/animations.js", animationsJs);

// Copy realistic.html - no modifications needed
const realisticHtml = await Bun.file("./realistic.html").text();
await Bun.write("./dist/realistic.html", realisticHtml);

// Copy apostles.html with updated script path
const apostlesHtml = await Bun.file("./apostles.html").text();
const updatedApostlesHtml = apostlesHtml.replace(
  '<script type="module" src="./apostles.tsx"></script>',
  '<script type="module" src="./apostles.js"></script>'
);
await Bun.write("./dist/apostles.html", updatedApostlesHtml);

// Copy viz.html with updated script path
const vizHtml = await Bun.file("./viz.html").text();
const updatedVizHtml = vizHtml.replace(
  '<script type="module" src="./viz.tsx"></script>',
  '<script type="module" src="./viz.js"></script>'
);
await Bun.write("./dist/viz.html", updatedVizHtml);

// Create .nojekyll file to disable Jekyll processing on GitHub Pages
await Bun.write("./dist/.nojekyll", "");

console.log("\n✅ Build complete!");
console.log("📁 Output: ./dist/");
console.log("\nFiles:");
console.log("  - index.html (Landing Page)");
console.log("  - animations.js (Landing Page Animations)");
console.log("  - realistic.html (Realistic Voting Demo)");
console.log("  - apostles.html (Interactive Voting Demo)");
console.log("  - viz.html (3D Visualization)");
console.log("  - apostles.js");
console.log("  - viz.js");
console.log("  - .nojekyll");
console.log("\n🚀 Ready for GitHub Pages deployment!");
console.log("\nTo preview locally:");
console.log("  bun run preview");
console.log("  Then visit: http://localhost:8000");
