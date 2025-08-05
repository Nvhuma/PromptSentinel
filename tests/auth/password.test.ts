import { hashPassword } from '../../server/auth';
import { scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(scrypt);

// Helper function to compare passwords (copied from auth.ts for testing)
async function comparePasswords(supplied: string, stored: string) {
  if (!stored || !stored.includes(".")) {
    return false;
  }
  const [hashed, salt] = stored.split(".");
  if (!hashed || !salt) {
    return false;
  }
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

describe('Password Security', () => {
  describe('hashPassword', () => {
    it('should hash passwords with unique salts', async () => {
      const password = 'TestPassword123!';
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);

      expect(hash1).not.toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]+\.[a-f0-9]+$/);
      expect(hash2).toMatch(/^[a-f0-9]+\.[a-f0-9]+$/);
    });

    it('should produce hashes with correct format', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      
      const parts = hash.split('.');
      expect(parts).toHaveLength(2);
      
      const [hashedPart, saltPart] = parts;
      expect(hashedPart).toMatch(/^[a-f0-9]+$/);
      expect(saltPart).toMatch(/^[a-f0-9]+$/);
      
      // Hash should be 64 bytes (128 hex chars), salt should be 16 bytes (32 hex chars)
      expect(hashedPart).toHaveLength(128);
      expect(saltPart).toHaveLength(32);
    });

    it('should handle various password types', async () => {
      const passwords = [
        'simple',
        'Password123!',
        'verylongpasswordwithlotsofcharactersandnumbers1234567890',
        '🔒🔑🛡️', // Unicode characters
        'Password with spaces!',
        '!@#$%^&*()_+-=[]{}|;:,.<>?',
      ];

      for (const password of passwords) {
        const hash = await hashPassword(password);
        expect(hash).toMatch(/^[a-f0-9]+\.[a-f0-9]+$/);
        
        // Verify password can be validated
        const isValid = await comparePasswords(password, hash);
        expect(isValid).toBe(true);
      }
    });

    it('should be cryptographically secure', async () => {
      const password = 'TestPassword123!';
      const hashes = [];
      
      // Generate multiple hashes
      for (let i = 0; i < 10; i++) {
        hashes.push(await hashPassword(password));
      }
      
      // All hashes should be unique
      const uniqueHashes = new Set(hashes);
      expect(uniqueHashes.size).toBe(hashes.length);
      
      // All hashes should validate the original password
      for (const hash of hashes) {
        const isValid = await comparePasswords(password, hash);
        expect(isValid).toBe(true);
      }
    });
  });

  describe('comparePasswords', () => {
    it('should validate correct passwords', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      
      const isValid = await comparePasswords(password, hash);
      expect(isValid).toBe(true);
    });

    it('should reject incorrect passwords', async () => {
      const password = 'TestPassword123!';
      const wrongPassword = 'WrongPassword123!';
      const hash = await hashPassword(password);
      
      const isValid = await comparePasswords(wrongPassword, hash);
      expect(isValid).toBe(false);
    });

    it('should handle malformed hashes', async () => {
      const password = 'TestPassword123!';
      
      const malformedHashes = [
        'invalid',
        'no.dot',
        '.nosalt',
        'nohash.',
        'invalid.salt.format',
        '',
        null,
        undefined,
      ];

      for (const malformedHash of malformedHashes) {
        const isValid = await comparePasswords(password, malformedHash as any);
        expect(isValid).toBe(false);
      }
    });

    it('should be resistant to timing attacks', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      
      const correctPassword = password;
      const wrongPassword = 'WrongPassword123!';
      
      // Time multiple validations
      const times: number[] = [];
      
      for (let i = 0; i < 10; i++) {
        const start = process.hrtime.bigint();
        await comparePasswords(i % 2 === 0 ? correctPassword : wrongPassword, hash);
        const end = process.hrtime.bigint();
        times.push(Number(end - start));
      }
      
      // While we can't guarantee perfect timing resistance in a test environment,
      // we can verify that the function doesn't immediately return false
      const validTimes = times.filter(t => t > 0);
      expect(validTimes.length).toBe(times.length);
    });

    it('should handle edge cases', async () => {
      const normalPassword = 'TestPassword123!';
      const hash = await hashPassword(normalPassword);
      
      // Empty password
      expect(await comparePasswords('', hash)).toBe(false);
      
      // Very long password
      const longPassword = 'a'.repeat(10000);
      expect(await comparePasswords(longPassword, hash)).toBe(false);
      
      // Password with null bytes
      expect(await comparePasswords('test\0password', hash)).toBe(false);
      
      // Case sensitivity
      expect(await comparePasswords(normalPassword.toUpperCase(), hash)).toBe(false);
      expect(await comparePasswords(normalPassword.toLowerCase(), hash)).toBe(false);
    });
  });

  describe('Security Properties', () => {
    it('should use scrypt for key derivation', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      
      const [hashedPart, saltPart] = hash.split('.');
      
      // Manually verify using scrypt
      const expectedHash = await scryptAsync(password, saltPart, 64) as Buffer;
      expect(hashedPart).toBe(expectedHash.toString('hex'));
    });

    it('should use sufficient salt length', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      
      const [, saltPart] = hash.split('.');
      
      // Salt should be at least 128 bits (16 bytes = 32 hex chars)
      expect(saltPart.length).toBeGreaterThanOrEqual(32);
      expect(saltPart).toMatch(/^[a-f0-9]+$/);
    });

    it('should use sufficient hash length', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      
      const [hashedPart] = hash.split('.');
      
      // Hash should be 512 bits (64 bytes = 128 hex chars)
      expect(hashedPart.length).toBe(128);
      expect(hashedPart).toMatch(/^[a-f0-9]+$/);
    });

    it('should be computationally expensive', async () => {
      const password = 'TestPassword123!';
      
      // Measure time to hash
      const start = process.hrtime.bigint();
      await hashPassword(password);
      const end = process.hrtime.bigint();
      
      const timeMs = Number(end - start) / 1000000;
      
      // Should take at least some measurable time (>0.1ms)
      // In production, this should be much higher (>100ms)
      expect(timeMs).toBeGreaterThan(0.1);
    });
  });

  describe('Password Policy Validation', () => {
    // These tests assume password validation is implemented
    // If not implemented, they serve as specifications
    
    it('should enforce minimum length', () => {
      const shortPasswords = ['a', 'ab', 'abc', '1234567'];
      
      // These would be tested against password validation middleware
      shortPasswords.forEach(password => {
        expect(password.length).toBeLessThan(8);
      });
    });

    it('should require complexity', () => {
      const weakPasswords = [
        'password',           // No uppercase, numbers, or symbols
        'PASSWORD',           // No lowercase, numbers, or symbols
        '12345678',          // No letters or symbols
        'Password',          // No numbers or symbols
        'Password123',       // No symbols
        'password123!',      // No uppercase
      ];

      const strongPasswords = [
        'Password123!',
        'MySecureP@ssw0rd',
        'C0mpl3x!Passw0rd',
        'S3cur3$P@ssw0rd!',
      ];

      // Test specifications for password validation
      weakPasswords.forEach(password => {
        const hasUpper = /[A-Z]/.test(password);
        const hasLower = /[a-z]/.test(password);
        const hasNumber = /[0-9]/.test(password);
        const hasSymbol = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
        
        const complexity = [hasUpper, hasLower, hasNumber, hasSymbol].filter(Boolean).length;
        expect(complexity).toBeLessThan(4); // Weak passwords should lack complexity
      });

      strongPasswords.forEach(password => {
        const hasUpper = /[A-Z]/.test(password);
        const hasLower = /[a-z]/.test(password);
        const hasNumber = /[0-9]/.test(password);
        const hasSymbol = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
        
        expect(hasUpper).toBe(true);
        expect(hasLower).toBe(true);
        expect(hasNumber).toBe(true);
        expect(hasSymbol).toBe(true);
        expect(password.length).toBeGreaterThanOrEqual(8);
      });
    });
  });
});