import app from "./app";
import { env } from "./config/env";
import { connectDatabase, disconnectDatabase } from "./config/database";

async function main(): Promise<void> {
  await connectDatabase();

  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`RideFlow API listening on http://localhost:${env.port}`);
  });

  const shutdown = async (): Promise<void> => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("Failed to start RideFlow API:", error);
  process.exit(1);
});
