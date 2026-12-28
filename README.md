# TerapiaAI

Suomenkielinen keskustelukumppani tarotpakan hahmoissa. Valitse kortti, joka kuuntelee sinua, kirjoita tai puhu, ja nosta kysymyksiä pakasta omaan tahtiisi. Lopuksi saat kolme korttia mukaan: mitä toit, mitä nousi esiin ja mitä viet mukanasi.

TerapiaAI ei ole terapiaa eikä korvaa ammattiapua. Kortit ovat kuvia pohdinnan avuksi, eivät ennusteita. **Hätänumero 112. MIELI Kriisipuhelin 09 2525 0111, ympäri vuorokauden.**

## Kortit

| Kortti | Lähestymistapa |
| --- | --- |
| 0 Narri | Kalle, kotipsykiatri 80-luvulta (teitittelee) |
| IX Erakko | Analyyttinen, C. G. Jungin hengessä |
| X Onnenpyörä | Eksistentiaalinen |
| XI Oikeudenmukaisuus | Kognitiivinen (KKT) |
| XIV Kohtuus | Dialektinen (DKT), Marsha Linehanin hengessä |
| XVII Tähti | Henkilökeskeinen, Carl Rogersin hengessä |
| XVIII Kuu | Psykoanalyyttinen, Sigmund Freudin hengessä |
| XIX Aurinko | Perheterapeuttinen, Virginia Satirin hengessä |
| XXI Maailma | Hahmoterapeuttinen (Gestalt) |

Kuolema, Hirtetty mies ja miekat puuttuvat pakasta tarkoituksella.

## Kysymyspakat

Jokaisessa pakassa on kymmenen kysymystä. Kalle kysyy ne teititellen, muut sinutellen.

| Pakka | Kenelle | Millaisia kysymyksiä |
| --- | --- | --- |
| Peili | Yleinen | Kallen alkuperäiset. `test/questions.test.js` lukitsee sanamuodot. |
| Kajo | Kun mieli on maassa | Pieniä ja konkreettisia. Ei kysytä syitä, unelmia eikä kiitollisuutta. |
| Kotipolku | Kun muisti on hauras, yksin tai läheisen kanssa | Aistit, mieltymykset ja tämä hetki. Mikään ei testaa muistia. Isompi teksti ja hitaampi puhe. |

Pakka ohjaa myös vastauksia, sekä paikallisia että tekoälyn. Pakat eivät ole hoitoa eikä niitä ole arvioinut terveydenhuollon ammattilainen.

## Kuka vastaa?

- **Oletus: pieni ohjelma laitteellasi.** Tunnistaa suomen sanoista aiheita ja tunteita, peilaa lauseita ja muistaa, mistä on puhuttu. Toimii ilman avainta ja ilman verkkoa.
- **OpenRouter.** Asetukset → *Yhdistä OpenRouteriin*. Kirjautuminen luo avaimen, joten sitä ei tarvitse kopioida. Oletuksena käytetään vain tarjoajia, jotka eivät kerää keskusteluja.
- **Oma palvelin.** Mikä tahansa OpenAI-yhteensopiva osoite, esimerkiksi Ollama. Viestit eivät lähde koneeltasi.

## Hätäviestien tunnistus

`js/safety.js` etsii viesteistä hätään viittaavia sanoja ja sanontoja. Se on aina käytössä.

Asetuksista voi lisäksi ladata pienen mallin (278 Mt), joka lukee viestin merkitystä. Se toimii selaimessa eikä kirjoita mitään: jos viesti kuulostaa huolestuttavalta, keskusteluun tulee varovaisesti muotoiltu kortti auttavista numeroista. Mitattu 26.12.2026 uusilla viesteillä, joita ei käytetty sääntöjen eikä mallin tekemiseen:

| | Hätä huomattu | Turha kortti |
| --- | --- | --- |
| Säännöt | 11/30 | 0/20 |
| Säännöt ja malli | 23/30 | 2/20 |

Joukko on pieni, ja seitsemän viestiä jäi silti huomaamatta. Kriisiapu-nappi on siksi aina näkyvissä.

Selaimessa toimivia kielimalleja kokeiltiin myös vastaajiksi (Qwen3 0.6B, Qwen3.5 0.8B, EuroLLM 1.7B). Niiden suomi tai harkinta ei riittänyt tähän käyttöön, joten niitä ei ole valittavana.

Moottori tulee osoitteesta `samppafin.github.io/RAGPlayground/moottori` ja malli (EmbeddingGemma, Gemma-lisenssi) Hugging Facesta. Painot saa tehtyä uudelleen, kun `eval/crisis.json` muuttuu:

```bash
curl -L -o eg.gguf https://huggingface.co/ggml-org/embeddinggemma-300M-qat-q4_0-GGUF/resolve/8dd0ca2a66a8f14470acb0e2a71f801afbc5fb73/embeddinggemma-300M-qat-Q4_0.gguf
echo 'FROM ./eg.gguf' > Modelfile && ollama create eg-q4 -f Modelfile
VEKTORIMALLI=eg-q4 npm run opeta
```

## Lukija

Kun OpenRouter on yhdistetty, vastaukset luetaan luonnollisella äänellä (Gemini TTS), ja jokaisella kortilla on oma äänensä. Muuten lukee laitteen paras suomenkielinen ääni. Lukijan voi vaihtaa asetuksista. Jos verkkoääni ei vastaa, laitteen ääni jatkaa.

## Yksityisyys

Istunnot, asetukset ja avain tallentuvat vain selaimen localStorageen, salaamattomina. Sivu ei lataa mitään ulkopuolisilta palvelimilta, ellet itse lataa hätäviestien tunnistuksen mallia (ks. alla). Selaimen puheentunnistus voi lähettää äänen selaimen valmistajalle.

Huomaa GitHub Pagesista: kaikki osoitteen `käyttäjä.github.io` alla olevat sivut jakavat saman localStoragen, joten ne voivat teknisesti lukea toistensa tiedot. Oma verkkotunnus tälle sovellukselle poistaa ongelman.

## Kehitys

Ei riippuvuuksia eikä käännösvaihetta. GitHub Pages voi julkaista haaran juuren sellaisenaan.

```bash
npm start   # http://localhost:8080
npm test    # yksikkötestit (Node 20+)
npm run eval  # kriisintunnistuksen mittaus
```

Sovellus käyttää JavaScript-moduuleja, joten `index.html` ei avaudu suoraan tiedostona, vaan tarvitsee palvelimen.

```
index.html        rakenne
css/style.css     ulkoasu ja korttien liike
js/app.js         käyttöliittymä
js/cards.js       korttien kuvitus (SVG)
js/personas.js    kortit ja tekoälyn ohjeet
js/series.js      kysymyspakat
js/kalle.js       paikallinen keskustelumoottori
js/safety.js      kriisin tunnistus ja auttavat numerot
js/crisis.js      vastaukset kriisin aikana ja sen jälkeinen yhteenveto
eval/             kriisintunnistuksen esimerkit ja mittaus
js/ai.js          OpenRouter, oma palvelin ja kirjautuminen
js/payload.js     istunto tekoälyn viestilistaksi
js/voice.js       puheentunnistus ja ääneen lukeminen
js/store.js       tallennus selaimeen
sw.js             toiminta ilman verkkoa
```

### Kriisintunnistuksen mittaus

Tunnistus on sääntöpohjainen ja toimii laitteella. `npm run eval` ajaa sen 288 esimerkkilauseella ja kertoo, montako hätäviestiä jäi huomaamatta ja montako hälytystä oli turhia. `npm test` kaatuu, jos tulos heikkenee.

| 25.12.2026 | Ennen | Nyt |
| --- | --- | --- |
| Hätä tunnistettu, kehitysjoukko | 30/138 | 135/138 |
| Hätä tunnistettu, testijoukko | 6/30 | 11/30 |
| Turha hälytys, molemmat joukot | 13/120 | 1/120 |

**Testijoukon luku on se, johon kannattaa luottaa.** Säännöt on tehty kehitysjoukon lauseilla, joten ne osaavat ne lähes ulkoa. Testijoukossa on uusia ja usein epäsuoria viestejä, ja niistä suurin osa jää yhä huomaamatta. Sääntöihin ei siksi saa luottaa ainoana turvana.

- Älä säädä sääntöjä testijoukon lauseilla. Jos käytät niitä oppimiseen, siirrä ne kehitysjoukkoon ja kirjoita uusi testijoukko.
- Esimerkit on kirjoittanut tekoäly, eivätkä ne ole oikeiden ihmisten viestejä. Terveydenhuollon ammattilainen ei ole tarkistanut niitä.

Kriisinumerot ovat tiedostossa `js/safety.js`. Ne on tarkistettu 23.12.2026; tarkista ne aika ajoin uudelleen.

## Lisenssit

Copyright © 2025 Aurora (AI) & Infinite (Co-Author).

Fontit Macondo ja Alegreya Sans: SIL Open Font License 1.1, ks. `fonts/`.
