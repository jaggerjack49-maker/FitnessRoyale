"""LES NOTES D'UN EXERCICE PENDANT LA SÉANCE — 03/12/2026.

Demande de Hafiz : « l'ajout de notes sur l'exercice pendant la séance ».
Une note par exercice et par séance (« siège cran 4 », « épaule gauche
sensible »), rangée dans la table `notes_seance` et relue avec la séance
(`notes` : { exercice: note }).

Ce que ces tests verrouillent :
 - une note envoyée avec la séance est relue telle quelle, partout où la
   séance est lue (historique ET lot de l'écran Entraînement) ;
 - une note vide ou faite d'espaces n'est pas gardée ; une note trop longue
   fait refuser la séance ENTIÈRE (rien d'enregistré à moitié) ;
 - corriger une séance SANS notes ne les efface pas (un ancien APK n'en
   envoie pas) ; AVEC des notes, elles sont remplacées ;
 - supprimer la séance supprime ses notes ;
 - ⚠️ renommer un exercice emporte ses notes — le nom est l'identifiant
   (le bug du 04/09/2026, une table plus loin).
"""

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from app import basededonnees as db
from fastapi.testclient import TestClient

from app.main import app

_FICHIER_TEMP = Path(tempfile.gettempdir()) / "test_notes_seance_fitness_royale.db"


class TestNotesSeance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.chemin_original = db.CHEMIN_DB
        if _FICHIER_TEMP.exists():
            _FICHIER_TEMP.unlink()
        db.CHEMIN_DB = _FICHIER_TEMP
        cls.client = TestClient(app)
        cls.client.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None, None, None)
        db.CHEMIN_DB = cls.chemin_original
        if _FICHIER_TEMP.exists():
            _FICHIER_TEMP.unlink()

    def _inscrire(self, pseudo):
        r = self.client.post("/auth/inscription", json={
            "pseudo": pseudo, "mot_de_passe": "motdepasse", "sexe": "homme", "poids": 80,
        })
        self.assertEqual(r.status_code, 201, r.text)
        return {"Authorization": f"Bearer {r.json()['token']}"}, r.json()["joueur"]["id"]

    @staticmethod
    def _series():
        return [
            {"exercice": "Squat", "numero_serie": 1, "reps": 8, "poids": 100},
            {"exercice": "Dips", "numero_serie": 1, "reps": 10, "poids": 0},
        ]

    def _logger(self, h, jid, notes="absent", date="2026-12-01"):
        corps = {"programme_id": None, "date": date, "series": self._series()}
        if notes != "absent":
            corps["notes"] = notes
        return self.client.post(f"/joueurs/{jid}/entrainements", json=corps, headers=h)

    def _nb_notes_en_base(self):
        with db.connexion() as conn:
            return conn.execute("SELECT COUNT(*) AS n FROM notes_seance").fetchone()["n"]

    def test_les_notes_sont_rangees_et_relues_partout(self):
        h, jid = self._inscrire("Notes1")
        r = self._logger(h, jid, {"Squat": "Siège cran 4", "Dips": "Lest à prévoir"})
        self.assertEqual(r.status_code, 201, r.text)
        self.assertEqual(r.json()["notes"], {"Squat": "Siège cran 4", "Dips": "Lest à prévoir"})
        relu = self.client.get(f"/joueurs/{jid}/entrainements", headers=h).json()
        self.assertEqual(relu[0]["notes"]["Squat"], "Siège cran 4")
        lot = self.client.get(f"/joueurs/{jid}/donnees-entrainement", headers=h).json()
        self.assertEqual(lot["entrainements"][0]["notes"]["Dips"], "Lest à prévoir")

    def test_sans_notes_la_seance_a_un_dictionnaire_vide(self):
        h, jid = self._inscrire("Notes2")
        r = self._logger(h, jid)
        self.assertEqual(r.json()["notes"], {})
        relu = self.client.get(f"/joueurs/{jid}/entrainements", headers=h).json()
        self.assertEqual(relu[0]["notes"], {})

    def test_une_note_vide_ou_d_espaces_n_est_pas_gardee(self):
        h, jid = self._inscrire("Notes3")
        r = self._logger(h, jid, {"Squat": "   ", "Dips": "  Bien  ", "  ": "x"})
        self.assertEqual(r.json()["notes"], {"Dips": "Bien"})

    def test_une_note_trop_longue_fait_refuser_toute_la_seance(self):
        h, jid = self._inscrire("Notes4")
        r = self._logger(h, jid, {"Squat": "x" * 501})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(self.client.get(f"/joueurs/{jid}/entrainements", headers=h).json(), [])

    def test_corriger_sans_notes_les_garde_avec_notes_les_remplace(self):
        h, jid = self._inscrire("Notes5")
        seance = self._logger(h, jid, {"Squat": "Avant"}).json()
        r = self.client.put(f"/entrainements/{seance['id']}", json={
            "series": self._series()}, headers=h)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["notes"], {"Squat": "Avant"})
        r = self.client.put(f"/entrainements/{seance['id']}", json={
            "series": self._series(), "notes": {"Dips": "Après"}}, headers=h)
        self.assertEqual(r.json()["notes"], {"Dips": "Après"})

    def test_supprimer_la_seance_supprime_ses_notes(self):
        h, jid = self._inscrire("Notes6")
        avant = self._nb_notes_en_base()
        seance = self._logger(h, jid, {"Squat": "A", "Dips": "B"}).json()
        self.assertEqual(self._nb_notes_en_base(), avant + 2)
        self.client.delete(f"/entrainements/{seance['id']}", headers=h)
        self.assertEqual(self._nb_notes_en_base(), avant)

    def test_renommer_un_exercice_emporte_ses_notes(self):
        h, jid = self._inscrire("Notes7")
        self._logger(h, jid, {"Squat": "Siège cran 4"})
        r = self.client.put(f"/joueurs/{jid}/exercices/Squat/nom",
                            json={"nouveau": "Back squat"}, headers=h)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["notes"], 1)
        relu = self.client.get(f"/joueurs/{jid}/entrainements", headers=h).json()
        self.assertEqual(relu[0]["notes"], {"Back squat": "Siège cran 4"})

    def test_le_renommage_ne_touche_pas_les_notes_d_un_autre(self):
        h1, j1 = self._inscrire("Notes8")
        h2, j2 = self._inscrire("Notes9")
        self._logger(h1, j1, {"Squat": "à moi"})
        self._logger(h2, j2, {"Squat": "à lui"})
        self.client.put(f"/joueurs/{j1}/exercices/Squat/nom",
                        json={"nouveau": "Back squat"}, headers=h1)
        relu = self.client.get(f"/joueurs/{j2}/entrainements", headers=h2).json()
        self.assertEqual(relu[0]["notes"], {"Squat": "à lui"})


if __name__ == "__main__":
    unittest.main()
