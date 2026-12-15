// App Links Android : viewz.fr/u/slug ouvre l'app si elle est installée.
// ANDROID_CERT_SHA256 = empreinte(s) SHA-256 du certificat de signature Play
// (Play Console > Intégrité de l'app), séparées par des virgules.
export function GET() {
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  return Response.json(fingerprints.length ? [{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: "com.hiden.viewz", sha256_cert_fingerprints: fingerprints },
  }] : []);
}
