# Règles de codage — caisse-secours-solo

## Tailles (strict)
- Composant : ≤ 150 lignes. Au-delà → extraire sous-composant ou hook.
- Module `lib` : ≤ 200 lignes, un seul sujet (SRP).
- Fonction : ≤ 30 lignes, un seul niveau d'abstraction.

## Séparation
- `store/` seul parle à `persist`. UI et composants passent par la façade `lib/storage.ts` (DIP).
- Pas de logique métier dans les composants. Pas de SQL/JSON brut hors `store/`.

## Style
- Noms explicites, zéro abréviation. Zéro commentaire qui paraphrase.
- Zéro style inline sauf valeur vraiment dynamique. Zéro `!important` hors reset.
- Dates toujours ISO. Entrées validées aux frontières (formulaires, imports, patchs).

## Erreurs
- Toute erreur vue par l'utilisateur remonte en toast. Aucun `catch` silencieux.
- Erreur technique = log + message utilisateur simple.

## Dette
- Non référencé = supprimé (git garde l'historique). Pas de code « pour plus tard ».
- Un commit = un sujet, build vert (`npm run build` inclut le typecheck).
