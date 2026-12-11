import { Role } from '../common/enums/role.enum';
import { AdminBootstrapService, isUniqueViolation } from './admin-bootstrap.service';

const config = (values: Record<string, string>) => ({ get: (key: string) => values[key] }) as never;

describe('isUniqueViolation', () => {
  it('recognises the PostgreSQL unique-key error, plain or wrapped by TypeORM', () => {
    expect(isUniqueViolation({ code: '23505' })).toBe(true);
    expect(isUniqueViolation({ driverError: { code: '23505' } })).toBe(true);
    expect(isUniqueViolation({ code: '23503' })).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
  });
});

describe('AdminBootstrapService', () => {
  const env = { SUPERADMIN_EMAIL: 'owner@example.com', SUPERADMIN_PASSWORD: 'a-long-password-1' };

  function repo(overrides: Record<string, unknown> = {}) {
    return {
      findOneBy: jest.fn().mockResolvedValue(null),
      existsBy: jest.fn().mockResolvedValue(false),
      create: jest.fn((v: unknown) => v),
      save: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    };
  }

  it('does nothing when the variables are not set', async () => {
    const users = repo();
    await new AdminBootstrapService(users as never, config({})).onApplicationBootstrap();
    expect(users.findOneBy).not.toHaveBeenCalled();
  });

  it('creates the superadmin when the email is new', async () => {
    const users = repo();
    await new AdminBootstrapService(users as never, config(env)).onApplicationBootstrap();
    expect(users.save).toHaveBeenCalledTimes(1);
  });

  it('does not crash when another replica created the account first', async () => {
    const users = repo({
      findOneBy: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 1, role: Role.SUPERADMIN }),
      save: jest.fn().mockRejectedValue({ code: '23505' }),
    });
    await expect(
      new AdminBootstrapService(users as never, config(env)).onApplicationBootstrap(),
    ).resolves.toBeUndefined();
    expect(users.save).toHaveBeenCalledTimes(1);
    expect(users.findOneBy).toHaveBeenCalledTimes(2);
  });

  it('still fails on any other database error', async () => {
    const users = repo({ save: jest.fn().mockRejectedValue(new Error('connection lost')) });
    await expect(
      new AdminBootstrapService(users as never, config(env)).onApplicationBootstrap(),
    ).rejects.toThrow('connection lost');
  });
});
