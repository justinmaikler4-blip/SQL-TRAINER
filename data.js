"use strict";
/* Standard-Datenbanken und Übungsaufgaben – hier kannst du Daten ändern oder ergänzen */
const DEFAULT_DBS={
shop:{name:"Online-Shop",sql:`
CREATE TABLE kunden (kunden_id INTEGER PRIMARY KEY, vorname VARCHAR(50) NOT NULL, nachname VARCHAR(50) NOT NULL, email VARCHAR(100) UNIQUE, stadt VARCHAR(50), geburtsdatum DATE);
CREATE TABLE kategorien (kategorie_id INTEGER PRIMARY KEY, bezeichnung VARCHAR(50) NOT NULL UNIQUE);
CREATE TABLE produkte (produkt_id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, kategorie_id INTEGER NOT NULL REFERENCES kategorien(kategorie_id), preis DECIMAL(8,2) NOT NULL CHECK (preis >= 0), lagerbestand INTEGER NOT NULL DEFAULT 0 CHECK (lagerbestand >= 0));
CREATE TABLE bestellungen (bestell_id INTEGER PRIMARY KEY, kunden_id INTEGER NOT NULL REFERENCES kunden(kunden_id), bestelldatum DATE NOT NULL);
CREATE TABLE bestellpositionen (bestell_id INTEGER NOT NULL REFERENCES bestellungen(bestell_id), produkt_id INTEGER NOT NULL REFERENCES produkte(produkt_id), menge INTEGER NOT NULL CHECK (menge > 0), PRIMARY KEY (bestell_id, produkt_id));
INSERT INTO kunden VALUES (1,'Anna','Schmidt','anna@example.com','Berlin','1998-04-12'),(2,'Ben','Müller','ben@example.com','Hamburg','2001-09-30'),(3,'Clara','Weber','clara@example.com','Berlin','1995-01-22'),(4,'David','Fischer','david@example.com','München','1989-07-05'),(5,'Emma','Wagner',NULL,'Köln','2003-11-18'),(6,'Felix','Becker','felix@example.com','Hamburg','1992-03-08');
INSERT INTO kategorien VALUES (1,'Elektronik'),(2,'Bücher'),(3,'Haushalt'),(4,'Sport');
INSERT INTO produkte VALUES (1,'Kopfhörer',1,59.90,25),(2,'Tastatur',1,34.50,40),(3,'SQL für Einsteiger',2,24.99,12),(4,'Roman',2,12.00,0),(5,'Wasserkocher',3,29.95,8),(6,'Pfanne',3,39.00,15),(7,'Fußball',4,19.99,30),(8,'Monitor',1,189.00,5);
INSERT INTO bestellungen VALUES (1,1,'2026-01-15'),(2,2,'2026-02-03'),(3,1,'2026-03-21'),(4,3,'2026-04-02'),(5,4,'2026-05-17'),(6,2,'2026-06-09');
INSERT INTO bestellpositionen VALUES (1,1,1),(1,3,2),(2,7,1),(3,8,1),(3,2,1),(4,4,3),(4,5,1),(5,8,2),(6,6,1),(6,3,1);`},
buch:{name:"Buchhandlung",sql:`
CREATE TABLE autoren (autor_id INTEGER PRIMARY KEY, name VARCHAR(80) NOT NULL, land VARCHAR(50));
CREATE TABLE buecher (buch_id INTEGER PRIMARY KEY, titel VARCHAR(120) NOT NULL, autor_id INTEGER NOT NULL REFERENCES autoren(autor_id), jahr INTEGER, preis DECIMAL(6,2) NOT NULL CHECK (preis > 0));
CREATE TABLE leser (kunden_id INTEGER PRIMARY KEY, name VARCHAR(80) NOT NULL, ort VARCHAR(50));
CREATE TABLE kaeufe (kauf_id INTEGER PRIMARY KEY, kunden_id INTEGER NOT NULL REFERENCES leser(kunden_id), buch_id INTEGER NOT NULL REFERENCES buecher(buch_id), kaufdatum DATE NOT NULL, anzahl INTEGER NOT NULL DEFAULT 1 CHECK (anzahl > 0));
INSERT INTO autoren VALUES (1,'Franz Kafka','Österreich-Ungarn'),(2,'Jane Austen','England'),(3,'Theodor Fontane','Deutschland'),(4,'Mary Shelley','England'),(5,'Johann W. Goethe','Deutschland');
INSERT INTO buecher VALUES (1,'Der Process',1,1925,9.90),(2,'Die Verwandlung',1,1915,6.50),(3,'Emma',2,1815,11.00),(4,'Effi Briest',3,1895,8.00),(5,'Frankenstein',4,1818,10.50),(6,'Faust I',5,1808,5.80);
INSERT INTO leser VALUES (101,'Mia Koch','Bremen'),(102,'Jonas Wolf','Leipzig'),(103,'Lea Braun','Bremen'),(104,'Tim Krüger','Dresden');
INSERT INTO kaeufe VALUES (1,101,2,'2026-02-11',1),(2,101,5,'2026-02-11',2),(3,102,6,'2026-03-04',1),(4,103,3,'2026-05-20',1),(5,103,2,'2026-06-01',3),(6,101,4,'2026-08-14',1);`},
uni:{name:"Universität",sql:`
CREATE TABLE fachbereiche (fb_id INTEGER PRIMARY KEY, name VARCHAR(60) NOT NULL);
CREATE TABLE dozenten (dozent_id INTEGER PRIMARY KEY, name VARCHAR(80) NOT NULL, fb_id INTEGER REFERENCES fachbereiche(fb_id), gehalt INTEGER CHECK (gehalt > 0));
CREATE TABLE studenten (matrikel_nr INTEGER PRIMARY KEY, vorname VARCHAR(50) NOT NULL, nachname VARCHAR(50) NOT NULL, semester INTEGER CHECK (semester >= 1), fb_id INTEGER REFERENCES fachbereiche(fb_id));
CREATE TABLE kurse (kurs_id INTEGER PRIMARY KEY, titel VARCHAR(80) NOT NULL, dozent_id INTEGER REFERENCES dozenten(dozent_id), ects INTEGER NOT NULL);
CREATE TABLE belegungen (matrikel_nr INTEGER NOT NULL REFERENCES studenten(matrikel_nr), kurs_id INTEGER NOT NULL REFERENCES kurse(kurs_id), note DECIMAL(2,1) CHECK (note BETWEEN 1.0 AND 5.0), PRIMARY KEY (matrikel_nr, kurs_id));
INSERT INTO fachbereiche VALUES (1,'Informatik'),(2,'Mathematik'),(3,'Maschinenbau'),(4,'Biologie');
INSERT INTO dozenten VALUES (1,'Prof. Hoffmann',1,5800),(2,'Prof. Schäfer',2,5500),(3,'Dr. Klein',1,4300),(4,'Prof. Richter',3,6100);
INSERT INTO studenten VALUES (1001,'Lukas','Hartmann',1,1),(1002,'Sophie','Lange',3,1),(1003,'Noah','Werner',5,2),(1004,'Marie','Krause',3,3),(1005,'Paul','Meier',7,1),(1006,'Lina','Schulz',1,NULL);
INSERT INTO kurse VALUES (1,'Datenbanken',1,5),(2,'Analysis',2,8),(3,'Programmieren',3,6),(4,'Mechanik',4,7),(5,'Statistik',2,5);
INSERT INTO belegungen VALUES (1001,1,2.0),(1001,3,1.3),(1002,1,1.7),(1002,2,3.0),(1003,2,1.0),(1003,5,2.3),(1004,4,2.7),(1005,1,3.7),(1005,3,NULL);`}
};
const TASKS=[
["shop","Leicht","Zeige alle Spalten aller Kunden.","SELECT * FROM kunden"],
["shop","Leicht","Zeige vorname und nachname aller Kunden aus Berlin.","SELECT vorname, nachname FROM kunden WHERE stadt = 'Berlin'"],
["shop","Leicht","Zeige name und preis aller Produkte, die mehr als 30 Euro kosten, das teuerste zuerst.","SELECT name, preis FROM produkte WHERE preis > 30 ORDER BY preis DESC"],
["shop","Leicht","Zeige vorname aller Kunden ohne E-Mail-Adresse.","SELECT vorname FROM kunden WHERE email IS NULL"],
["buch","Leicht","Zeige die Titel aller Bücher, die mit „D“ beginnen.","SELECT titel FROM buecher WHERE titel LIKE 'D%'"],
["buch","Leicht","Zeige jeden Ort der Leser nur einmal.","SELECT DISTINCT ort FROM leser"],
["shop","Mittel","Zähle die Kunden pro Stadt. Ausgabe: stadt, Anzahl.","SELECT stadt, COUNT(*) FROM kunden GROUP BY stadt"],
["shop","Mittel","Zeige kategorie_id und Durchschnittspreis der Kategorien, deren Durchschnittspreis über 30 liegt.","SELECT kategorie_id, AVG(preis) FROM produkte GROUP BY kategorie_id HAVING AVG(preis) > 30"],
["buch","Mittel","Zeige zu jedem Buch titel und Name des Autors.","SELECT b.titel, a.name FROM buecher b JOIN autoren a ON b.autor_id = a.autor_id"],
["uni","Mittel","Zeige nachname der Studenten im 3. bis 5. Semester.","SELECT nachname FROM studenten WHERE semester BETWEEN 3 AND 5"],
["uni","Mittel","Zeige Kurstitel und Name des Dozenten, sortiert nach Kurstitel.","SELECT k.titel, d.name FROM kurse k JOIN dozenten d ON k.dozent_id = d.dozent_id ORDER BY k.titel"],
["uni","Schwer","Zeige alle Fachbereiche (name) mit der Anzahl ihrer Studenten, auch Fachbereiche ohne Studenten.","SELECT f.name, COUNT(s.matrikel_nr) FROM fachbereiche f LEFT JOIN studenten s ON s.fb_id = f.fb_id GROUP BY f.fb_id, f.name"],
["shop","Schwer","Zeige name aller Produkte, die noch nie bestellt wurden.","SELECT name FROM produkte WHERE produkt_id NOT IN (SELECT produkt_id FROM bestellpositionen)"],
["shop","Schwer","Berechne den Gesamtumsatz pro Kunde (nur Kunden mit Bestellungen). Ausgabe: nachname, Umsatz.","SELECT k.nachname, SUM(p.preis * bp.menge) FROM kunden k JOIN bestellungen b ON b.kunden_id = k.kunden_id JOIN bestellpositionen bp ON bp.bestell_id = b.bestell_id JOIN produkte p ON p.produkt_id = bp.produkt_id GROUP BY k.kunden_id, k.nachname"],
["uni","Schwer","Zeige name der Dozenten, die mehr als das Durchschnittsgehalt verdienen.","SELECT name FROM dozenten WHERE gehalt > (SELECT AVG(gehalt) FROM dozenten)"]
];
const CHEATS=[
["Daten abfragen","SELECT vorname, stadt\nFROM kunden\nWHERE stadt = 'Berlin'\nORDER BY vorname ASC\nLIMIT 5;"],
["Muster, Bereiche, Listen","SELECT * FROM kunden\nWHERE nachname LIKE 'S%'\n   OR stadt IN ('Köln', 'Hamburg')\n   OR geburtsdatum BETWEEN '1990-01-01' AND '1999-12-31';"],
["Gruppieren","SELECT stadt, COUNT(*) AS anzahl\nFROM kunden\nGROUP BY stadt\nHAVING COUNT(*) > 1;"],
["Verbinden","SELECT k.nachname, b.bestelldatum\nFROM kunden k\nLEFT JOIN bestellungen b ON b.kunden_id = k.kunden_id;"],
["Einfügen","INSERT INTO kategorien (kategorie_id, bezeichnung)\nVALUES (10, 'Garten');"],
["Ändern","UPDATE produkte\nSET preis = preis * 1.1\nWHERE kategorie_id = 1;"],
["Löschen","DELETE FROM bestellpositionen\nWHERE bestell_id = 6;"],
["Tabelle erstellen","CREATE TABLE haustiere (\n  tier_id INTEGER PRIMARY KEY,\n  name VARCHAR(50) NOT NULL,\n  kunden_id INTEGER REFERENCES kunden(kunden_id)\n);"],
["Tabelle ändern oder entfernen","ALTER TABLE kunden ADD COLUMN telefon VARCHAR(30);\nDROP TABLE haustiere;"],
["Transaktion","BEGIN;\nDELETE FROM bestellpositionen;\nROLLBACK;"]
];
