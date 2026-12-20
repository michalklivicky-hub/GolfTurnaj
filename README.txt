GOLF TURNAJE v1.1 — SOUKROMÉ ONLINE ÚČTY
========================================

CO JE NOVÉHO
- Registrace a přihlášení pomocí e-mailu a hesla (minimálně 10 znaků).
- Každý účet má vlastní, na serveru oddělená data. Uživatelé si navzájem nevidí turnaje.
- Stejné turnaje/hráči po přihlášení na mobilu, tabletu a PC.
- Automatické ukládání a načítání nových dat přibližně každých 20 sekund.
- Základní kontrola konfliktů při souběžných změnách (HTTP 409, bez přepsání serverových dat).
- Převod dat z v1.0 po přihlášení na STEJNÉ adrese v prohlížeči, kde jsou původní data.
- Zachované jednotlivci, Texas dvojic a čtveřic, handicap na 1 desetinné místo,
  netto pořadí, vícedenní turnaje, CSV, tisk, sdílení a JSON záloha.

DŮLEŽITÉ: NESTAČÍ UPLOAD PŘES NETLIFY DROP
Tato verze obsahuje Netlify Functions a balíček @netlify/blobs.
Statický drag & drop by nasadil pouze vzhled, nikoli potřebné API.

DOPORUČENÝ POSTUP — NETLIFY + GITHUB
1. Rozbalte Golf_Turnaje_v1_1.zip.
2. Nahrajte OBSAH složky golf-turnaje-v1-1 do svého GitHub repozitáře
   (index.html, app.js, netlify.toml, package.json, složku netlify atd.).
3. V Netlify otevřete příslušný web -> Project configuration -> Build & deploy
   a propojte GitHub repozitář (nebo založte nový web přes "Import from Git").
4. Netlify použije netlify.toml. Build command nechte prázdný, publish directory je ".".
   Netlify musí instalovat npm závislosti a zabalit Netlify Functions.
5. V Netlify -> Project configuration -> Environment variables přidejte:
   GOLF_SESSION_SECRET = náhodný tajný řetězec minimálně 32 znaků
   (např. v terminálu vygenerovaný příkazem: openssl rand -hex 32).
   Tajný klíč NEDÁVEJTE do kódu ani repozitáře.
6. Spusťte nové nasazení (Deploy). Otevřete URL webu a zaregistrujte účet.
7. Ověřte synchronizaci přihlášením stejným účtem na druhém zařízení.
   Ověřte oddělení dat založením druhého účtu s jiným e-mailem.

ALTERNATIVA: NETLIFY CLI (V TERMINÁLU S NAINSTALOVANÝM NODE.JS)
- Ve složce spusťte: npm install
- Spusťte: npx netlify login
- Pokud již máte web, propojte jej: npx netlify link
- V Netlify administraci nastavte GOLF_SESSION_SECRET (viz výše).
- Nasazení: npx netlify deploy --prod --dir=. --functions=netlify/functions
  (Netlify CLI musí mít přístup k projektu a závislostem.)

PŘEVOD STARÝCH DAT
- Pokud v původní v1.0 máte data, nejprve exportujte zálohu JSON.
- Nasaďte v1.1 na PŮVODNÍ DOMÉNĚ, v PŮVODNÍM PROHLÍŽEČI otevřete web.
- Po registraci/přihlášení se objeví nabídka přenosu starých lokálních dat,
  pokud je váš nový účet zatím prázdný.
- Pokud se nabídka neobjeví, importujte zálohu JSON na stránce Data a zálohy.
- Před importem do jiného účtu pozor na přepsání jeho dosavadních dat.

OMEZENÍ A BEZPEČNOST
- Pro první přihlášení, průběžné ukládání a obnovení dat je potřeba internet.
  Změny provedené za výpadku zůstávají jen v paměti otevřené stránky;
  neobnovujte ji do úspěšného uložení a ideálně exportujte JSON zálohu.
- Neobsahuje obnovu zapomenutého hesla ani e-mailové ověření uživatele.
  Proto je to první testovací verze, ne hotová služba pro širokou veřejnost.
- Není automatické mergování současných úprav na různých zařízeních.
  Při konfliktu se serverová data nepřepíšou a lze exportovat lokální rozpracovanou zálohu.
- Netlify Blobs mají podle tarifu omezení spotřeby a mohou být zpoplatněny
  při překročení limitů; ověřte si aktuální limity ve svém Netlify účtu.
- Data používají backend Netlify Blobs a cookie s HttpOnly Secure SameSite.
  Server ověřuje podpis přihlášení a odvozuje přístup k datům z identity účtu.
- Hesla jsou ukládána jako salted scrypt hash, nikoli v čitelném textu.
- Není implementované omezení počtu pokusů o přihlášení ani e-mailová verifikace.
  Před veřejným rozšířením doplňte rate-limiting, ověření e-mailů a reset hesla.
- Ani při přihlášení jiného uživatele na stejném zařízení se nenačtou data
  cizího účtu. Offline režim mezi přihlášeními zatím není podporovaný.
- Přesnost výpočtů a historický HCP odpovídají první verzi: změna HCP
  hráče mění i výsledky předchozích kol, pokud byla tato data v turnaji použita.
