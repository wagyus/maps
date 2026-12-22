import { X509Certificate } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import selfsigned from 'selfsigned';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Returns this computer's own certificate, which is kept so that phones only
 * warn about it once. It's replaced when it's about to expire, or when it
 * doesn't cover all of `addresses`.
 */
export async function getCertificate(
  dir: string,
  addresses: readonly string[],
): Promise<{ key: string; cert: string }> {
  const keyFile = path.join(dir, 'key.pem');
  const certFile = path.join(dir, 'cert.pem');
  if (isUsable(keyFile, certFile, addresses)) {
    return {
      key: fs.readFileSync(keyFile, 'utf8'),
      cert: fs.readFileSync(certFile, 'utf8'),
    };
  }
  const notBeforeDate = new Date(Date.now() - DAY_MS);
  const pems = await selfsigned.generate(
    [{ name: 'commonName', value: 'ATS GPS' }],
    {
      keyType: 'ec',
      algorithm: 'sha256',
      notBeforeDate,
      // phones refuse certificates that are valid for much longer than a year.
      notAfterDate: new Date(notBeforeDate.getTime() + 390 * DAY_MS),
      extensions: [
        { name: 'basicConstraints', cA: false },
        { name: 'extKeyUsage', serverAuth: true },
        {
          name: 'subjectAltName',
          altNames: [
            { type: 2 as const, value: 'localhost' },
            { type: 7 as const, ip: '127.0.0.1' },
            ...addresses.map(ip => ({ type: 7 as const, ip })),
          ],
        },
      ],
    },
  );
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(keyFile, pems.private);
  fs.writeFileSync(certFile, pems.cert);
  return { key: pems.private, cert: pems.cert };
}

function isUsable(
  keyFile: string,
  certFile: string,
  addresses: readonly string[],
): boolean {
  if (!fs.existsSync(keyFile) || !fs.existsSync(certFile)) {
    return false;
  }
  try {
    const cert = new X509Certificate(fs.readFileSync(certFile));
    return (
      Date.parse(cert.validTo) - Date.now() > 7 * DAY_MS &&
      addresses.every(address => cert.checkIP(address))
    );
  } catch {
    return false;
  }
}
