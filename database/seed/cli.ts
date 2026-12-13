import { seedDatabase } from './index';

seedDatabase()
  .then(() => {
    process.stdout.write('[Seed] Local seed data is ready.\n');
  })
  .catch(() => {
    process.stderr.write(
      '[Seed] Failed. Check the local database and seed environment settings.\n',
    );
    process.exitCode = 1;
  });
