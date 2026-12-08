import { createApp } from './app.module';
async function main() {
  const app = await createApp();
  await app.listen(
    Number(process.env.PORT ?? 3917),
    process.env.HOST ?? '0.0.0.0',
  );
  console.log('Wallet listening on ' + (await app.getUrl()));
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
