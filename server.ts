import index from "./index.html";
import apostles from "./apostles.html";
import viz from "./viz.html";
import realistic from "./realistic.html";

console.log("🇨🇭 Starting SwissVote Demo Server...");

Bun.serve({
  port: 3000,
  routes: {
    "/": index,
    "/apostles.html": apostles,
    "/viz.html": viz,
    "/realistic.html": realistic,
  },
  development: {
    hmr: true,
    console: true,
  },
});

console.log("✨ SwissVote Demo running at http://localhost:3000");
console.log("🏠 Landing Page:     http://localhost:3000");
console.log("🗳️  Apostles Demo:   http://localhost:3000/apostles.html");
console.log("🎨 3D Visualization: http://localhost:3000/viz.html");
console.log("📋 Realistic Demo:   http://localhost:3000/realistic.html");
