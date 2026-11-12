import { DatabaseService } from '../dist/database/database.service.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes('@'))
  throw new Error('Usage: npm run admin:promote -- existing-user@example.com');
const db = new DatabaseService();
try {
  await db.$connect();
  await db.$transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { email } });
    if (!user.isActive || !user.passwordHash)
      throw new Error('Register an active password-based account first');
    await tx.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
    await tx.session.deleteMany({ where: { userId: user.id } });
  });
  console.log(
    'Administrator access granted. Sign in again to create a new session.',
  );
} finally {
  await db.$disconnect();
}
