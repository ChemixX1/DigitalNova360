// Compila Nova Pagos sin Android Studio: descarga herramientas abiertas a movil/.herramientas,
// comprueba sus sumas SHA-256 y deja el APK firmado en movil/nova-pagos.apk
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const VERSION = { code: 1, name: "1.0" };
const here = dirname(fileURLToPath(import.meta.url));
const tools = join(here, ".herramientas"),
  work = join(here, ".trabajo");
const os = { win32: "windows", linux: "linux", darwin: "osx" }[
  process.platform
];
const google = "https://dl.google.com/dl/android/maven2/com/android/tools/";
const files = {
  aapt2: [
    google + `build/aapt2/9.5.3-16666295/aapt2-9.5.3-16666295-${os}.jar`,
    {
      windows:
        "0cca28660dd8f8ac75c28023c14e929392e6d094ddac1564945d6ceca8fc6df8",
      linux: "fa1014cb1431622d292ef55ba870e75882ea19987bec541698b912f446a2d08f",
      osx: "a43df4c45549e8a877a8d61b130ee255669eec8a36064f2fc8cd58206457f2a3",
    }[os],
  ],
  apksig: [
    google + "build/apksig/9.5.3/apksig-9.5.3.jar",
    "7ae2e5980c77d853e3513074ee7c822bbdcdcde1668889d17faa7fe8bc8aa821",
  ],
  r8: [
    google + "r8/9.6.3/r8-9.6.3.jar",
    "1b6a1ae2e088c7821256c71e1e5df7b0d0b1e4ed397bede779bfe116754895ac",
  ],
  android: [
    "https://repo1.maven.org/maven2/org/robolectric/android-all/15-robolectric-13954326/android-all-15-robolectric-13954326.jar",
    "e17105f6c432357e6bb278a527f8e848d01fc56ccee01be77725bea23d871990",
  ],
};
const jdkWindows = [
  "https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jdk_x64_windows_hotspot_21.0.13.1_2.zip",
  "bbebea1469996b276683c9299c227b294f85c847039c82633218186a4ad4fbf2",
];

const sha256 = async (file) => {
  const h = createHash("sha256");
  await pipeline(createReadStream(file), h);
  return h.digest("hex");
};
async function download([url, sum]) {
  const file = join(tools, decodeURIComponent(url.split("/").pop()));
  if (existsSync(file) && (await sha256(file)) === sum) return file;
  console.log("Descargando " + url.split("/").pop());
  const r = await fetch(url);
  if (!r.ok) throw new Error("No se pudo descargar " + url);
  await pipeline(Readable.fromWeb(r.body), createWriteStream(file + ".parte"));
  if ((await sha256(file + ".parte")) !== sum) {
    rmSync(file + ".parte");
    throw new Error("La suma de verificación no coincide: " + url);
  }
  renameSync(file + ".parte", file);
  return file;
}
function run(exe, args, quiet = false, cwd = here) {
  const r = spawnSync(exe, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 5e7,
  });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error([exe, r.stdout, r.stderr].join("\n"));
  if (!quiet && (r.stdout + r.stderr).trim())
    console.log((r.stdout + r.stderr).trim());
  return r.stdout;
}
const walk = (dir, end) =>
  readdirSync(dir, { recursive: true })
    .map((f) => join(dir, f))
    .filter((f) => f.endsWith(end));

mkdirSync(tools, { recursive: true });
const lib = Object.fromEntries(
  await Promise.all(
    Object.entries(files).map(async ([k, v]) => [k, await download(v)]),
  ),
);

// JDK: el del sistema si es 17 o superior, si no uno portátil en Windows
const suffix = os === "windows" ? ".exe" : "";
let home = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin") : "";
if (!home || !existsSync(join(home, "javac" + suffix))) {
  const find = () =>
    readdirSync(tools).find(
      (f) => f.startsWith("jdk-") && statSync(join(tools, f)).isDirectory(),
    );
  if (!find()) {
    if (os !== "windows")
      throw new Error("Instala un JDK 17 o superior y define JAVA_HOME");
    run(join(process.env.SystemRoot, "System32", "tar.exe"), [
      "-xf",
      await download(jdkWindows),
      "-C",
      tools,
    ]);
  }
  home = join(tools, find(), "bin");
}
const java = (name) => join(home, name + suffix);

rmSync(work, { recursive: true, force: true });
for (const d of ["gen", "clases", "dex", "aapt2"])
  mkdirSync(join(work, d), { recursive: true });
const aapt = join(work, "aapt2", "aapt2" + suffix);
run(
  java("jar"),
  ["--extract", "--file", lib.aapt2, "aapt2" + suffix],
  false,
  join(work, "aapt2"),
);
if (os !== "windows") run("chmod", ["+x", aapt]);

console.log("Compilando");
run(aapt, [
  "compile",
  "--dir",
  join(here, "app/res"),
  "-o",
  join(work, "res.zip"),
]);
const base = join(work, "base.apk");
run(aapt, [
  "link",
  "-I",
  lib.android,
  "--manifest",
  join(here, "app/AndroidManifest.xml"),
  "-o",
  base,
  "--java",
  join(work, "gen"),
  "--min-sdk-version",
  "26",
  "--target-sdk-version",
  "34",
  "--version-code",
  String(VERSION.code),
  "--version-name",
  VERSION.name,
  join(work, "res.zip"),
]);
run(java("javac"), [
  "--release",
  "11",
  "-Xlint:all,-options,-classfile,-serial",
  "-encoding",
  "UTF-8",
  "-cp",
  lib.android,
  "-d",
  join(work, "clases"),
  ...walk(join(here, "app/java"), ".java"),
  ...walk(join(work, "gen"), ".java"),
]);
run(java("java"), [
  "-cp",
  lib.r8,
  "com.android.tools.r8.D8",
  "--release",
  "--min-api",
  "26",
  "--lib",
  lib.android,
  "--lib",
  dirname(home),
  "--output",
  join(work, "dex"),
  ...walk(join(work, "clases"), ".class"),
]);
run(java("jar"), [
  "--update",
  "--no-manifest",
  "--file",
  base,
  "-C",
  join(work, "dex"),
  "classes.dex",
]);

// La firma identifica a la app: con otra firma Android no permite actualizarla
const sign = resolve(here, "../.data/firma");
const store = join(sign, "nova-pagos.p12"),
  pass = join(sign, "clave.txt");
if (!existsSync(store)) {
  mkdirSync(sign, { recursive: true });
  writeFileSync(pass, randomBytes(24).toString("base64url"), { mode: 0o600 });
  run(
    java("keytool"),
    [
      "-genkeypair",
      "-alias",
      "nova",
      "-keyalg",
      "RSA",
      "-keysize",
      "3072",
      "-validity",
      "10950",
      "-storetype",
      "PKCS12",
      "-keystore",
      store,
      "-storepass:file",
      pass,
      "-dname",
      "CN=Digital Nova360",
    ],
    true,
  );
  console.log(
    "Firma nueva en " + relative(process.cwd(), store) + ", guarda una copia",
  );
}
const apk = join(here, "nova-pagos.apk");
run(java("java"), [
  "-cp",
  lib.apksig,
  join(here, "Firmar.java"),
  base,
  apk,
  store,
  pass,
]);
const info = run(aapt, ["dump", "badging", apk], true);
console.log(
  info
    .split("\n")
    .filter((l) =>
      /^(package|sdkVersion|targetSdk|uses-permission|application-label:|launchable)/.test(
        l,
      ),
    )
    .join("\n"),
);
console.log(
  "\nAPK listo: " +
    relative(process.cwd(), apk) +
    ", " +
    Math.round(statSync(apk).size / 1024) +
    " KB\nSHA-256 " +
    (await sha256(apk)),
);
