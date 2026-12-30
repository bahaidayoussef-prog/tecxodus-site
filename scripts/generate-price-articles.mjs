// Generates the "3PL prices", "AMMPS costs" and "logistics news" articles from editorial/prix-3pl/ and editorial/actu-2027/.
// Every amount written as {{expression}} is computed from tarifs.json.
// Usage: node scripts/generate-price-articles.mjs && node scripts/move-blog-to-www.mjs && node scripts/check-blog-move.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'editorial', 'prix-3pl');
const BLOG = path.join(ROOT, 'blog');
const WWW = 'https://www.tecxodus.com/blog/';
const SUB = 'https://blog.tecxodus.com/';
// Each batch keeps its publication date.
const BATCHES = [
  { files: ['prospects-2027/articles-1.txt', 'prospects-2027/articles-2.txt'], date: '2026-12-30', dateFr: '30 décembre 2026', label: 'Votre projet' },
  { files: ['transport-2027/articles-1.txt', 'transport-2027/articles-2.txt'], date: '2026-12-29', dateFr: '29 décembre 2026', label: 'Transport au Maroc' },
  { files: ['actu-2027/articles-1.txt', 'actu-2027/articles-2.txt'], date: '2026-12-29', dateFr: '29 décembre 2026', label: 'Fin 2026' },
  { files: ['prix-3pl/articles.txt'], date: '2026-12-28', dateFr: '28 décembre 2026', label: 'Prix en DH' },
];
const HUB = 'tarifs-prestations-3pl-maroc-grille';
const AMMPS_HUB = 'importation-produits-sante-ammps';

const CLUSTERS = {
  prix: { tag: 'Contrats et prix 3PL', ctaT: 'Vous voulez un prix sur vos volumes ?', ctaP: 'Envoyez vos palettes en stock, vos réceptions, vos commandes et les opérations souhaitées. Tecxodus revient avec un chiffrage poste par poste.', wa: 'Bonjour Tecxodus, je souhaite un chiffrage pour une prestation logistique.' },
  ammps: { tag: 'Réglementation AMMPS', ctaT: 'Vous importez des cosmétiques ou des dispositifs médicaux ?', ctaP: 'Tecxodus réceptionne, étiquette et stocke vos produits à Casablanca avec un suivi par lot. Envoyez vos références, vos volumes et vos conditions de conservation.', wa: 'Bonjour Tecxodus, j’importe des cosmétiques ou des dispositifs médicaux et je cherche un chiffrage de stockage.' },
};
CLUSTERS.actu = { tag: 'Actualité logistique', ctaT: 'Un arrivage, un stock ou des commandes à organiser ?', ctaP: 'Décrivez vos produits, vos volumes et vos dates. Tecxodus étudie la réception, le stockage et la préparation à Casablanca.', wa: 'Bonjour Tecxodus, j’ai un besoin de réception, de stockage ou de préparation à Casablanca.' };
CLUSTERS.transport = { tag: 'Transport et livraison', ctaT: 'Des palettes ou un camion à faire partir ?', ctaP: 'Envoyez les villes, le nombre de palettes, le poids et la date. Tecxodus répond avec un prix, avec ses propres camions ou un transporteur partenaire.', wa: 'Bonjour Tecxodus, je souhaite un prix pour un transport de marchandises.' };
// Buyer situations: title, text, WhatsApp message and service page are set per article (cq, cp, wa, svc).
CLUSTERS.projet = { tag: 'Solutions par activité' };
const SOURCES = {
  baro: ['https://www.tecxodus.com/barometre-prix-logistique-maroc/', 'Baromètre Tecxodus : tarifs et prix logistiques relevés au Maroc'],
  arrete: ['https://maroctl.com/routier/transport-de-marchandises/lois-et-reglements-transport-de-marchandises/arrete-n-1744-03-contrat-type-de-transport-routier-de-marchandises/', 'Arrêté n° 1744-03 : contrats types du transport routier de marchandises (texte repris par MarocTL)'],
  contrat: ['https://maroctl.com/routier/transport-de-marchandises/transport-national-international-de-marchandises/contrat-de-transport-routier-de-marchandise/', 'MarocTL : droits et obligations dans le contrat de transport'],
  poids: ['https://maroctl.com/routier/code-de-la-route/poids-et-dimensions-des-vehicules/', 'MarocTL : poids et dimensions des véhicules au Maroc'],
  transm: ['https://www.transmartic.com/blog/rentabilite-pme-transport-10-camions-au-maroc-pl-type-chiffre-2026', 'Transmartic : prix au kilomètre et coûts d’une entreprise de transport au Maroc en 2026'],
  fresh: ['https://www.freshtrack.ma/en/blog/road-transport-morocco/', 'FreshTrack : repères de prix par trajet en 2026 (en anglais)'],
  zirax: ['https://www.zirax.ma/transport-et-livraison-palettes/', 'Zirax : tarif d’une palette de Casablanca à Marrakech'],
  ziraxcam: ['https://www.zirax.ma/location-camion-avec-chauffeurs-qualite-delais-et-couts/', 'Zirax : camion avec chauffeur, prix de Casablanca à Marrakech'],
  goserv: ['https://goservice.ma/transport', 'GoService : tarifs affichés de véhicules avec chauffeur et péages'],
  cathedis: ['https://cathedis.ma/fr/tarifs/', 'Cathedis : tarifs de livraison au départ de Casablanca'],
  forcelog: ['https://forcelog.ma/tarifs-colis/', 'ForceLog : tarifs de livraison de colis par ville'],
  lf27: ['https://lematin.ma/economie/la-loi-de-finances-2027-entre-en-vigueur-voici-ce-qui-change-des-janvier/381201', 'Le Matin : la loi de finances 2027 publiée, ce qui change dès janvier'],
  hesplf: ['https://fr.hespress.com/499495-plf-2027-des-telephones-aux-produits-alimentaires-les-nouvelles-mesures-douanieres-et-fiscales-validees.html', 'Hespress : les mesures douanières et fiscales validées en commission'],
  tqplf: ['https://telquel.ma/2026/10/23/plf-2027-petroliers-voitures-de-luxe-et-importateurs-paieront-plus_2014746', 'TelQuel, 23 octobre 2026 : la version initiale du projet'],
  efact: ['https://lematin.ma/economie/facturation-electronique-au-maroc-la-plateforme-de-la-dgi-est-prete/380274', 'Le Matin, décembre 2026 : la plateforme de facturation électronique est prête'],
  efactcal: ['https://fr.le360.ma/economie/facturation-electronique-le-detail-du-calendrier-de-mise-en-place_2EQSNG2DTVB6PGBBHQ6OCFT6CY/', 'Le360 : le calendrier envisagé pour la facturation électronique'],
  nador: ['https://industries.ma/nador-west-med-le-prince-heritier-moulay-el-hassan-lance-les-operations-du-premier-terminal-a-conteneurs/', 'Industrie du Maroc : lancement du premier terminal de Nador West Med'],
  porte4: ['https://lematin.ma/economie/port-de-casablanca-la-porte-n4-ouverte-la-nuit-des-ce-vendredi/365828', 'Le Matin, septembre 2026 : la porte n° 4 ouverte la nuit'],
  trafic: ['https://ecoactu.ma/port-de-casablanca-les-importations-representent-75-du-trafic-total/', 'EcoActu : trafic du port de Casablanca au premier semestre 2026'],
  cadences: ['https://fr.le360.ma/economie/port-de-casablanca-une-nouvelle-doctrine-du-desengorgement_V3SPOT4U4NDNPGUETGXI2W33EQ/', 'Le360, octobre 2026 : cadences minimales au port de Casablanca'],
  casa24: ['https://fr.le360.ma/economie/officiel-le-port-de-casablanca-adopte-le-24h24-la-porte-4-rouverte-de-nuit_Y7VKCMRZ6JEV5JWGGJAAHOY5G4/', 'Le360, juin 2026 : ouverture de nuit et navires en attente'],
  maersk: ['https://fr.le360.ma/economie/maersk-contourne-la-congestion-de-casablanca-en-misant-sur-laxe-ferroviaire-tanger-casablanca_YYVTAYCIVRG6JDSOBUQ2CUTROI/', 'Le360 : Maersk mise sur l’axe ferroviaire Tanger-Casablanca'],
  fretma: ['https://fr.hespress.com/493876-transport-maritime-les-importateurs-marocains-paient-jusqua-1-000-dollars-de-plus-que-leurs-homologues-europeens.html', 'Hespress : les tarifs maritimes Asie-Maroc de MSC, Maersk et CMA CGM'],
  ajot: ['https://www.ajot.com/news/growing-shipping-capacity-putting-pressure-on-european-freight-rates-with-further-easing-expected-in-2027', 'AJOT, décembre 2026 : perspectives du fret conteneurisé en 2027 (en anglais)'],
  drewry: ['https://www.drewry.co.uk/supply-chain-advisors/red-sea-diversion-tracker', 'Drewry : suivi des passages par Suez et le cap de Bonne-Espérance (en anglais)'],
  cny: ['https://suaidglobal.com/fr/insights/chinese-new-year-shipping/', 'Suaid Global : dates et estimations pour le Nouvel An chinois 2027'],
  docship: ['https://docshipper.fr/transport-logistique/surestaries-detention-conteneur-comment-eviter-contester-facture/', 'DocShipper : surestaries, détention et magasinage'],
  congest: ['https://fr.le360.ma/economie/congestion-portuaire-retards-et-surcouts-quand-meteo-et-geopolitique-compliquent-la-logistique_ION77YLYPZD5POWLDZWHUY3XN4/', 'Le360 : congestion portuaire, retards et surcoûts au Maroc'],
  gasoil: ['https://lematin.ma/economie/prix-des-carburants-le-gasoil-baisse-de-52-centimes-lessence-stable/381286', 'Le Matin, 16 décembre 2026 : baisse du prix du gasoil'],
  indexation: ['https://fr.le360.ma/economie/carburants-une-hausse-attendue-le-15-mars-laide-aux-transporteurs-de-nouveau-sur-la-table_43VPZ26GN5BL3IJY2A2NPB26TE/', 'Le360, mars 2026 : l’indexation des tarifs du transport en suspens'],
  eu3: ['https://commission.europa.eu/news-and-media/news/ensuring-fairness-and-safety-eur3-customs-duty-low-value-parcels-2026-06-29_fr', 'Commission européenne : le droit de douane de 3 euros'],
  eu3fr: ['https://www.douane.gouv.fr/fiche/droit-de-douane-forfaitaire-de-3-euros-sur-les-ventes-distance-de-biens-importes', 'Douane française : droit forfaitaire et frais de traitement'],
  bladi: ['https://www.bladi.net/europe-ajoute-nouveaux-frais-colis-achetes-maroc,123561.html', 'Bladi.net : les nouveaux frais sur les colis achetés au Maroc'],
  ppwrec: ['https://www.ecommerce-nation.fr/ppwr-emballages-ecommerce-recyclables/', 'E-Commerce Nation : ce qui s’applique depuis le 12 août 2026'],
  ppwrti: ['https://www.techniques-ingenieur.fr/actualite/articles/application-du-reglement-ppwr-des-2026-quels-changements-pour-lindustrie-de-lemballage-159299/', 'Techniques de l’Ingénieur : l’application du règlement PPWR'],
  ppwreu: ['https://environment.ec.europa.eu/topics/waste-and-recycling/packaging-waste_en', 'Commission européenne : emballages et déchets d’emballages (en anglais)'],
  dppeu: ['https://single-market-economy.ec.europa.eu/single-market/digital-product-passport/textile-apparel_en', 'Commission européenne : le passeport numérique du textile (en anglais)'],
  dppma: ['https://fr.hespress.com/476568-textile-le-maroc-se-prepare-au-passeport-numerique-exige-par-leurope.html', 'Hespress : le Maroc se prépare au passeport numérique du textile'],
  chinelm: ['https://lematin.ma/economie/exportations-vers-la-chine-comment-beneficier-de-droits-de-douane-a-0/376733', 'Le Matin, novembre 2026 : les conditions du droit à 0 % en Chine'],
  chinech: ['https://www.challenge.ma/?p=327265', 'Challenge, 27 novembre 2026 : Chine-Maroc, le tarif zéro'],
  chinehe: ['https://fr.hespress.com/497267-chine-a-droits-nuls-les-ecueils-qui-font-perdre-la-preference.html', 'Hespress : les erreurs qui font perdre la préférence'],
  tuv: ['https://www.tuv.com/market-access-services/fr/certification-filter/verification-of-conformity-morocco', 'TÜV Rheinland : vérification de la conformité pour le Maroc'],
  sgs: ['https://www.sgs.com/en-ma/services/kingdom-of-morocco-product-conformity-assessment-pca', 'SGS : évaluation de la conformité des produits au Maroc (en anglais)'],
  achats16: ['https://industries.ma/achats-au-maroc-78-des-entreprises-anticipent-une-hausse-de-leurs-approvisionnements-locaux-a-lhorizon-2029/', 'Industrie du Maroc : premiers résultats du baromètre AMCA et UM6P'],
  ia24: ['https://medias24.com/2026/06/25/enquete-medias24-ladoption-de-lia-gagne-du-terrain-chez-les-entreprises-marocaines-sondees-2-2-1708841/', 'Médias24, juin 2026 : enquête sur l’IA dans les entreprises marocaines'],
  dge: ['https://www.entreprises.gouv.fr/la-dge/publications/adoption-de-lia-guide-pour-la-filiere-logistique-et-transport-de-marchandises', 'Direction générale des Entreprises (France) : guide de l’IA pour la logistique'],
  raas: ['https://www.cleverence.com/articles/3pl-business-fr/warehouse-robotics-roi-costs-payback-real-benefits-4926/', 'Cleverence : coûts et retour sur investissement de la robotique d’entrepôt'],
  robotsma: ['https://lematin.ma/economie/hotels-hopitaux-commerces-les-robots-gagnent-du-terrain-au-maroc/360692', 'Le Matin : les robots gagnent du terrain au Maroc'],
  delais: ['https://upsilon-consulting.com/delais-de-paiement-au-maroc/', 'Upsilon Consulting : délais de paiement et loi 69-21'],
  bamcartes: ['https://ecoactu.ma/hausse-de-20-du-nombre-des-paiements-par-cartes-bancaires/', 'EcoActu : les paiements par carte et en ligne en 2025'],
  bamrapport: ['https://www.bkam.ma/content/download/852741/9198194/Rapport%20annuel%20DSSMP%202025.pdf', 'Bank Al-Maghrib : rapport annuel 2025 sur les moyens de paiement (PDF)'],
  interchange: ['https://fr.hespress.com/480898-480898.html', 'Hespress, juillet 2026 : baisse du plafond des frais d’interchange'],
  amdl: ['https://ecoactu.ma/logistique-amdl-porte-a-500-hectares-zones/', 'EcoActu : 500 hectares de zones logistiques en développement'],
  hubmaroc: ['https://lematin.ma/economie/le-maroc-redessine-sa-carte-logistique-infrastructures-digitalisation/345372', 'Le Matin, mai 2026 : la carte logistique du Maroc'],
  smig: ['https://medias24.com/2026/09/07/smig-a-5-000-dh-jusquou-leconomie-peut-elle-suivre-1750129/', 'Médias24 : SMIG à 17,92 DH par heure depuis le 1er janvier 2026'],
  cleiss: ['https://www.cleiss.fr/docs/cotisations/maroc.html', 'CLEISS : cotisations sociales au Maroc, part patronale'],
  maroctl: ['https://maroctl.com/logistique/stocks-et-supply-chain/location-dentrepot-comment-choisir/', 'MarocTL : loyers d’entrepôts au Maroc par classe et par ville'],
  marsa: ['https://fr.scribd.com/document/862143511/Tarifs-Publics-2024-par-Prestation-TC3-Port-de-Casablanca-0', 'Marsa Maroc : tarifs publics 2025, terminal TC3, port de Casablanca (copie du document)'],
  jcd: ['https://www.jcd-logistique.fr/tarifs-logistique-e-commerce/', 'JCD Logistique : tarifs publics d’un logisticien français'],
  hellopro: ['https://conseils.hellopro.fr/combien-coute-un-service-de-conditionnement-3233.html', 'HelloPro : coût d’un service de conditionnement en France'],
  tarifammps: ['https://www.ammps.gov.ma/pages/tarification', 'AMMPS : tarification officielle des services'],
  circcosm: ['https://www.anrac.gov.ma/fr/wp-content/uploads/sites/2/2023/11/CIRCULAIRE-N%C2%B0771-du-25.10.2023-relative-aux-produits-cosmetiques-et-dhygiene-corporelle.pdf', 'Circulaire n° 771 du 25 octobre 2023 sur les produits cosmétiques et d’hygiène corporelle (PDF)'],
  tarkhiss: ['https://lematin.ma/nation/sante-les-demarches-denregistrement-des-produits-desormais-digitalisees/337604', 'Le Matin, 31 mars 2026 : lancement de la plateforme TARKHISS'],
  loi8412: ['https://www.sante.gov.ma/Reglementation/REGLEMENTATIONAPPLICABLEAUPRODUITSDESANTE/84-12.pdf', 'Loi n° 84-12 relative aux dispositifs médicaux'],
  matinguide: ['https://lematin.ma/societe/lagence-marocaine-du-medicament-serre-la-vis-sur-le-marche-de-cosmetiques/359451', 'Le Matin, 30 avril 2026 : le guide de l’AMMPS sur les cosmétiques'],
};
const IMAGES = {
  operations: 'Opérations logistiques dans un entrepôt', stockage: 'Palettes stockées sur rayonnage en entrepôt', reception: 'Réception de marchandises à quai',
  preparation: 'Préparation de commandes dans un entrepôt', expedition: 'Expédition de marchandises depuis un entrepôt',
};
// Existing articles that should point to the new ones.
const BACKLINKS = {
  'audit-flux-avant-externalisation-logistique': ['changer-prestataire-logistique-maroc', 'budget-logistique-mensuel-distributeur'],
  'choisir-prestataire-entreposage-casablanca': ['changer-prestataire-logistique-maroc', 'stocker-quelques-palettes-casablanca'],
  'marque-etrangere-vendre-maroc-ecommerce': ['fournisseur-europeen-stock-casablanca'],
  'stockage-ecommerce-lancement': ['quand-externaliser-expedition-boutique-en-ligne'],
  'logistique-ecommerce-externalisee-maroc': ['quand-externaliser-expedition-boutique-en-ligne'],
  'entrepot-plateforme-logistique-centre-distribution': ['reapprovisionner-reseau-magasins-entrepot-central'],
  'preparation-kit-coffret-entrepot': ['coffrets-ramadan-2027-delai-budget'],
  'reetiquetage-cosmetiques-entrepot-regles': ['reetiquetage-urgent-stock-importe'],
  'transferer-stock-entrepot': ['fin-bail-entrepot-vider-60-jours', 'changer-prestataire-logistique-maroc'],
  'externalisation-entrepot-grande-entreprise': ['usine-stock-produits-finis-externaliser'],
  'comparer-offre-entreposage-transport': ['appel-offres-transport-grille-comparaison', 'prix-transport-marchandises-maroc'],
  'livraison-marchandises-plusieurs-destinations': ['transport-casablanca-fes-meknes-tournee', 'transport-casablanca-agadir-prix', 'transport-casablanca-oujda-nador'],
  'consolidation-expeditions-logistique': ['groupage-palettes-maroc-reduire-prix', 'messagerie-groupage-lot-partiel-choisir', 'retour-a-vide-prix-transport'],
  'preparation-commandes-gms': ['livraison-rendez-vous-grande-distribution', 'premiere-commande-grande-distribution-logistique'],
  'palette-europe-120x80-entrepot': ['quel-camion-combien-palettes', 'metre-lineaire-plancher-calcul'],
  'choisir-emballage-expedition': ['ppwr-emballage-export-maroc-europe', 'petits-colis-maroc-europe-droit-3-euros', 'poids-volumetrique-colis-calcul'],
  'rendez-vous-quai-reception-fournisseur': ['attente-dechargement-facturation'],
  'prestataire-entreposage-transport': ['affretement-camion-complet-maroc', 'location-camion-chauffeur-ou-transporteur'],
  'importer-maroc-portnet-titre-avant-stockage': ['acompte-importateurs-3-pourcent-2027', 'droits-douane-2027-maroc-importateurs', 'certificat-conformite-import-maroc'],
  'importer-chine-ecommerce-maroc-stockage': ['fret-maritime-chine-casablanca-2027', 'nouvel-an-chinois-2027-importateurs-maroc', 'certificat-conformite-import-maroc'],
  'entreposer-marchandises-importees-casablanca': ['conteneur-arrive-sans-entrepot-casablanca', 'congestion-port-casablanca-importateurs', 'surestaries-detention-conteneur-maroc', 'acompte-importateurs-3-pourcent-2027'],
  'packing-list-reception-entrepot-import': ['surestaries-detention-conteneur-maroc', 'train-conteneurs-tanger-med-casablanca'],
  'preparer-stock-ramadan-logistique-maroc': ['nouvel-an-chinois-2027-importateurs-maroc', 'coffrets-ramadan-2027-delai-budget'],
  'interface-wms-erp-echanges-donnees': ['facturation-electronique-maroc-logistique', 'intelligence-artificielle-entrepot-maroc'],
  'wms-gestion-entrepot-definition': ['intelligence-artificielle-entrepot-maroc', 'robots-entrepot-maroc-rentabilite'],
  'productivite-par-process-entrepot': ['robots-entrepot-maroc-rentabilite'],
  'devis-livraison-marchandises-informations': ['prix-gasoil-clause-transport-maroc', 'prix-transport-marchandises-maroc', 'camion-hayon-quand-demander', 'tarif-transport-contrat-annuel-ou-voyage'],
  'organiser-livraisons-entrepot-casablanca': ['prix-gasoil-clause-transport-maroc', 'zones-logistiques-casablanca-2026', 'transport-casablanca-tanger-prix', 'transport-casablanca-marrakech-palette-camion', 'transport-laayoune-dakhla-casablanca'],
  'zone-industrielle-logistique-casablanca': ['zones-logistiques-casablanca-2026', 'nador-west-med-importateurs-maroc'],
  'evaluer-proximite-entrepot-flux': ['zones-logistiques-casablanca-2026', 'nador-west-med-importateurs-maroc'],
  'stockage-vetements-entrepot-ecommerce': ['passeport-numerique-textile-maroc'],
  'cosmetiques-naturels-argan-export': ['exporter-chine-droit-zero-maroc', 'petits-colis-maroc-europe-droit-3-euros'],
  'preparer-stock-enlevement-transporteur': ['exporter-chine-droit-zero-maroc', 'train-conteneurs-tanger-med-casablanca'],
  'rotation-stock-references-lentes': ['delais-paiement-loi-69-21-stock'],
  'paiement-livraison-retours-cod-maroc': ['paiement-en-ligne-maroc-ecommerce-cod'],
  'encaissement-cod-reversement-maroc': ['paiement-en-ligne-maroc-ecommerce-cod'],
  'formules-prix-prestation-logistique': [HUB, 'prix-preparation-commandes-b2b-maroc'],
  'prix-entreposage-casablanca-facteurs': ['prix-stockage-palette-casablanca', HUB],
  'exemple-prix-complet-prestation-3pl': [HUB], 'exemple-couts-entrepot-postes': [HUB],
  'prix-fulfillment-maroc-dh': [HUB, 'prix-gestion-retours-maroc'],
  'prix-entreposage-maroc-villes-regions': ['prix-stockage-palette-casablanca'],
  'offre-tecxodus-prix-perimetre-transparent': [HUB],
  'cout-stockage-externalise-logistique': ['entrepot-propre-ou-3pl-cout'], 'externaliser-entreposage-pme': ['entrepot-propre-ou-3pl-cout'],
  'copacking-definition-entrepot': ['prix-copacking-maroc'], 'conditionnement-a-facon-logistique': ['prix-copacking-maroc'],
  'etiquetage-reetiquetage-produit-entrepot': ['prix-etiquetage-reetiquetage-maroc'], 'preparer-campagne-plv-entrepot': ['prix-logistique-plv-maroc'],
  'cross-docking-ou-entreposage': ['prix-cross-docking-casablanca'], 'gestion-retours-ecommerce-entrepot': ['prix-gestion-retours-maroc'],
  'inventaire-stock-externalise': ['prix-inventaire-externalise-maroc'], 'depotage-conteneur-premier-importateur-maroc': ['prix-depotage-conteneur-casablanca', 'conteneur-arrive-sans-entrepot-casablanca'],
  'importer-cosmetiques-maroc-guide': ['cout-importation-cosmetiques-budget', 'tarifs-ammps-enregistrement-certificats'],
  'enregistrement-produit-cosmetique-etapes': ['tarifs-ammps-enregistrement-certificats'], 'dossier-enregistrement-dispositif-medical': ['tarifs-ammps-enregistrement-certificats'],
  'declaration-etablissement-cosmetique-ammps': ['locaux-cosmetiques-sous-sol-interdit-ammps'], 'entrepot-3pl-produits-sante-cosmetiques': ['prix-stockage-cosmetiques-dispositifs-medicaux', 'locaux-cosmetiques-sous-sol-interdit-ammps'],
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const read = (p) => fs.readFileSync(p, 'utf8');

const rates = Object.fromEntries(Object.entries(JSON.parse(read(path.join(SRC, 'tarifs.json')))).filter(([k]) => !k.startsWith('_')));
const helpers = { approx: (x) => (x >= 5 ? Math.round(x) : x >= 1 ? Math.round(x * 10) / 10 : x), r: (x) => Math.round(x / 10) * 10, f: (x) => Math.round(x / 10) * 10, pct: (a, b) => Math.round((a / b) * 100) };
const scope = { ...rates, ...helpers };
const compute = (expr) => {
  const value = new Function(...Object.keys(scope), `return (${expr});`)(...Object.values(scope));
  if (!Number.isFinite(value)) throw new Error(`invalid amount: ${expr}`);
  const rounded = value >= 100 ? Math.round(value) : Math.round(value * 100) / 100;
  const decimals = Number.isInteger(rounded) ? 0 : 2;
  return rounded.toLocaleString('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).replace(/[\u202f\u00a0]/g, ' ');
};

const parse = (file) => read(path.join(ROOT, 'editorial', file)).replace(/\r\n/g, '\n')
  // Price ranges are rounded: they are orders of magnitude.
  .replace(/\{\{([^}]+)\}\} à \{\{([^}]+)\}\}/g, (_, x, y) => `${compute(`approx(${x})`)} à ${compute(`approx(${y})`)}`)
  .replace(/\{\{(.+?)\}\}/g, (_, e) => compute(e))
  .split(/^@@ /m).slice(1).map((chunk) => {
    const cut = chunk.indexOf('\n---\n');
    const lines = chunk.slice(0, cut).split('\n');
    const a = { slug: lines[0].trim(), body: chunk.slice(cut + 5).trim() };
    for (const l of lines.slice(1)) { const m = l.match(/^(\w+):\s?(.*)$/); if (m) a[m[1]] = m[2].trim(); }
    return a;
  });
const articles = BATCHES.flatMap((b) => b.files.flatMap((f) => parse(f).map((a) => ({ ...a, ...b }))));

const slugsPath = path.join(ROOT, 'scripts', 'blog-www-slugs.json');
const onWww = new Set([...JSON.parse(read(slugsPath)), ...articles.map((a) => a.slug)]);
const own = new Map(articles.map((a) => [a.slug, a]));
const url = (slug) => `${onWww.has(slug) ? WWW : SUB}${slug}/`;
const titleOf = (slug) => {
  if (own.has(slug)) return own.get(slug).t;
  const html = read(path.join(BLOG, slug, 'index.html'));
  return html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, '').trim();
};

const errors = [];
for (const a of articles) {
  if (!CLUSTERS[a.c]) errors.push(`${a.slug}: cluster`);
  if (a.c === 'projet' && !(a.cq && a.cp && a.wa && /^[a-z-]+\|.+/.test(a.svc) && fs.existsSync(path.join(ROOT, a.svc.split('|')[0], 'index.html')))) errors.push(`${a.slug}: call to action`);
  if (!IMAGES[a.img]) errors.push(`${a.slug}: image`);
  if (articles.filter((x) => x.slug === a.slug).length > 1) errors.push(`${a.slug}: duplicate`);
  if (a.s.length > 62) errors.push(`${a.slug}: title ${a.s.length}`);
  if (a.d.length > 165) errors.push(`${a.slug}: description ${a.d.length}`);
  for (const k of a.src.split(',')) if (!SOURCES[k]) errors.push(`${a.slug}: source ${k}`);
  for (const s of [...a.r.split(','), ...[...a.body.matchAll(/\]\(@([a-z0-9-]+)\)/g)].map((m) => m[1])]) {
    if (!own.has(s) && !fs.existsSync(path.join(BLOG, s, 'index.html'))) errors.push(`${a.slug}: link ${s}`);
  }
  const existing = path.join(BLOG, a.slug, 'index.html');
  if (fs.existsSync(existing) && !read(existing).includes('name="generator" content="prix-3pl"')) errors.push(`${a.slug}: already exists`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const inline = (s) => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(@([a-z0-9-]+)\)/g, (_, txt, slug) => `<a href="${url(slug)}">${txt}</a>`);
const plain = (s) => s.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

function render(body) {
  const html = []; const faq = []; let answer = ''; let list = null; let table = null; let q = null;
  const flush = () => {
    if (list) html.push(`<${list.tag}${list.tag === 'ol' ? ' class="steps"' : ''}>${list.items.map((i) => `<li>${i}</li>`).join('')}</${list.tag}>`);
    if (table) {
      const [head, ...rows] = table;
      const bad = rows.find((r) => r.length !== head.length);
      if (bad) throw new Error(`table row width: ${bad.join('|')}`);
      html.push(`<div class="bench-wrap"><table class="bench"><thead><tr>${head.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    }
    list = null; table = null;
  };
  const item = (tag, text) => { if (!list || list.tag !== tag) { flush(); list = { tag, items: [] }; } list.items.push(inline(text)); };
  for (const l of body.split('\n').map((x) => x.trim())) {
    if (!l) flush();
    else if (l.startsWith('> ')) answer = inline(l.slice(2));
    else if (l.startsWith('## ')) { flush(); html.push(`<h2>${inline(l.slice(3))}</h2>`); }
    else if (l.startsWith('? ')) { flush(); q = l.slice(2); }
    else if (l.startsWith('= ')) { faq.push([q, l.slice(2)]); q = null; }
    else if (l.startsWith('- ')) item('ul', l.slice(2));
    else if (/^\d+\. /.test(l)) item('ol', l.replace(/^\d+\. /, ''));
    else if (l.startsWith('|')) { if (list) flush(); (table ||= []).push(l.slice(1, -1).split('|').map((c) => inline(c.trim()))); }
    else { flush(); html.push(`<p>${inline(l)}</p>`); }
  }
  flush();
  return { html: html.join('\n'), faq, answer };
}

let seen = false;
const STYLE = read(path.join(BLOG, 'prix-fulfillment-maroc-dh', 'index.html')).match(/<style>[\s\S]*?<\/style>/)[0]
  .replace(/\.kpis\{display:grid[\s\S]*?@media\(max-width:480px\)\{\.photos\{grid-template-columns:1fr\}\}/g, (m) => (seen ? '' : ((seen = true), m)))
  .replace('</style>', '.warn{font-size:14px;background:#fff7e0;border:1px solid #f0dfa8;border-radius:12px;padding:14px 18px;margin:28px 0;color:#4d4120}.srcs li{margin-bottom:6px}.quick{display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px;margin:22px 0 8px}</style>');
const ORG = { '@type': 'Organization', '@id': 'https://www.tecxodus.com/#business', name: 'Tecxodus', url: 'https://www.tecxodus.com/' };

for (const a of articles) {
  const base = CLUSTERS[a.c]; const c = { ...base, ctaT: a.cq ? esc(a.cq) : base.ctaT, ctaP: a.cp ? esc(a.cp) : base.ctaP, wa: a.wa || base.wa }; const canon = url(a.slug);
  const rendered = render(a.body); const { faq, answer } = rendered; const [svc, svcName] = (a.svc || '').split('|');
  const quick = a.svc ? `<p class="quick"><a class="btn" href="https://wa.me/212663449200?text=${encodeURIComponent(c.wa)}" rel="noopener" target="_blank">Demander un prix sur WhatsApp ↗</a> <a href="https://www.tecxodus.com/${svc}/">${esc(svcName)}</a></p>\n` : '';
  const html = quick + rendered.html;
  const img = `https://www.tecxodus.com/images/tecxodus-${a.img}`;
  const src = a.src.split(',').map((k) => SOURCES[k]);
  const crumb = a.svc ? `<a href="https://www.tecxodus.com/${svc}/">${esc(svcName)}</a>` : a.c === 'ammps' ? `<a href="${url(AMMPS_HUB)}">${c.tag}</a>` : a.c === 'transport' ? `<a href="https://www.tecxodus.com/transport-distribution-maroc/">${c.tag}</a>` : a.slug === HUB || a.c === 'actu' ? c.tag : `<a href="${url(HUB)}">${c.tag}</a>`;
  const graph = [
    { '@type': 'BlogPosting', '@id': `${canon}#article`, headline: a.t, description: a.d, inLanguage: 'fr-MA', datePublished: a.date, dateModified: a.date, author: ORG, publisher: ORG, image: `${img}.webp`, mainEntityOfPage: { '@type': 'WebPage', '@id': canon }, isPartOf: { '@type': 'Blog', '@id': `${WWW}#blog`, name: 'Blog Tecxodus', url: WWW }, citation: src.map((s) => s[0]), keywords: a.k },
    { '@type': 'BreadcrumbList', itemListElement: [['Accueil', 'https://www.tecxodus.com/'], ['Blog', WWW], [a.t, canon]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
    { '@type': 'FAQPage', '@id': `${canon}#faq`, mainEntity: faq.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text: plain(text) } })) },
  ];
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
  const warn = a.c === 'ammps'
    ? 'Article d’information. Les tarifs et procédures de l’AMMPS peuvent changer : vérifiez la page officielle et faites confirmer votre cas avant de déposer un dossier. Les prix logistiques sont des estimations hors taxes, confirmées au devis.'
    : a.c === 'transport'
    ? 'Article d’information. Les distances sont approximatives. Les prix sont des repères publiés ou des estimations hors taxes, pas une offre : le devis dépend du produit, du poids, de la date et de l’accès. Pour une question de droit, vérifiez le texte officiel ou consultez un professionnel.'
    : a.c === 'actu'
    ? 'Article d’information, à jour à sa date de publication. Les règles fiscales, douanières et portuaires évoluent : vérifiez le texte officiel et faites confirmer votre cas par votre transitaire ou votre comptable. Les exemples chiffrés reposent sur les hypothèses indiquées et ne constituent pas une offre.'
    : 'Les prix de cet article sont des estimations hors taxes, calculées à partir de cadences et de coûts horaires indiqués. Ils ne constituent pas une offre. Le prix final dépend du produit, des volumes et du périmètre confirmés au devis.';
  const page = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"/><meta content="width=device-width,initial-scale=1" name="viewport"/><meta name="generator" content="prix-3pl"/><title>${esc(a.s)}</title><meta content="${esc(a.d)}" name="description"/><meta content="article" property="og:type"/><meta content="fr_MA" property="og:locale"/><meta content="Tecxodus" property="og:site_name"/><meta content="${esc(a.s)}" property="og:title"/><meta content="${esc(a.d)}" property="og:description"/><meta content="${canon}" property="og:url"/><meta content="https://www.tecxodus.com/images/tecxodus-social.jpg" property="og:image"/><meta content="summary_large_image" name="twitter:card"/><meta content="index,follow,max-snippet:-1,max-image-preview:large" name="robots"/><meta content="${a.date}" property="article:modified_time"/><link href="${canon}" rel="canonical"/>${STYLE}<script type="application/ld+json">${ld}</script><link href="/favicon.svg" rel="icon" type="image/svg+xml"/>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-YE0XFCRWNY"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-YE0XFCRWNY');</script>
</head><body><header class="wrap nav"><a class="brand" href="https://www.tecxodus.com/">tec<span style="color:#6c8b38">x</span>odus.</a><nav class="navlinks"><a href="https://www.tecxodus.com/#services">Services</a><a href="https://www.tecxodus.com/logistique-ecommerce-maroc/">E-commerce</a><a href="https://www.tecxodus.com/entreposage-casablanca/">Entreposage</a><a href="${WWW}">Blog</a><a class="btn" href="https://www.tecxodus.com/#contact">Demander un devis ↗</a></nav></header><main class="wrap"><article class="article"><div class="crumb"><a href="${WWW}">Blog</a> / ${crumb}</div><div class="tag">${c.tag}</div><h1>${esc(a.t)}</h1><p class="lead">${esc(a.d)}</p><div class="article-content"><p class="byline">Par la rédaction Tecxodus · Publié le ${a.dateFr}</p><figure class="article-image"><img alt="${IMAGES[a.img]}" fetchpriority="high" sizes="(max-width: 880px) 92vw, 760px" src="${img}.webp" srcset="${img}-480.webp 480w, ${img}.webp 1200w"/></figure><p class="answer"><strong>En bref :</strong> ${answer}</p>
${html}
<h2>Questions fréquentes</h2>${faq.map(([x, y]) => `<h3>${inline(x)}</h3><p>${inline(y)}</p>`).join('')}
<h2>Sources</h2><ul class="srcs">${src.map(([u, n]) => `<li><a href="${u}" rel="noopener" target="_blank">${esc(n)}</a></li>`).join('')}</ul><p>Sources consultées le ${a.dateFr}.</p>
<p class="warn">${warn}</p></div><aside class="related"><h2>À lire aussi</h2><ul>${a.r.split(',').map((s) => `<li><a href="${url(s)}">${own.has(s) ? esc(titleOf(s)) : titleOf(s)}</a></li>`).join('')}</ul></aside><section class="cta"><strong>${c.ctaT}</strong><p>${c.ctaP}</p><a href="https://www.tecxodus.com/#contact">Demander un devis ↗</a><br/><a href="https://wa.me/212663449200?text=${encodeURIComponent(c.wa)}" rel="noopener" target="_blank">Échanger sur WhatsApp ↗</a></section></article></main><footer class="footer"><div class="wrap">Tecxodus · Softpark, dépôt A9, Bd Al Bina, Aïn Sebaâ · Casablanca · <a href="mailto:youssef@tecxodus.com">youssef@tecxodus.com</a> · <a href="https://www.tecxodus.com/politique-de-confidentialite/">Politique de confidentialité</a></div></footer></body></html>
`;
  fs.mkdirSync(path.join(BLOG, a.slug), { recursive: true });
  fs.writeFileSync(path.join(BLOG, a.slug, 'index.html'), page);
}

// Links from existing articles.
for (const [slug, targets] of Object.entries(BACKLINKS)) {
  const file = path.join(BLOG, slug, 'index.html'); const before = read(file); let html = before;
  for (const t of targets) {
    if (html.includes(url(t))) continue;
    const next = html.replace(/(<aside class="related">[\s\S]*?<ul[^>]*>)/, (m) => `${m}<li><a href="${url(t)}">${esc(own.get(t).t)}</a></li>`);
    if (next === html) throw new Error(`no related list in ${slug}`);
    html = next;
  }
  if (html !== before) fs.writeFileSync(file, html);
}

// AMMPS hub.
const hubFile = path.join(BLOG, AMMPS_HUB, 'index.html');
const hubBlock = `<!--prix-start--><h2>Coûts, budget et locaux</h2><ul class="hubgrid">${articles.filter((a) => a.c === 'ammps').map((a) => `<li><a href="${url(a.slug)}">${esc(a.t)}</a></li>`).join('')}</ul><!--prix-end-->`;
const hubHtml = read(hubFile).replace(/<!--prix-start-->[\s\S]*?<!--prix-end-->/, '').replace('<div class="article-content">', '$&@@HUB@@');
const at = hubHtml.indexOf('<h2>', hubHtml.indexOf('@@HUB@@'));
fs.writeFileSync(hubFile, (hubHtml.slice(0, at) + hubBlock + hubHtml.slice(at)).replace('@@HUB@@', ''));

// Blog index: button, cards, counter and ItemList.
const idxPath = path.join(BLOG, 'index.html');
let idx = read(idxPath).replace(/<!--prix-start-->[\s\S]*?<!--prix-end-->/g, '').replace(/<!--prix-nav-->[\s\S]*?<!--\/prix-nav-->/, '');
const cards = articles.map((a) => `<article class="card" data-category="${CLUSTERS[a.c].tag}" data-search="${esc(`${a.t} ${a.k}${a.c === 'actu' ? ' actualité 2027' : ' prix tarif dh'}`.toLowerCase())}"><span class="tag">${CLUSTERS[a.c].tag} · ${a.label}</span><h2><a href="${url(a.slug)}">${esc(a.t)}</a></h2><p>${esc(a.d)}</p><a class="more" href="${url(a.slug)}">Lire l’article ↗</a></article>`).join('');
idx = idx.replace('<section class="grid" id="articles">', `$&<!--prix-start-->${cards}<!--prix-end-->`);
idx = idx.replace(/(<nav aria-label="Choisir un parcours par besoin"[^>]*>)/, `$1<!--prix-nav--><a class="btn" href="${url(HUB)}">Prix 3PL en DH</a><!--/prix-nav-->`);
// Every public counter follows the number of cards.
const total = (idx.match(/<article class="card"/g) || []).length;
const setCount = (text, re, name) => { if (!re.test(text)) throw new Error(`counter not found: ${name}`); return text.replace(re, `$1${total}$2`); };
idx = setCount(idx, /(id="count">)\d+( articles)/, 'blog filter');
idx = setCount(idx, /(<p>)\d+( guides pratiques)/, 'blog intro');
idx = setCount(idx, /("description":")\d+( articles Tecxodus)/, 'blog JSON-LD');
if (!idx.includes('<option>Actualité logistique</option>')) idx = idx.replace('<option>Contrats et prix 3PL</option>', '<option>Actualité logistique</option>$&');
const homePath = path.join(ROOT, 'index.html');
fs.writeFileSync(homePath, setCount(read(homePath), /(Parcourir les )\d+( articles)/, 'home'));
idx = idx.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, (all, json) => {
  const d = JSON.parse(json); const l = d.mainEntity;
  l.itemListElement = [...l.itemListElement.filter((e) => !own.has(e.url.split('/').at(-2))), ...articles.map((a) => ({ '@type': 'ListItem', url: url(a.slug), name: a.t }))];
  l.itemListElement.forEach((e, i) => { e.position = i + 1; });
  l.numberOfItems = l.itemListElement.length;
  return `<script type="application/ld+json">${JSON.stringify(d)}</script>`;
});
for (const m of ['<!--prix-start-->', '<!--prix-nav-->']) if (!idx.includes(m)) throw new Error(`blog index: ${m} not inserted`);
fs.writeFileSync(idxPath, idx);

// llms.txt
const llPath = path.join(ROOT, 'llms.txt');
const section = (title, list) => `## ${title}\n${list.map((a) => `- ${a.t} : ${url(a.slug)}`).join('\n')}\n`;
const ll = setCount(read(llPath), /(Blog et index des )\d+( articles)/, 'llms.txt').replace(/\s*<!-- prix -->[\s\S]*?<!-- \/prix -->\s*/g, '\n').trimEnd();
fs.writeFileSync(llPath, `${ll}\n\n<!-- prix -->\n${section('Actualité logistique, douane et commerce au Maroc (fin 2026 et 2027)', articles.filter((a) => a.c === 'actu'))}\n${section('Prix des prestations 3PL et coûts AMMPS au Maroc (estimations hors taxes)', articles.filter((a) => a.c === 'prix' || a.c === 'ammps'))}\n${section('Transport de marchandises au Maroc : prix, camions et contrats', articles.filter((a) => a.c === 'transport'))}\n${section('Situations concrètes : plan, budget et demande de devis logistique à Casablanca', articles.filter((a) => a.c === 'projet'))}<!-- /prix -->\n`);

fs.writeFileSync(slugsPath, `${JSON.stringify([...onWww].sort(), null, 2)}\n`);
console.log({ articles: articles.length, total, words: articles.map((a) => a.body.split(/\s+/).length).join(' '), www: onWww.size });
