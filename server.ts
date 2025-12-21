import index from "./index.html";
import apostles from "./apostles.html";
import viz from "./viz.html";

console.log("🇨🇭 Starting SwissVote Demo Server...");

Bun.serve({
  port: 3000,
  routes: {
    "/": index,
    "/apostles.html": apostles,
    "/viz.html": viz,
  },
  development: {
    hmr: true,
    console: true,
  },
  fetch(req) {
    const url = new URL(req.url);

    // Serve pages
    if (url.pathname === "/") {
      return index(req);
    }
    if (url.pathname === "/apostles.html") {
      return apostles(req);
    }
    if (url.pathname === "/viz.html") {
      return viz(req);
    }

    return new Response("Not Found", { status: 404 });
  },
});

console.log("✨ SwissVote Demo running at http://localhost:3000");
console.log("🏠 Landing Page:     http://localhost:3000");
console.log("🗳️  Apostles Demo:   http://localhost:3000/apostles.html");
console.log("🎨 3D Visualization: http://localhost:3000/viz.html");
