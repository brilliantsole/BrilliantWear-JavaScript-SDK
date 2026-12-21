// HTTPS for the server examples' pages: phone browsers only give pages their motion sensors (and other features) over
// HTTPS, and a page served from another computer on the network isn't one unless it's HTTPS.
//
// With your own certificate (eg from mkcert, which the phone can trust, so there's no warning), pass its files.
// Without one, a self-signed certificate is made the first time (with openssl) and kept in `folder`: the browser warns
// about it once, on each device ("not private" / "not secure": continue anyway).

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** this computer's addresses on its networks (IPv4), eg ["192.168.1.20"]: what a phone on the same network opens */
export function getNetworkAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((address) => address && address.family == "IPv4" && !address.internal)
    .map((address) => address.address);
}

/**
 * The certificate for HTTPS: `certFile` and `keyFile` when given, otherwise a self-signed one in `folder` (made the
 * first time, for localhost, this computer's name and its network addresses - made again when an address is new)
 * @param {object} options
 * @param {string} options.folder where the self-signed certificate is kept
 * @param {string} [options.certFile]
 * @param {string} [options.keyFile]
 * @returns {{ cert: Buffer, key: Buffer }}
 */
export function getCertificate({ folder, certFile, keyFile }) {
  if (certFile || keyFile) {
    if (!certFile || !keyFile) {
      throw Error("give both --cert and --key");
    }
    return { cert: readFileSync(certFile), key: readFileSync(keyFile) };
  }

  certFile = path.join(folder, "cert.pem");
  keyFile = path.join(folder, "key.pem");
  const namesFile = path.join(folder, "names.json");
  const names = ["localhost", os.hostname(), ...getNetworkAddresses(), "127.0.0.1"];
  const previousNames = existsSync(namesFile) ? JSON.parse(readFileSync(namesFile, "utf8")) : [];
  if (existsSync(certFile) && existsSync(keyFile) && names.every((name) => previousNames.includes(name))) {
    return { cert: readFileSync(certFile), key: readFileSync(keyFile) };
  }

  console.log(`making a self-signed certificate in ${folder}...`);
  mkdirSync(folder, { recursive: true });
  const allNames = [...new Set([...previousNames, ...names])];
  const isAddress = (name) => /^[\d.]+$/.test(name);
  // (a config file rather than -addext: macOS's openssl, LibreSSL, takes it too)
  const configFile = path.join(folder, "openssl.cnf");
  writeFileSync(
    configFile,
    [
      "[req]",
      "distinguished_name = dn",
      "x509_extensions = ext",
      "prompt = no",
      "[dn]",
      "CN = Brilliant Wear server example",
      "[ext]",
      "subjectAltName = " + allNames.map((name) => (isAddress(name) ? `IP:${name}` : `DNS:${name}`)).join(","),
      "basicConstraints = CA:FALSE",
      "keyUsage = digitalSignature, keyEncipherment",
      "extendedKeyUsage = serverAuth",
      "",
    ].join("\n"),
  );
  try {
    execFileSync(
      "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-days",
        "825",
        "-keyout",
        keyFile,
        "-out",
        certFile,
        "-config",
        configFile,
      ],
      { stdio: "pipe" },
    );
  } catch (error) {
    throw Error(
      `couldn't make a certificate with openssl (${error.message.split("\n")[0]}): install openssl, or give your own with --cert and --key`,
    );
  }
  writeFileSync(namesFile, JSON.stringify(allNames));
  return { cert: readFileSync(certFile), key: readFileSync(keyFile) };
}
