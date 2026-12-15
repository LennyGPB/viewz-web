// Liens universels iOS : viewz.fr/u/slug (QR des cartes de danseur) ouvre l'app
// si elle est installée. APPLE_TEAM_ID = Team ID du compte Apple Developer.
export function GET() {
  const teamId = process.env.APPLE_TEAM_ID;
  const appIds = teamId ? [`${teamId}.com.hiden.viewz`] : [];
  return Response.json({
    applinks: {
      details: [{ appIDs: appIds, components: [{ "/": "/u/*", comment: "Cartes de danseur" }] }],
    },
  });
}
