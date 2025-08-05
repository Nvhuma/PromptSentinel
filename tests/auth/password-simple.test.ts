import { scrypt, randomBytes, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(scrypt);

// Simple hash function for testing
async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

// Simple compare function for testing
async function comparePasswords(supplied: string, stored: string) {
  if (!stored || !stored.includes(".")) {
    return false;
  }
  const [hashed, salt] = stored.split(".");
  if (!hashed || !salt) {
    return false;
  }
  
  try {
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    
    // Ensure buffers are same length before comparing
    if (hashedBuf.length !== suppliedBuf.length) {
      return false;
    }
    
    return timingSafeEqual(hashedBuf, suppliedBuf);
  } catch (error) {
    // Invalid hex or other errors
    return false;
  }
}

describe('Password Security Basic Tests', () => {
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
      ];

      for (const malformedHash of malformedHashes) {
        const isValid = await comparePasswords(password, malformedHash);
        expect(isValid).toBe(false);
      }
    });
  });
});