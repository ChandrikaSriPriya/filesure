'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { issueAndSendOtp, verifyOtpCode } = require('../src/services/otpService');
const {
  OTP_CONFIG,
  generateSixDigitOtp,
  hashOtp,
  safeCompareHash,
} = require('../src/utils/otpHelpers');
const { buildOtpEmailContent } = require('../src/utils/emailTemplate');

const PEPPER = 'test-pepper-secret-0123456789abcdef-secure';

/**
 * Minimal in-memory mock of Firebase Admin Auth + Firestore transactions
 * so every OTP rule can be verified deterministically without live secrets.
 */
function createMockAdmin({ users = [] } = {}) {
  const userMap = new Map(users.map((u) => [u.email, { ...u }]));
  const collections = new Map();

  function getDoc(colName, docId) {
    const key = `${colName}/${docId}`;
    return collections.get(key);
  }

  function setDoc(colName, docId, value, merge = false) {
    const key = `${colName}/${docId}`;
    if (merge && collections.has(key)) {
      collections.set(key, { ...collections.get(key), ...value });
    } else {
      collections.set(key, { ...value });
    }
  }

  function deleteDoc(colName, docId) {
    collections.delete(`${colName}/${docId}`);
  }

  const db = {
    collection(colName) {
      return {
        doc(docId) {
          return {
            colName,
            docId,
            async delete() {
              deleteDoc(colName, docId);
            },
            async set(val, opts) {
              setDoc(colName, docId, val, Boolean(opts?.merge));
            },
          };
        },
      };
    },
    async runTransaction(fn) {
      const tx = {
        async get(ref) {
          const data = getDoc(ref.colName, ref.docId);
          return {
            exists: data !== undefined,
            data: () => data,
          };
        },
        set(ref, val) {
          setDoc(ref.colName, ref.docId, val, false);
        },
        update(ref, partial) {
          setDoc(ref.colName, ref.docId, partial, true);
        },
        delete(ref) {
          deleteDoc(ref.colName, ref.docId);
        },
      };
      return fn(tx);
    },
  };

  const auth = {
    async getUserByEmail(email) {
      const u = userMap.get(email);
      if (!u) {
        const err = new Error('User not found');
        err.code = 'auth/user-not-found';
        throw err;
      }
      return { ...u };
    },
    async updateUser(uid, updates) {
      for (const u of userMap.values()) {
        if (u.uid === uid) {
          Object.assign(u, updates);
          return { ...u };
        }
      }
      throw new Error('UID not found');
    },
  };

  const admin = {
    firestore: {
      FieldValue: {
        serverTimestamp: () => 'SERVER_TIMESTAMP',
      },
    },
  };

  return { admin, auth, db, getDoc, userMap };
}

test('generates cryptographically random 6-digit OTPs and stores salted HMAC hashes only', async () => {
  const seen = new Set();
  for (let i = 0; i < 100; i += 1) {
    const code = generateSixDigitOtp();
    assert.match(code, /^\d{6}$/);
    seen.add(code);
  }
  assert.ok(seen.size > 95);

  const hashA = hashOtp('123456', 'uid_1', PEPPER);
  const hashB = hashOtp('123456', 'uid_2', PEPPER);
  assert.ok(!hashA.includes('123456'));
  assert.ok(safeCompareHash(hashA, hashOtp('123456', 'uid_1', PEPPER)));
  assert.ok(!safeCompareHash(hashA, hashB));
});

test('email template includes OTP, expiry, app name, and escapes HTML', () => {
  const mail = buildOtpEmailContent({
    otp: '654321',
    appName: 'CompanyStory',
    recipientName: '<img src=x onerror=alert(1)>',
    expiryMinutes: 5,
  });
  assert.ok(mail.subject.includes('654321'));
  assert.ok(mail.html.includes('6 5 4 3 2 1'));
  assert.ok(mail.html.includes('5 minutes'));
  assert.ok(!mail.html.includes('<img'));
});

test('full OTP lifecycle: send -> wrong attempts -> valid verify -> reuse blocked -> emailVerified true', async () => {
  const mock = createMockAdmin({
    users: [{ uid: 'u1', email: 'alice@gmail.com', displayName: 'Alice', emailVerified: false }],
  });
  const sentEmails = [];
  const t0 = 1_700_000_000_000;

  const sendRes = await issueAndSendOtp('alice@gmail.com', {
    adminClient: mock,
    pepper: PEPPER,
    now: t0,
    otpGenerator: () => '482913',
    mailer: async (payload) => sentEmails.push(payload),
  });

  assert.equal(sendRes.success, true);
  assert.equal(sendRes.otp, undefined, 'Plain OTP must NEVER be returned in API response');
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, 'alice@gmail.com');

  const stored = mock.getDoc('emailOtps', 'u1');
  assert.ok(stored && stored.otpHash && !JSON.stringify(stored).includes('482913'));

  // Incorrect OTP decrements attempts
  await assert.rejects(
    () =>
      verifyOtpCode('alice@gmail.com', '000000', {
        adminClient: mock,
        pepper: PEPPER,
        now: t0 + 10_000,
      }),
    /4 attempts remaining/
  );

  // Correct OTP verifies and sets emailVerified: true via Admin SDK
  const verifyRes = await verifyOtpCode('alice@gmail.com', '482913', {
    adminClient: mock,
    pepper: PEPPER,
    now: t0 + 20_000,
  });
  assert.equal(verifyRes.verified, true);
  assert.equal(mock.userMap.get('alice@gmail.com').emailVerified, true);
  assert.equal(mock.getDoc('emailOtps', 'u1'), undefined, 'OTP doc must be deleted after success');

  // Re-calling send/verify for already verified user returns alreadyVerified safely
  const already = await verifyOtpCode('alice@gmail.com', '482913', {
    adminClient: mock,
    pepper: PEPPER,
    now: t0 + 30_000,
  });
  assert.equal(already.alreadyVerified, true);
});

test('expired OTP is rejected (410) and deleted', async () => {
  const mock = createMockAdmin({
    users: [{ uid: 'u2', email: 'bob@gmail.com', displayName: 'Bob', emailVerified: false }],
  });
  const t0 = 1_700_000_000_000;

  await issueAndSendOtp('bob@gmail.com', {
    adminClient: mock,
    pepper: PEPPER,
    now: t0,
    otpGenerator: () => '112233',
    mailer: async () => {},
  });

  await assert.rejects(
    () =>
      verifyOtpCode('bob@gmail.com', '112233', {
        adminClient: mock,
        pepper: PEPPER,
        now: t0 + OTP_CONFIG.EXPIRY_MS + 1000,
      }),
    (err) => err.statusCode === 410 && /expired/i.test(err.message)
  );
  assert.equal(mock.getDoc('emailOtps', 'u2'), undefined);
});

test('5 incorrect attempts invalidate the OTP (429)', async () => {
  const mock = createMockAdmin({
    users: [{ uid: 'u3', email: 'carol@gmail.com', displayName: 'Carol', emailVerified: false }],
  });
  const t0 = 1_700_000_000_000;

  await issueAndSendOtp('carol@gmail.com', {
    adminClient: mock,
    pepper: PEPPER,
    now: t0,
    otpGenerator: () => '998877',
    mailer: async () => {},
  });

  for (let i = 0; i < 4; i += 1) {
    await assert.rejects(
      () =>
        verifyOtpCode('carol@gmail.com', '123456', {
          adminClient: mock,
          pepper: PEPPER,
          now: t0 + 1000,
        }),
      (err) => err.statusCode === 400
    );
  }

  await assert.rejects(
    () =>
      verifyOtpCode('carol@gmail.com', '123456', {
        adminClient: mock,
        pepper: PEPPER,
        now: t0 + 2000,
      }),
    (err) => err.statusCode === 429 && /invalidated/i.test(err.message)
  );
  assert.equal(mock.getDoc('emailOtps', 'u3'), undefined);
});

test('resend cooldown (30s) and hourly rate limit (6/hr) are enforced and old OTP invalidated', async () => {
  const mock = createMockAdmin({
    users: [{ uid: 'u4', email: 'dan@gmail.com', displayName: 'Dan', emailVerified: false }],
  });
  let currentCode = '111111';
  const t0 = 1_700_000_000_000;

  await issueAndSendOtp('dan@gmail.com', {
    adminClient: mock,
    pepper: PEPPER,
    now: t0,
    otpGenerator: () => currentCode,
    mailer: async () => {},
  });

  // Immediate resend blocked by 30s cooldown
  await assert.rejects(
    () =>
      issueAndSendOtp('dan@gmail.com', {
        adminClient: mock,
        pepper: PEPPER,
        now: t0 + 5_000,
        otpGenerator: () => '222222',
        mailer: async () => {},
      }),
    (err) => err.statusCode === 429 && /wait/i.test(err.message)
  );

  // Resend after 31s succeeds and replaces prior OTP
  currentCode = '222222';
  await issueAndSendOtp('dan@gmail.com', {
    adminClient: mock,
    pepper: PEPPER,
    now: t0 + 31_000,
    otpGenerator: () => currentCode,
    mailer: async () => {},
  });

  // Old code must now fail
  await assert.rejects(
    () =>
      verifyOtpCode('dan@gmail.com', '111111', {
        adminClient: mock,
        pepper: PEPPER,
        now: t0 + 35_000,
      }),
    (err) => err.statusCode === 400
  );

  // Exhaust remaining 4 sends within the hour (total 6 allowed)
  for (let i = 2; i < OTP_CONFIG.MAX_SENDS_PER_WINDOW; i += 1) {
    await issueAndSendOtp('dan@gmail.com', {
      adminClient: mock,
      pepper: PEPPER,
      now: t0 + (i + 1) * 40_000,
      otpGenerator: () => '333333',
      mailer: async () => {},
    });
  }

  // 7th send within 1 hour blocked
  await assert.rejects(
    () =>
      issueAndSendOtp('dan@gmail.com', {
        adminClient: mock,
        pepper: PEPPER,
        now: t0 + 7 * 40_000,
        otpGenerator: () => '444444',
        mailer: async () => {},
      }),
    (err) => err.statusCode === 429 && /too many/i.test(err.message)
  );
});
