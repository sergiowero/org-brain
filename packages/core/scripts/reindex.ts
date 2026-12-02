import { defaultDbPath, EMBED_MODEL, reindexEmbeddings } from "../src/index.ts";

console.log(`Reindexando embeddings (${EMBED_MODEL}) en ${defaultDbPath()} …`);
const written = await reindexEmbeddings((done, total) => {
  if (done % 10 === 0 || done === total) process.stdout.write(`\r${done}/${total}`);
});
console.log(`\n${written} embeddings actualizados.`);
