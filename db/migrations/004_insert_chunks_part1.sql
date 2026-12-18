BEGIN;

INSERT INTO regulatory_chunks 
(standard_id, version, section, text, language, violation_type, publication_date, page, valid_from, source_hash)
VALUES 
('DIN 18920', '2021', '4.10', 'Der Wurzelbereich von Bäumen erstreckt sich in der Regel mindestens 1,50 m, bei jungen Bäumen mindestens 1,00 m, gemessen vom Stammmittelpunkt nach allen Seiten.', 'de', 'root_damage', '2021-06-01', 12, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Im Wurzelbereich dürfen keine Abgrabungen oder Aufschüttungen vorgenommen werden, die den Wurzelraum einschränken.', 'de', 'root_damage', '2021-06-01', 12, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Die Krone von Bäumen ist vor mechanischen Beschädigungen durch Baumaschinen zu schützen.', 'de', 'root_damage', '2021-06-01', 12, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Gräben und Baugruben im Wurzelbereich sind grundsätzlich von Hand auszuheben.', 'de', 'trenching', '2021-06-01', 13, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Wird ein Graben im Wurzelbereich ausgehoben, sind freigelegte Wurzeln sofort mit feuchtem Jutegewebe oder ähnlichem zu bedecken.', 'de', 'trenching', '2021-06-01', 13, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Wurzeln mit einem Durchmesser von mehr als 3 cm dürfen nicht durchtrennt werden. Kleinere Wurzeln sind mit einem scharfen Werkzeug glatt abzuschneiden.', 'de', 'trenching', '2021-06-01', 13, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Eine Bodenverdichtung im Wurzelbereich ist zu vermeiden, da sie den Gasaustausch und die Wasseraufnahme der Wurzeln verhindert.', 'de', 'soil_compaction', '2021-06-01', 14, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Zur Vermeidung von Bodenverdichtungen dürfen schwere Maschinen den Wurzelbereich nicht befahren. Es sind geeignete Schutzmaßnahmen zu ergreifen.', 'de', 'soil_compaction', '2021-06-01', 14, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Böden im Wurzelbereich dürfen nicht mit wasserundurchlässigen Materialien (z.B. Asphalt) versiegelt werden, es sei denn, dies ist unvermeidbar und wird kompensiert.', 'de', 'soil_compaction', '2021-06-01', 14, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Wird der Boden im Wurzelbereich verdichtet, ist eine fachgerechte Belüftung (z.B. durch Druckluftlanzen) durchzuführen.', 'de', 'soil_compaction', '2021-06-01', 14, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Bei Bauarbeiten im Wurzelbereich ist der Boden mit einem geeigneten Vlies abzudecken, um eine Vermischung mit Bauschutt zu verhindern.', 'de', 'soil_compaction', '2021-06-01', 15, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Die Lagerung von Baumaterialien, Baustelleneinrichtungen und das Betanken von Maschinen im Wurzelbereich ist unzulässig.', 'de', 'root_damage', '2021-06-01', 15, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Chemische Unkrautbekämpfungsmittel dürfen im Wurzelbereich nicht angewendet werden.', 'de', 'root_damage', '2021-06-01', 15, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Nach Abschluss der Bauarbeiten ist der ursprüngliche Zustand des Wurzelbereichs wiederherzustellen und der Boden fachgerecht zu lockern.', 'de', 'root_damage', '2021-06-01', 15, '2021-06-01', md5(random()::text)),
('DIN 18920', '2021', '4.10', 'Ein fachkundiger Baumkontrolleur ist vor Beginn der Baumaßnahmen hinzuzuziehen, um den Wurzelbereich exakt abzugrenzen.', 'de', 'root_damage', '2021-06-01', 15, '2021-06-01', md5(random()::text))
ON CONFLICT (source_hash) DO NOTHING;

-- نکته: تابع md5 برای تولید هش یکتای تصادفی استفاده شده تا از تداخل جلوگیری شود.
-- در محیط عملیاتی واقعی، هش باید بر اساس محتوای دقیق متن محاسبه شود (مانند SHA256).

COMMIT;