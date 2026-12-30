"""Builds data/modele-consultation-logistique.xlsx (free tender template for buyers). Run: python scripts/build-consultation-template.py"""
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule

DARK, LIME, PALE, INPUT = "172D29", "D9FB63", "EDF2E4", "FFF9DB"
line = Side(style="thin", color="D5DDCF"); BOX = Border(top=line, bottom=line, left=line, right=line)
wb = Workbook()

def sheet(title, widths, heading, note):
    ws = wb.create_sheet(title); ws.sheet_view.showGridLines = False
    for i, w in enumerate(widths): ws.column_dimensions["ABCDEFGHIJ"[i]].width = w
    ws["A1"] = heading; ws["A1"].font = Font(name="Arial", size=16, bold=True, color=DARK); ws.row_dimensions[1].height = 28
    ws["A2"] = note; ws["A2"].font = Font(name="Arial", size=10, color="4C5D53")
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=len(widths)); ws["A2"].alignment = Alignment(wrap_text=True, vertical="top"); ws.row_dimensions[2].height = 44
    ws.page_setup.orientation = "landscape"; ws.page_setup.paperSize = 9; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0; ws.sheet_properties.pageSetUpPr.fitToPage = True
    return ws

def row(ws, r, values, kind="", inputs=(), fmt=None):
    for c, v in enumerate(values, 1):
        x = ws.cell(r, c, v); x.border = BOX; x.font = Font(name="Arial", size=10)
        x.alignment = Alignment(wrap_text=True, vertical="center", horizontal="right" if fmt and c in fmt else "left")
        if fmt and c in fmt: x.number_format = fmt[c]
        if kind == "head": x.fill = PatternFill("solid", fgColor=DARK); x.font = Font(name="Arial", size=10, bold=True, color="FFFFFF"); x.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
        elif kind == "total": x.fill = PatternFill("solid", fgColor=LIME); x.font = Font(name="Arial", size=10, bold=True)
        elif c in inputs: x.fill = PatternFill("solid", fgColor=INPUT)

wb.remove(wb.active)
# 1. Guide
ws = sheet("Mode d'emploi", [6, 96], "Modèle de consultation logistique", "Pour comparer jusqu’à trois prestataires sur les mêmes volumes et les mêmes prix unitaires. Les cases jaunes sont à remplir.")
for i, t in enumerate(["Remplissez la feuille « Besoin » : elle décrit vos produits, vos volumes et votre calendrier.",
    "Dans « Grille de prix », remplacez les quantités d’exemple par vos quantités annuelles. Mettez 0 pour une opération non demandée.",
    "Envoyez les feuilles « Besoin » et « Grille de prix » à chaque prestataire, avec la même date limite de réponse.",
    "Reportez les prix unitaires reçus, hors taxes, dans les colonnes Offre A, B et C. Les totaux se calculent seuls.",
    "Une case de prix vide n’est pas un prix nul : la ligne « Prix manquants » vous avertit que le total est incomplet.",
    "Dans « Notation », donnez une note de 0 à 10 pour chaque critère. La note de prix vient de la grille.",
    "Posez les questions de la feuille « Questions » avant de signer, et gardez les réponses par écrit."], 1):
    row(ws, 3 + i, [i, t]); ws.row_dimensions[3 + i].height = 32
ws["B12"] = "Modèle gratuit publié par Tecxodus, Casablanca : www.tecxodus.com/acheteurs-logistique-maroc/"
ws["B12"].font = Font(name="Arial", size=9, italic=True, color="4C5D53"); ws["B12"].hyperlink = "https://www.tecxodus.com/acheteurs-logistique-maroc/"

# 2. Need
ws = sheet("Besoin", [38, 44, 44], "Votre besoin", "Donnez une moyenne et un maximum quand la question porte sur un volume. Une estimation est acceptable si elle est signalée.")
row(ws, 4, ["Information", "Votre réponse", "Aide"], "head")
need = [("Société et contact", "nom, téléphone, email"), ("Date limite de réponse", "la même pour tous les candidats"), ("Prestations demandées", "stockage, débord, préparation, copacking, fardelage, PLV, inventaire, transport"),
 ("Produits", "nature, valeur, fragilité, matières dangereuses"), ("Conditions de conservation", "température, humidité, lots, dates limites"), ("Nombre de références", "actives et dormantes"),
 ("Palettes en stock : moyenne", "nombre de palettes présentes"), ("Palettes en stock : maximum", "mois concerné"), ("Format des palettes", "80 × 120 ou 100 × 120, hauteur, poids"),
 ("Réceptions par mois", "camions, conteneurs, palettes"), ("Expéditions par mois", "palettes, colis, commandes, lignes"), ("Villes livrées", "part de chaque ville"),
 ("Conditionnement ou PLV", "quantités, composants, versions, magasins"), ("Inventaire", "unité comptée, fréquence, lieu"), ("Échanges de données", "fichier, ERP, boutique en ligne, fréquence"),
 ("Date de démarrage et durée", "essai, durée ferme, renouvellement"), ("Niveaux de service attendus", "heure limite, délai, taux d’erreur, mode de calcul"), ("Pièces demandées", "documents de référencement, assurance, certifications exigées")]
for i, (a, h) in enumerate(need, 5): row(ws, i, [a, None, h], inputs=(2,)); ws.row_dimensions[i].height = 30
ws.freeze_panes = "A5"

# 3. Prices
ws = sheet("Grille de prix", [40, 20, 15, 13, 13, 13, 16, 16, 16], "Grille de prix hors taxes", "Quantités d’exemple à remplacer par vos quantités annuelles. Prix unitaires en dirhams hors taxes. Demandez que chaque supplément soit ajouté dans les deux dernières lignes.")
row(ws, 4, ["Opération", "Unité", "Quantité par an", "Offre A : prix", "Offre B : prix", "Offre C : prix", "Offre A : total", "Offre B : total", "Offre C : total"], "head"); ws.row_dimensions[4].height = 32
ops = [("Stockage", "palette × jour", 36500), ("Réception d’une palette", "palette", 1200), ("Dépotage d’un conteneur en vrac", "conteneur", 12), ("Expédition d’une palette", "palette", 1200),
 ("Préparation de commande", "ligne", 12000), ("Prélèvement d’un carton complet", "carton", 0), ("Filmage d’une palette", "palette", 0), ("Étiquetage", "unité", 0), ("Fardelage ou mise en lot", "lot", 0),
 ("Copacking : coffret ou kit", "coffret", 0), ("PLV : kit par magasin", "kit", 0), ("Inventaire", "unité comptée", 0), ("Frais fixes ou minimum mensuel", "mois", 12), ("Autre supplément", "à préciser", 0)]
F, L = 5, 4 + len(ops)
for i, (a, u, q) in enumerate(ops, F):
    row(ws, i, [a, u, q, None, None, None] + [f"=$C{i}*{c}{i}" for c in "DEF"], inputs=(1, 2, 3, 4, 5, 6) if a.startswith("Autre") else (3, 4, 5, 6), fmt={3: "#,##0", 4: "#,##0.00", 5: "#,##0.00", 6: "#,##0.00", 7: "#,##0", 8: "#,##0", 9: "#,##0"})
T = L + 1; num = {7: "#,##0", 8: "#,##0", 9: "#,##0"}
row(ws, T, ["Total annuel hors taxes", "DH", None, None, None, None] + [f"=SUM({c}{F}:{c}{L})" for c in "GHI"], "total", fmt=num)
row(ws, T + 1, ["Moyenne par mois", "DH", None, None, None, None] + [f"={c}{T}/12" for c in "GHI"], fmt=num)
row(ws, T + 2, ["Prix manquants", "lignes", None, None, None, None] + [f'=COUNTIFS($C${F}:$C${L},">0",{c}{F}:{c}{L},"")' for c in "DEF"], fmt=num)
row(ws, T + 3, ["Total complet, utilisé pour la note de prix", "DH", None, None, None, None] + [f'=IF(AND({c}{T+2}=0,{c}{T}>0),{c}{T},"")' for c in "GHI"], fmt=num)
ws.conditional_formatting.add(f"G{T+2}:I{T+2}", FormulaRule(formula=[f"G{T+2}>0"], fill=PatternFill("solid", bgColor="F8D7C8")))
dv = DataValidation(type="decimal", operator="greaterThanOrEqual", formula1="0", showErrorMessage=True, error="Entrez un nombre positif ou nul."); ws.add_data_validation(dv); dv.add(f"C{F}:F{L}")
ws.freeze_panes = "B5"

# 4. Scoring
ws = sheet("Notation", [44, 14, 13, 13, 13], "Notation sur 100", "Modifiez les poids : leur somme doit faire 100. Notez chaque critère de 0 à 10. Le prix est noté automatiquement : offre complète la moins chère = 10.")
row(ws, 4, ["Critère", "Poids", "Offre A", "Offre B", "Offre C"], "head")
G = "'Grille de prix'!"; full = f"{G}$G${T+3}:$I${T+3}"
price = [f'=IF({G}{c}{T+3}="","",ROUND(10*MIN({full})/{G}{c}{T+3},1))' for c in "GHI"]
row(ws, 5, ["Prix annuel total"] + [40] + price, inputs=(2,), fmt={2: "0", 3: "0.0", 4: "0.0", 5: "0.0"})
for i, (a, w) in enumerate([("Qualité et délais : essai, références, indicateurs", 20), ("Moyens : site, équipe, équipement, logiciel", 15), ("Garanties : assurance, sécurité, conformité", 15), ("Souplesse : pics, durée, sortie du contrat", 10)], 6):
    row(ws, i, [a, w, None, None, None], inputs=(2, 3, 4, 5), fmt={2: "0", 3: "0.0", 4: "0.0", 5: "0.0"})
row(ws, 10, ["Total", "=SUM(B5:B9)"] + [f'=IF(COUNT({c}5:{c}9)<5,"incomplet",ROUND(SUMPRODUCT($B$5:$B$9,{c}5:{c}9)/10,1))' for c in "CDE"], "total", fmt={2: "0", 3: "0.0", 4: "0.0", 5: "0.0"})
ws["A11"] = '=IF(B10=100,"","Attention : la somme des poids doit faire 100.")'; ws["A11"].font = Font(name="Arial", size=10, bold=True, color="B3401F")
dv = DataValidation(type="decimal", operator="between", formula1="0", formula2="10", showErrorMessage=True, error="Entrez une note de 0 à 10."); ws.add_data_validation(dv); dv.add("C6:E9")

# 5. Questions
ws = sheet("Questions", [58, 26, 26, 26], "Questions avant de signer", "Une réponse vague est aussi une information. Demandez une preuve ou un exemple.")
row(ws, 4, ["Question", "Offre A", "Offre B", "Offre C"], "head")
for i, q in enumerate(["Existe-t-il un minimum mensuel ou une durée minimale ?", "Le jour d’entrée et le jour de sortie sont-ils facturés ?", "Le prix est-il lié à la palette présente ou à l’emplacement réservé ?", "Quelle cadence a servi à calculer chaque prix ?",
 "Comment les prix sont-ils révisés, et à quelle date ?", "Quel est l’écart de stock accepté, et qui paie au-delà ?", "Quel montant l’assurance couvre-t-elle par sinistre ?", "Comment le délai et le taux d’erreur sont-ils mesurés ?", "Que se passe-t-il pendant un pic de 50 % ?",
 "Quelles opérations sont sous-traitées ?", "Qui répond en cas d’urgence, le soir et le week-end ?", "Quel est le préavis, et combien coûte la sortie du stock ?", "Sous quel format récupère-t-on les données à la fin ?", "Un essai sur un petit volume est-il possible avant la signature ?"], 5):
    row(ws, i, [q, None, None, None], inputs=(2, 3, 4)); ws.row_dimensions[i].height = 30
ws.freeze_panes = "B5"
wb.properties.title = "Modèle de consultation logistique"; wb.properties.creator = "Tecxodus"
wb.calculation.fullCalcOnLoad = True
wb.save("data/modele-consultation-logistique.xlsx")
