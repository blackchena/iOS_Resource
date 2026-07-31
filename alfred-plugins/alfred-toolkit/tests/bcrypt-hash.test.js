import { describe, it, expect } from 'vitest';
import bcrypt from 'bcryptjs';
import { handle, validate } from '../tools/bcrypt-hash.js';

describe('bcrypt-hash tool', () => {
  it('should reject empty input', () => {
    expect(validate('   ')).toMatchObject({ strategy: 'reject' });
  });

  it('should generate a bcrypt hash that verifies against the input', async () => {
    const [item] = await handle('correct horse battery staple');

    expect(item.uid).toBe('bcrypt-hashed');
    expect(item.arg).toMatch(/^\$2[aby]\$10\$[./A-Za-z0-9]{53}$/);
    await expect(bcrypt.compare('correct horse battery staple', item.arg)).resolves.toBe(true);
  });

  it('should generate a different salt for repeated hashing', async () => {
    const first = (await handle('same input'))[0].arg;
    const second = (await handle('same input'))[0].arg;

    expect(first).not.toBe(second);
  });
});
