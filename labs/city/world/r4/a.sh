soi(){ out=$(curl -sL -m 20 -A 'Mozilla/5.0' "$1" | sed -E 's/<[^>]+>/ /g' | tr -s ' \n\t' ' ' | grep -oiE ".{0,140}($2).{0,160}" | head -${3:-2}); printf '### %s\n%s\n' "$1" "$out"; }
soi https://wampanoagtribe-nsn.gov/wampanoag-history 'Southeastern Massachusetts|67 distinct' &
soi https://www.umass.edu/nativetrails/nations/Wampanoag/MashpeeWampanoag.html 'Mashpee' 3 &
soi https://law.justia.com/cases/federal/district-courts/FSupp/447/940/1620875/ '1685|restraint on alienation' 3 &
soi https://thecrimson.com/article/1978/1/9/jury-makes-indian-suit-decision-pa 'jury|tribe' 3 &
soi https://mashpeewampanoagtribe-nsn.gov/2023-powwow-program 'open to the public|social danc' 3 &
soi https://www.nps.gov/articles/000/slavery-and-law-in-early-ma.htm 'mother|1670' 4 &
soi https://www.sec.state.ma.us/divisions/commonwealth-museum/exhibits/online/diversity-colonial-massachusetts/diversity-colonial-massachusetts-2.htm 'mother|hereditary' 3 &
soi https://blogs.loc.gov/loc/2021/09/venture-smith-the-first-slave-narrative/ 'freedom|wife' 4 &
soi https://www.wunc.org/2024-05-01/the-witness-stones-project-unearths-and-shares-stories-of-northern-slavery 'student|stone' 3 &
soi https://boston.gov/node/11560861 'whaling|Attucks' 3 &
soi https://www.archives.gov/nhprc/projects/catalog/last-seen 'Last Seen|newspaper' 2 &
soi https://www.nlm.nih.gov/nativevoices/timeline/217.html 'Wampanoag' 2 &
soi https://pmc.ncbi.nlm.nih.gov/articles/PMC5654607 'noncombatant|surrender' 2 &
soi https://mymodernmet.com/cape-cod-indigenous-land-return/ 'Conservancy|acre' 3 &
soi https://www.pilgrimhall.org/in-their-own-right/ 'Mashpee|petition' 4 &
soi https://boston1775.blogspot.com/search/label/Felix%20Holbrook 'Bestes|petition' 3 &
wait
