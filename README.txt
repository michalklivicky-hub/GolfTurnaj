GOLF TURNAJE v1.0 – WEBOVÁ PWA APLIKACE
=====================================

JAK SPUSTIT
1) Rozbalte soubor Golf_Turnaje_v1.zip.
2) Na https://app.netlify.com/drop přetáhněte CELOU složku golf-turnaje-v1 (nikoli jednotlivý soubor).
3) Netlify vytvoří veřejnou HTTPS adresu. Otevřete ji na počítači nebo telefonu.
4) Na iPhonu: Safari -> Sdílet -> Přidat na plochu. Na Androidu: Chrome -> Instalovat aplikaci.

FUNKCE
- Databáze hráčů s HCP na 1 desetinné místo (lze použít desetinnou čárku).
- Libovolný počet turnajů a herních kol.
- Jednotlivci na rány, Texas dvojic, Texas čtveřic.
- Vyrovnání 100 %, 2/3, 3/4, 1/2 HCP.
- Texas: průměr HCP hráčů týmu a následný násobek vyrovnání.
- Čísla se pro výpočet nezaokrouhlují; na obrazovce je výsledek na max. 2 desetinná místa.
- Pořadí netto; stejný výsledek znamená sdílené pořadí.
- Denní výsledky, celkový součet jen z kompletních individuálních kol.
- Export výsledků do CSV, sdílení textu, tisk / uložení do PDF.
- Záloha/obnova všech dat v JSON.
- Ukázkový turnaj pro test.
- Offline prohlížení po prvním načtení PWA na HTTPS.

DŮLEŽITÉ OMEZENÍ PRVNÍ VERZE
- Veškerá data jsou uložena jen lokálně v prohlížeči/zařízení, nikoli na serveru.
- Různé telefony neuvidí stejná data. Pravidelně exportujte JSON zálohu.
- Změna HCP hráče zpětně změní i starší výsledky; není ukládán historický HCP ke každému kolu.
- Týmové výsledky se nesčítají s individuálními v celkovém pořadí.
- Není automatické načítání hřišť, Stableford ani společné online přihlášení.
- Jedná se o amatérské turnajové vyrovnání, ne oficiální výpočet WHS.

TECHNOLOGIE
Statické HTML, CSS, JS, bez dalších knihoven, placeného serveru a vývojářského účtu.
