import { AssetManager } from "./assets.js";
import { Game } from "./game.js";

async function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("Missing #game-canvas element");
  }

  const assets = new AssetManager();
  await assets.loadAll();

  const game = new Game(canvas, assets);
  game.start();
}

bootstrap().catch((err) => {
  console.error("Failed to launch go652: Ceramic Anemometer:", err);
});
